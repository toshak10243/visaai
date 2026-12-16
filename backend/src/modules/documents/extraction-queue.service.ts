import {
  Injectable,
  Logger,
  OnModuleInit,
  OnModuleDestroy,
  ConflictException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { randomUUID } from 'crypto';
import { DocumentExtractionJob } from './extraction-job.entity';
import { DocumentIntelligenceService } from './document-intelligence.service';
import { settleOcrUsage } from './ocr-accounting';

/** Existing PostgreSQL extraction queue, upgraded in place; no second queue/backend. */
@Injectable()
export class ExtractionQueueService implements OnModuleInit, OnModuleDestroy {
  private timer?: ReturnType<typeof setInterval>;
  private running = false;
  private readonly logger = new Logger(ExtractionQueueService.name);
  constructor(
    @InjectRepository(DocumentExtractionJob)
    private readonly jobs: Repository<DocumentExtractionJob>,
    private readonly intelligence: DocumentIntelligenceService,
  ) {}
  onModuleInit() {
    this.timer = setInterval(
      () =>
        void this.process().catch(() =>
          this.logger.error(
            'Extraction worker unavailable; durable jobs retained',
          ),
        ),
      5000,
    );
    this.timer.unref();
  }
  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }
  enqueue(userId: string, id: string) {
    return this.intelligence.enqueue(userId, id);
  }
  history(userId: string) {
    return this.jobs.find({
      where: { userId },
      order: { createdAt: 'DESC' },
      take: 100,
      select: {
        id: true,
        documentId: true,
        versionId: true,
        status: true,
        stage: true,
        progress_page: true,
        total_pages: true,
        attempts: true,
        nextAttemptAt: true,
        errorCode: true,
        createdAt: true,
        completed_at: true,
      },
    });
  }
  async process() {
    // Settlement remains available even when new OCR computation is disabled.
    await settleOcrUsage(this.jobs.manager.connection);
    if (
      this.running ||
      !process.env.OCR_SERVICE_KEY ||
      process.env.OCR_ENABLED === 'false' ||
      process.env.OCR_WORKER_ENABLED === 'false'
    )
      return;
    this.running = true;
    try {
      await this.intelligence.dispatchAutoRequests?.();
      const token = randomUUID();
      const job = await this.jobs.manager.transaction(async (m) => {
        await m.query('SELECT pg_advisory_xact_lock(78421903)');
        await m.query(
          `UPDATE document_extraction_jobs SET status='failed',stage='FAILED',"errorCode"='LEASE_EXHAUSTED',"claimToken"=NULL,completed_at=now() WHERE status='processing' AND "lockedAt"<now()-interval '4 minutes' AND attempts>=3`,
        );
        const raw = await m.query(
          `UPDATE document_extraction_jobs SET status='processing',stage='PREPARING',attempts=attempts+1,"lockedAt"=now(),"claimToken"=$1 WHERE id=(SELECT id FROM document_extraction_jobs WHERE cancel_requested=false AND attempts<3 AND ((status='pending' AND "nextAttemptAt"<=now()) OR (status='processing' AND "lockedAt"<now()-interval '4 minutes')) AND NOT EXISTS(SELECT 1 FROM document_extraction_jobs WHERE status='processing' AND "lockedAt">=now()-interval '4 minutes') ORDER BY "createdAt",id FOR UPDATE SKIP LOCKED LIMIT 1) RETURNING *`,
          [token],
        );
        const rows = Array.isArray(raw[0]) ? raw[0] : raw;
        return rows[0] as DocumentExtractionJob | undefined;
      });
      if (!job) return;
      try {
        // Historical unversioned requests cannot enter modern processing without migration/security approval.
        if (!job.versionId)
          throw new ConflictException(
            'Immutable security-approved source version required',
          );
        await this.intelligence.run(job);
      } catch (error) {
        const code = (error as { getStatus?: () => number }).getStatus?.();
        const status =
          code === 400
            ? 'failed'
            : [403, 404, 409].includes(code || 0)
              ? 'cancelled'
              : job.attempts >= 3
                ? 'failed'
                : 'pending';
        const acknowledged = await this.jobs.manager.query(
          `UPDATE document_extraction_jobs SET status=$3::text,stage=$4,"errorCode"=$5,"claimToken"=NULL,"lockedAt"=NULL,"nextAttemptAt"=now()+$6*interval '1 second',completed_at=CASE WHEN $3::text='pending' THEN NULL ELSE now() END WHERE id=$1 AND "claimToken"=$2 AND status='processing' RETURNING id`,
          [
            job.id,
            token,
            status,
            status === 'pending'
              ? 'QUEUED'
              : status === 'failed'
                ? 'FAILED'
                : 'CANCELLED',
            code === 409 ? 'DOCUMENT_STATE_CHANGED' : 'OCR_UNAVAILABLE',
            Math.min(300, 10 * 2 ** job.attempts) +
              Math.floor(Math.random() * 5),
          ],
        );
        if (acknowledged[0]?.length) {
          if (job.versionId)
            await this.jobs.manager.query(
              'UPDATE document_file_versions SET processing_status=$2,processing_error_code=$3 WHERE id=$1 AND deleted_at IS NULL',
              [
                job.versionId,
                status === 'pending' ? 'QUEUED' : 'FAILED',
                code === 409 ? 'DOCUMENT_STATE_CHANGED' : 'OCR_UNAVAILABLE',
              ],
            );
          if (status !== 'pending')
            await this.intelligence.releaseFailedPages(job);
        }
      }
    } finally {
      this.running = false;
    }
  }
}
