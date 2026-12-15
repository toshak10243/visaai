import { DocumentVaultService } from './document-vault.service';
import { notifyAssignedConsultant } from '../notifications/notification-events';
import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ServiceUnavailableException,
  ConflictException,
  OnModuleInit,
  OnModuleDestroy,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Not, IsNull } from 'typeorm';
import { randomUUID } from 'crypto';
import { unlink } from 'fs/promises';
import { resolve } from 'path';
import { VisaDocument, DocumentStatus } from './entities/document.entity';
import { DocumentReviewEvent } from './entities/document-review-event.entity';
import { recordDocumentEvent } from './document-review-event';
import { PrivateFileSecurity } from './private-file-security';
import { PrivateFileAccessEvent } from './file-access.entity';
import { evidenceChecks, CHECK_VERSION, MRZ_SOURCE } from './evidence-checks';
import { reserveUsage, releaseUsage, UsageReservation } from './usage-policy';
import { extractionReport } from './document-rules';
import { LegacyOcrMigration } from './legacy-ocr-migration';
import { hasStructuredExtraction } from './extraction-usability';
import { reviewedExtraction } from './ocr-reviewed';

@Injectable()
export class DocumentsService implements OnModuleInit, OnModuleDestroy {
  private cleanupTimer: ReturnType<typeof setInterval> | undefined;
  onModuleInit() {
    this.cleanupTimer = setInterval(() => {
      void this.cleanupDeletedFiles().catch(() =>
        console.error('Private file cleanup requires operator attention.'),
      );
    }, 30000);
    this.cleanupTimer.unref();
  }
  onModuleDestroy() {
    if (this.cleanupTimer) clearInterval(this.cleanupTimer);
  }
  async cleanupDeletedFiles() {
    await this.recoverStaleExtractions();
    const deleted = await this.docRepo.find({
      withDeleted: true,
      where: { deletedAt: Not(IsNull()), s3Key: Not(IsNull()) },
      take: 100,
      order: { deletedAt: 'ASC' },
    });
    for (const doc of deleted) {
      if (doc.currentVersionId || doc.pendingVersionId) continue;
      if (!doc.s3Key || !/^[a-f0-9-]{36}\.(pdf|png|jpg)$/.test(doc.s3Key))
        continue;
      try {
        await unlink(this.storagePath(doc.s3Key));
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code !== 'ENOENT') continue;
      }
      await this.docRepo
        .createQueryBuilder()
        .update()
        .set({ s3Key: null, fileUrl: null })
        .where('id=:id AND "deletedAt" IS NOT NULL', { id: doc.id })
        .execute();
    }
  }
  async recoverStaleExtractions() {
    const candidates = await this.docRepo
      .createQueryBuilder('d')
      .where("d.verificationReport ->> 'stage' = 'processing'")
      .take(100)
      .getMany();
    for (const item of candidates)
      await this.docRepo.manager.transaction(async (m) => {
        const doc = await m.getRepository(VisaDocument).findOne({
          where: { id: item.id },
          lock: { mode: 'pessimistic_write' },
        });
        if (
          !doc ||
          doc.verificationReport?.stage !== 'processing' ||
          !(
            Date.now() - Date.parse(doc.verificationReport.startedAt || '') >
            240000
          )
        )
          return;
        const reservation = doc.verificationReport.pageUsageReservation as
          UsageReservation | undefined;
        if (reservation) await releaseUsage(m, reservation, reservation.amount);
        doc.reviewRevision++;
        doc.status = DocumentStatus.FAILED;
        doc.verificationReport = {
          ...doc.verificationReport,
          stage: 'failed',
          error:
            'Processing was interrupted. Its reserved pages were released. Retry extraction.',
        };
        await m.getRepository(VisaDocument).save(doc);
        await recordDocumentEvent(
          m,
          doc,
          {
            id: doc.userId,
            name: 'Extraction recovery worker',
            role: 'system',
          },
          'extraction_recovered',
        );
      });
  }
  private readonly root = resolve(
    process.env.PRIVATE_DOCUMENT_ROOT || 'private-storage/documents',
  );
  private readonly busy = new Set<string>();
  constructor(
    @InjectRepository(VisaDocument)
    private readonly docRepo: Repository<VisaDocument>,
    private readonly security: PrivateFileSecurity,
    private readonly vault: DocumentVaultService,
  ) {}

  async getMyDocuments(userId: string) {
    const docs = await this.docRepo.find({
      where: { userId },
      order: { createdAt: 'DESC' },
    });
    return Promise.all(
      docs.map(async (doc) => {
        if (doc.verificationReport?.legacyEncrypted)
          doc.verificationReport = await new LegacyOcrMigration(
            this.docRepo.manager.connection,
            this.security,
          ).read(userId, doc.id, doc.verificationReport);
        return this.publicDocument(doc);
      }),
    );
  }

  private publicDocument(doc: VisaDocument) {
    const { s3Key, ...safe } = doc;
    if (safe.verificationReport?.authenticityScore !== undefined) {
      safe.status = DocumentStatus.WARNING;
      safe.verifiedAt = null;
      safe.verificationReport = {
        stage: 'legacy_demo_result',
        authenticityVerified: false,
        findings: [
          'Previous demonstration output is not verification evidence. Re-upload and extract this document.',
        ],
      };
    }
    return { ...safe, fileUrl: s3Key ? `/documents/${doc.id}/file` : null };
  }

  private async owned(userId: string, id: string) {
    const doc = await this.docRepo.findOne({ where: { id, userId } });
    if (!doc) throw new NotFoundException('Document not found');
    return doc;
  }

  async exportReport(userId: string, id: string) {
    // A shared row lock keeps the document and its audit history in one revision.
    return this.docRepo.manager.transaction(async (manager) => {
      const doc = await manager
        .getRepository(VisaDocument)
        .findOne({ where: { id, userId }, lock: { mode: 'pessimistic_read' } });
      if (!doc) throw new NotFoundException('Document not found');
      if (doc.verificationReport?.legacyEncrypted)
        doc.verificationReport = await new LegacyOcrMigration(
          this.docRepo.manager.connection,
          this.security,
        ).read(userId, doc.id, doc.verificationReport);
      const safe = this.publicDocument(doc);
      const events = await manager.getRepository(DocumentReviewEvent).find({
        where: { documentId: id, ownerId: userId },
        order: { revision: 'ASC' },
      });
      const report = safe.verificationReport || {};
      if (report.intelligenceSchema === 'ocr-v2' || report.intelligenceResultId) {
        const [result] = await manager.query(
          `SELECT r.*,v.state,v.scan_result,v.deleted_at FROM document_extraction_results r
           JOIN document_file_versions v ON v.id=r.version_id AND v.document_id=r.document_id AND v.owner_id=r.owner_id
           WHERE r.id=$1 AND r.document_id=$2 AND r.owner_id=$3 AND r.version_id=$4`,
          [report.intelligenceResultId, id, userId, doc.currentVersionId],
        );
        if (!result || result.state !== 'READY' || result.scan_result !== 'clean' || result.deleted_at)
          throw new ConflictException('Current security-approved extraction is unavailable');
        const data = JSON.parse(this.security.decrypt(result.payload, 'ocr:' + result.id, userId).toString('utf8'));
        if (data.schemaVersion !== 'ocr-v2' || !data.rawText?.trim() || !Array.isArray(data.pages) || !data.pages.length)
          throw new ConflictException('No usable extraction is available. Review or retry extraction.');
        const [latest] = await manager.query(
          'SELECT * FROM document_extraction_reviews WHERE result_id=$1 ORDER BY revision DESC LIMIT 1', [result.id],
        );
        const review = latest ? JSON.parse(this.security.decrypt(latest.payload, 'ocr-review:' + latest.id, userId).toString('utf8')) : {action:'DRAFT',corrections:{}};
        await manager.getRepository(PrivateFileAccessEvent).save({documentId:id,actorId:userId,action:'report_export'});
        return {
          reportVersion:'document-preparation-v2', exportedAt:new Date().toISOString(),
          document:{id:doc.id,title:doc.title,type:doc.documentType,versionId:result.version_id,resultId:result.id,revision:result.review_revision},
          stage:report.stage, reviewStatus:result.review_status, authenticityVerified:false,
          structuredDataAvailable:hasStructuredExtraction(data),
          ocr:data, studentReview:review,
          effectiveOcr:reviewedExtraction(data,review),
          confirmedOcr:['STUDENT_CONFIRMED','HUMAN_REVIEWED'].includes(result.review_status) ? reviewedExtraction(data,review) : null,
          notice:'Machine readings are preserved separately from student corrections. Partial extraction requires review; this report does not certify authenticity.',
        };
      }
      await manager
        .getRepository(PrivateFileAccessEvent)
        .save({ documentId: id, actorId: userId, action: 'report_export' });
      return {
        reportVersion: 'document-preparation-v1',
        exportedAt: new Date().toISOString(),
        document: {
          id: doc.id,
          title: doc.title,
          type: doc.documentType,
          revision: doc.reviewRevision,
          status: safe.status,
        },
        stage: report.stage || 'not_extracted',
        authenticityVerified: false,
        ocr: {
          provider: report.provider || null,
          pageCount: report.pageCount || null,
          processedAt: report.processedAt || null,
          fields: report.fields || {},
          pages: report.pages || [],
          rawText: report.rawText || '',
        },
        studentCorrections: report.confirmedFields || {},
        findings: report.findings || [],
        checks: report.checks || [],
        checkVersion: report.checkVersion || null,
        checkSources: report.checkSources || [],
        latestDecision: report.latestDecision || null,
        history: events.map((e) => ({
          revision: e.revision,
          action: e.action,
          reason: e.reason,
          actorName: e.actorName,
          actorRole: e.actorRole,
          createdAt: e.createdAt,
        })),
      };
    });
  }

  private storagePath(key: string | null) {
    if (!key || !/^[a-f0-9-]{36}\.(pdf|png|jpg)$/.test(key))
      throw new BadRequestException(
        'Re-upload this legacy document to private storage',
      );
    return resolve(this.root, key);
  }

  async download(
    userId: string,
    id: string,
    actorId = userId,
    action = 'download',
  ) {
    const doc = await this.owned(userId, id);
    if (doc.currentVersionId || doc.pendingVersionId)
      return this.vault.download(userId, id, undefined, actorId, action);
    this.storagePath(doc.s3Key);
    try {
      const buffer = this.security.decrypt(
        await this.vault.storage.get(doc.s3Key!, 'local'),
        doc.s3Key!,
        userId,
      );
      await this.security.scan(buffer);
      await this.docRepo.manager
        .getRepository(PrivateFileAccessEvent)
        .save({ documentId: id, actorId, action });
      return {
        buffer,
        mime: doc.mimeType || 'application/octet-stream',
      };
    } catch (error) {
      if (
        error instanceof ServiceUnavailableException ||
        error instanceof BadRequestException
      )
        throw error;
      throw new NotFoundException('File is unavailable; upload it again');
    }
  }

  async uploadDocument(
    userId: string,
    file: Express.Multer.File,
    documentType: string,
    title?: string,
  ) {
    return this.vault.upload(userId, file, { documentType, title });
  }

  async verifyDocument(
    userId: string,
    id: string,
    applicant = '',
    expectedVersionId?: string,
  ) {
    const key = process.env.OCR_SERVICE_KEY;
    if (!key)
      throw new ServiceUnavailableException(
        'OCR service is not configured. Your uploaded document is saved.',
      );
    const processingId = randomUUID();
    let pageReservation: UsageReservation | undefined;
    const actor = {
      id: userId,
      name: applicant || 'Document owner',
      role: 'owner',
    };
    await this.docRepo.manager.transaction(async (manager) => {
      const repo = manager.getRepository(VisaDocument);
      const doc = await repo.findOne({
        where: { id, userId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!doc) throw new NotFoundException('Document not found');
      if (expectedVersionId && doc.currentVersionId !== expectedVersionId)
        throw new ConflictException('Queued document version changed');
      if (doc.currentVersionId || doc.pendingVersionId) {
        const [version] = await manager.query(
          'SELECT state,mime,page_count FROM document_file_versions WHERE id=$1 AND document_id=$2',
          [doc.currentVersionId, id],
        );
        if (!version || version.state !== 'READY')
          throw new ConflictException(
            'Security checks must release this document before processing',
          );
        if (
          version.mime ===
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
          version.page_count > 5
        )
          throw new BadRequestException(
            'This file is saved securely; its OCR processing is deferred to the next phase',
          );
      }
      const previous = doc.verificationReport || {};
      if (['review_requested', 'accepted'].includes(previous.stage))
        throw new ConflictException(
          'Submitted or accepted documents cannot be reprocessed. Wait for the review outcome.',
        );
      if (
        previous.stage === 'processing' &&
        Date.now() -
          Date.parse(previous.startedAt || new Date().toISOString()) <
          180000
      )
        throw new ConflictException('Document is already processing');
      this.storagePath(doc.s3Key);
      if (previous.stage === 'processing' && previous.pageUsageReservation)
        await releaseUsage(
          manager,
          previous.pageUsageReservation,
          previous.pageUsageReservation.amount,
        );
      await reserveUsage(
        manager,
        userId,
        'ocrAttempts',
        1,
        'attempt:' + processingId,
      );
      pageReservation = await reserveUsage(
        manager,
        userId,
        'ocrPages',
        doc.verificationReport?.inspectedPageCount ||
          (doc.mimeType === 'application/pdf' ? 5 : 1),
        'pages:' + processingId,
      );
      doc.reviewRevision++;
      doc.status = DocumentStatus.VERIFYING;
      doc.verifiedAt = null;
      doc.verificationReport = {
        fileHash: previous.fileHash,
        storageProtection: previous.storageProtection,
        inspectedPageCount: previous.inspectedPageCount,
        scanStatus: previous.scanStatus,
        scannedAt: previous.scannedAt,
        stage: 'processing',
        processingId,
        startedAt: new Date().toISOString(),
        attempts: (previous.attempts || 0) + 1,
        pageUsageReservation: pageReservation,
        latestDecision: previous.latestDecision || null,
        authenticityVerified: false,
      };
      await repo.save(doc);
      await recordDocumentEvent(manager, doc, actor, 'extraction_started');
    });
    this.busy.add(id);
    try {
      const { buffer, mime } = await this.download(
        userId,
        id,
        userId,
        'extraction_read',
      );
      const form = new FormData();
      form.append(
        'file',
        new Blob([new Uint8Array(buffer)], { type: mime }),
        'document',
      );
      const response = await fetch(
        `${process.env.OCR_SERVICE_URL || 'http://127.0.0.1:8000'}/api/v1/documents/extract`,
        {
          method: 'POST',
          headers: { 'X-Service-Key': key },
          body: form,
          signal: AbortSignal.timeout(120000),
        },
      );
      if (!response.ok) throw new Error('OCR unavailable or file unreadable');
      const result = (await response.json()) as {
        rawText: string;
        pageCount: number;
        provider: string;
        pages: unknown[];
      };
      if (
        typeof result.rawText !== 'string' ||
        result.rawText.length > 60000 ||
        !Number.isInteger(result.pageCount) ||
        result.pageCount < 1 ||
        result.pageCount > 5
      )
        throw new Error('Invalid OCR response');
      const doc = await this.docRepo.manager.transaction(async (manager) => {
        const repo = manager.getRepository(VisaDocument);
        const current = await repo.findOne({
          where: { id, userId },
          lock: { mode: 'pessimistic_write' },
        });
        if (
          !current ||
          current.verificationReport?.processingId !== processingId ||
          current.verificationReport?.stage !== 'processing'
        )
          throw new ConflictException('Processing attempt was superseded');
        current.reviewRevision++;
        if (pageReservation)
          await releaseUsage(
            manager,
            pageReservation,
            pageReservation.amount - result.pageCount,
          );
        current.verificationReport = {
          ...current.verificationReport,
          ...result,
          ...extractionReport(result.rawText, applicant),
          checks: evidenceChecks(result.rawText, current.documentType),
          checkVersion: CHECK_VERSION,
          checkSources:
            current.documentType === 'passport'
              ? [
                  {
                    url: MRZ_SOURCE,
                    standard: 'ICAO Doc 9303 Parts 3/4',
                    checkedAt: '2026-12-10',
                    scope: 'TD3 MRZ check digit consistency',
                  },
                ]
              : [],
          stage: result.rawText.trim()
            ? 'awaiting_confirmation'
            : 'needs_clearer_scan',
          authenticityVerified: false,
          processedAt: new Date().toISOString(),
          requiresHumanReview: true,
        };
        current.status = DocumentStatus.WARNING;
        await repo.save(current);
        await recordDocumentEvent(
          manager,
          current,
          actor,
          'extraction_completed',
        );
        return current;
      });
      return this.publicDocument(doc);
    } catch {
      await this.docRepo.manager.transaction(async (manager) => {
        if (pageReservation)
          await releaseUsage(manager, pageReservation, pageReservation.amount);
        const repo = manager.getRepository(VisaDocument);
        const current = await repo.findOne({
          where: { id, userId },
          lock: { mode: 'pessimistic_write' },
        });
        if (
          !current ||
          current.verificationReport?.processingId !== processingId ||
          current.verificationReport?.stage !== 'processing'
        )
          return;
        current.reviewRevision++;
        current.status = DocumentStatus.FAILED;
        current.verificationReport = {
          ...current.verificationReport,
          stage: 'failed',
          error:
            'Extraction failed. Check the scan and retry; no verification decision was made.',
        };
        await repo.save(current);
        await recordDocumentEvent(manager, current, actor, 'extraction_failed');
      });
      throw new ServiceUnavailableException(
        'Extraction failed. Your file is saved; check the scan and retry.',
      );
    } finally {
      this.busy.delete(id);
    }
  }

  async confirm(
    userId: string,
    id: string,
    fields: Record<string, string>,
    name = 'Document owner',
  ) {
    const allowed = ['name', 'dateOfBirth', 'passportNumber', 'marks'];
    if (
      !fields ||
      typeof fields !== 'object' ||
      Array.isArray(fields) ||
      Object.keys(fields).some((k) => !allowed.includes(k)) ||
      Object.values(fields).some((v) => typeof v !== 'string' || v.length > 150)
    )
      throw new BadRequestException('Invalid confirmation fields');
    if (!fields.name?.trim())
      throw new BadRequestException('Confirm the document holder name');
    const doc = await this.docRepo.manager.transaction(async (manager) => {
      const repo = manager.getRepository(VisaDocument);
      const current = await repo.findOne({
        where: { id, userId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!current) throw new NotFoundException('Document not found');
      if (
        current.verificationReport?.intelligenceSchema === 'ocr-v2' ||
        current.verificationReport?.legacyEncrypted
      )
        throw new ConflictException(
          'Use structured extraction review; new corrections are stored encrypted',
        );
      if (
        !['awaiting_confirmation', 'correction_required'].includes(
          current.verificationReport?.stage,
        )
      )
        throw new ConflictException(
          'Details cannot be changed while submitted or accepted. Reload the document status.',
        );
      if (current.verificationReport?.stage === 'correction_required')
        await reserveUsage(
          manager,
          userId,
          'correctionRounds',
          1,
          'correction:' + id + ':' + current.reviewRevision,
        );
      current.reviewRevision++;
      current.verificationReport = {
        ...current.verificationReport,
        confirmedFields: fields,
        confirmedAt: new Date().toISOString(),
        stage: 'review_requested',
        authenticityVerified: false,
      };
      current.status = DocumentStatus.WARNING;
      current.verifiedAt = null;
      if (current.pendingVersionId) {
        const [pending] = await manager.query(
          'SELECT state FROM document_file_versions WHERE id=$1',
          [current.pendingVersionId],
        );
        if (pending && ['QUARANTINED', 'SCANNING'].includes(pending.state))
          throw new ConflictException(
            'Wait for replacement security checks before submitting a review',
          );
      }
      await repo.save(current);
      if (current.currentVersionId)
        await manager.query(
          "UPDATE document_file_versions SET review_status='NEEDS_REVIEW' WHERE id=$1",
          [current.currentVersionId],
        );
      await recordDocumentEvent(
        manager,
        current,
        { id: userId, name, role: 'owner' },
        'review_requested',
      );
      await notifyAssignedConsultant(
        manager,
        userId,
        'review-request:' + id + ':' + current.reviewRevision,
        'document',
        'Document ready for review',
        '/reviews',
      );
      return current;
    });
    return this.publicDocument(doc);
  }

  async history(userId: string, id: string) {
    await this.owned(userId, id);
    const events = await this.docRepo.manager
      .getRepository(DocumentReviewEvent)
      .find({
        where: { documentId: id, ownerId: userId },
        order: { revision: 'DESC' },
        take: 100,
      });
    return events.map(
      ({
        id: eventId,
        action,
        reason,
        actorName,
        createdAt,
        revision,
        snapshot,
      }) => ({
        id: eventId,
        action,
        reason,
        actorName,
        createdAt,
        revision,
        snapshot,
      }),
    );
  }

  async deleteDocument(userId: string, id: string) {
    const doc = await this.owned(userId, id);
    return this.vault.remove(userId, id, doc.fileRevision);
  }
}
