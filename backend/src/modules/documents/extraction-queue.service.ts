import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { randomUUID } from 'crypto';
import { DocumentExtractionJob } from './extraction-job.entity';
import { DocumentsService } from './documents.service';
import { VisaDocument } from './entities/document.entity';
import { User } from '../users/entities/user.entity';
import { usageContext } from './usage-policy';
@Injectable()
export class ExtractionQueueService implements OnModuleInit, OnModuleDestroy {
  private timer: ReturnType<typeof setInterval> | undefined;
  private running = false;
  private readonly logger = new Logger(ExtractionQueueService.name);
  constructor(
    @InjectRepository(DocumentExtractionJob)
    private readonly jobs: Repository<DocumentExtractionJob>,
    private readonly docs: DocumentsService,
  ) {}
  onModuleInit() {
    this.timer = setInterval(() => {
      void this.process().catch(() =>
        this.logger.error(
          'Extraction worker failed; job remains available for recovery.',
        ),
      );
    }, 5000);
    this.timer.unref();
  }
  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }
  async enqueue(userId: string, id: string) {
    if (!process.env.OCR_SERVICE_KEY)
      throw new ServiceUnavailableException(
        'OCR service configuration is pending. Your file remains saved.',
      );
    return this.jobs.manager.transaction(async (m) => {
      const doc = await m.getRepository(VisaDocument).findOne({
        where: { id, userId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!doc) throw new NotFoundException('Document not found');
      if (doc.currentVersionId || doc.pendingVersionId) {
        const [version] = await m.query(
          'SELECT state,mime,page_count FROM document_file_versions WHERE id=$1 AND document_id=$2',
          [doc.currentVersionId, id],
        );
        if (!version || version.state !== 'READY')
          throw new ConflictException(
            'Security release is required before extraction',
          );
        if (
          version.mime ===
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
          version.page_count > 5
        )
          throw new ConflictException(
            'Saved file is waiting for the next-phase processing pipeline',
          );
      }

      if (
        ['accepted', 'review_requested'].includes(doc.verificationReport?.stage)
      )
        throw new ConflictException(
          'Wait for the consultant review outcome before reprocessing.',
        );
      const active = await m.getRepository(DocumentExtractionJob).findOne({
        where: [
          { documentId: id, status: 'pending' },
          { documentId: id, status: 'processing' },
        ],
      });
      if (active) return { id: active.id, status: active.status };
      await usageContext(m, userId);
      if (
        doc.verificationReport?.stage === 'processing' &&
        Date.now() - Date.parse(doc.verificationReport.startedAt || '') < 180000
      )
        throw new ConflictException('Document is already processing');
      const job = await m.getRepository(DocumentExtractionJob).save({
        documentId: id,
        versionId: doc.currentVersionId || null,
        userId,
        status: 'pending',
        attempts: 0,
        nextAttemptAt: new Date(),
        lockedAt: null,
        claimToken: null,
        errorCode: null,
      });
      if (doc.currentVersionId)
        await m.query(
          "UPDATE document_file_versions SET processing_status='QUEUED' WHERE id=$1",
          [doc.currentVersionId],
        );
      // Keep the previous extraction intact until the worker starts. The durable job is the queue state.
      return { id: job.id, status: job.status };
    });
  }
  async history(userId: string) {
    return this.jobs.find({
      where: { userId },
      order: { createdAt: 'DESC' },
      take: 100,
      select: {
        id: true,
        documentId: true,
        versionId: true,
        status: true,
        attempts: true,
        nextAttemptAt: true,
        errorCode: true,
        createdAt: true,
      },
    });
  }
  async process() {
    if (this.running || !process.env.OCR_SERVICE_KEY) return;
    this.running = true;
    try {
      const token = randomUUID();
      const job = await this.jobs.manager.transaction(async (m) => {
        // Global claim serialization plus an unexpired lease limits OCR to one job across replicas.
        await m.query('SELECT pg_advisory_xact_lock(78421903)');
        await m.query(
          `UPDATE document_extraction_jobs SET status='failed',"errorCode"='LEASE_EXHAUSTED',"claimToken"=NULL WHERE status='processing' AND "lockedAt"<now()-interval '4 minutes' AND attempts>=3`,
        );
        const raw = await m.query(
          `UPDATE document_extraction_jobs SET status='processing',attempts=attempts+1,"lockedAt"=now(),"claimToken"=$1 WHERE id=(SELECT id FROM document_extraction_jobs WHERE attempts<3 AND ((status='pending' AND "nextAttemptAt"<=now()) OR (status='processing' AND "lockedAt"<now()-interval '4 minutes')) AND NOT EXISTS(SELECT 1 FROM document_extraction_jobs WHERE status='processing' AND "lockedAt">=now()-interval '4 minutes') ORDER BY "createdAt",id FOR UPDATE SKIP LOCKED LIMIT 1) RETURNING *`,
          [token],
        );
        const rows = Array.isArray(raw[0]) ? raw[0] : raw;
        return rows[0] as DocumentExtractionJob | undefined;
      });
      if (!job) return;
      if (job.versionId)
        await this.jobs.manager.query(
          "UPDATE document_file_versions SET processing_status='PROCESSING',processing_attempts=$2 WHERE id=$1 AND deleted_at IS NULL",
          [job.versionId, job.attempts],
        );
      let status = 'succeeded',
        errorCode: string | null = null;
      try {
        const user = await this.jobs.manager
          .getRepository(User)
          .findOne({ where: { id: job.userId, isActive: true } });
        if (job.versionId) {
          const doc = await this.jobs.manager
            .getRepository(VisaDocument)
            .findOne({ where: { id: job.documentId, userId: job.userId } });
          if (!doc || doc.currentVersionId !== job.versionId)
            throw new ConflictException('Queued document version changed');
        }
        if (!user) {
          status = 'cancelled';
          errorCode = 'ACCOUNT_UNAVAILABLE';
        } else
          await this.docs.verifyDocument(
            job.userId,
            job.documentId,
            `${user.firstName} ${user.lastName}`,
            job.versionId || undefined,
          );
      } catch (e) {
        const code = (e as { getStatus?: () => number }).getStatus?.();
        if (code === 404 || code === 409 || code === 403) {
          status = 'cancelled';
          errorCode =
            code === 403
              ? 'USAGE_ACCESS_BLOCKED'
              : code === 404
                ? 'DOCUMENT_UNAVAILABLE'
                : 'DOCUMENT_STATE_CHANGED';
        } else {
          status = job.attempts >= 3 ? 'failed' : 'pending';
          errorCode = 'EXTRACTION_FAILED';
        }
      }
      const acknowledged = await this.jobs
        .createQueryBuilder()
        .update()
        .set({
          status,
          errorCode,
          lockedAt: null,
          claimToken: null,
          nextAttemptAt: new Date(
            Date.now() + 60000 * 2 ** Math.max(0, job.attempts - 1),
          ),
        })
        .where('id=:id AND "claimToken"=:token', { id: job.id, token })
        .execute();
      if (acknowledged.affected && job.versionId)
        await this.jobs.manager.query(
          'UPDATE document_file_versions SET processing_status=$2,processing_error_code=$3 WHERE id=$1 AND deleted_at IS NULL',
          [
            job.versionId,
            status === 'succeeded'
              ? 'COMPLETED'
              : status === 'pending'
                ? 'QUEUED'
                : 'FAILED',
            errorCode,
          ],
        );
    } finally {
      this.running = false;
    }
  }
}
