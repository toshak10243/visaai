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
import { createHash, randomUUID } from 'crypto';
import { mkdir, readFile, writeFile, unlink } from 'fs/promises';
import { resolve } from 'path';
import { VisaDocument, DocumentStatus } from './entities/document.entity';
import { DocumentReviewEvent } from './entities/document-review-event.entity';
import { recordDocumentEvent } from './document-review-event';
import { PrivateFileSecurity } from './private-file-security';
import { inspectFile } from './file-inspection';
import { PrivateFileAccessEvent } from './file-access.entity';
import { evidenceChecks, CHECK_VERSION, MRZ_SOURCE } from './evidence-checks';
import { reserveUsage, releaseUsage, UsageReservation } from './usage-policy';
import {
  DOCUMENT_TYPES,
  documentMime,
  extractionReport,
} from './document-rules';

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
  ) {}

  async getMyDocuments(userId: string) {
    const docs = await this.docRepo.find({
      where: { userId },
      order: { createdAt: 'DESC' },
    });
    return docs.map((doc) => this.publicDocument(doc));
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
      const safe = this.publicDocument(doc);
      const events = await manager.getRepository(DocumentReviewEvent).find({
        where: { documentId: id, ownerId: userId },
        order: { revision: 'ASC' },
      });
      const report = safe.verificationReport || {};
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
    const path = this.storagePath(doc.s3Key);
    try {
      const buffer = this.security.decrypt(
        await readFile(path),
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
    if (!file?.buffer || !file.size || file.size > 10 * 1024 * 1024)
      throw new BadRequestException('Upload a file up to 10 MB');
    if (
      !DOCUMENT_TYPES.includes(documentType as (typeof DOCUMENT_TYPES)[number])
    )
      throw new BadRequestException('Unsupported document category');
    if (
      title !== undefined &&
      (typeof title !== 'string' || title.length > 150)
    )
      throw new BadRequestException(
        'Title must be a string under 150 characters',
      );
    const mime = documentMime(file.buffer);
    if (!mime)
      throw new BadRequestException(
        'Only genuine PDF, JPG and PNG file formats are supported',
      );
    const hash = createHash('sha256').update(file.buffer).digest('hex');
    const scanStatus = await this.security.scan(file.buffer);
    const inspectedPageCount = await inspectFile(file.buffer, mime);
    const existing = await this.docRepo.find({ where: { userId } });
    if (
      existing.some(
        (d) =>
          d.verificationReport?.fileHash === hash &&
          d.documentType === documentType,
      )
    )
      throw new ConflictException(
        'This document is already uploaded. Use its Extract / retry action.',
      );
    const key = `${randomUUID()}.${mime === 'application/pdf' ? 'pdf' : mime === 'image/png' ? 'png' : 'jpg'}`;
    await mkdir(this.root, { recursive: true, mode: 0o700 });
    const path = this.storagePath(key);
    await writeFile(path, this.security.encrypt(file.buffer, key, userId), {
      flag: 'wx',
      mode: 0o600,
    });
    try {
      const doc = await this.docRepo.manager.transaction(async (manager) => {
        await reserveUsage(manager, userId, 'documents', 1, 'upload:' + key);
        const duplicates = await manager
          .getRepository(VisaDocument)
          .find({ where: { userId, documentType } });
        if (duplicates.some((d) => d.verificationReport?.fileHash === hash))
          throw new ConflictException('This document is already uploaded.');
        return manager.getRepository(VisaDocument).save({
          userId,
          documentType,
          title: title?.trim() || documentType.replace(/_/g, ' '),
          originalFileName: Array.from(file.originalname)
            .filter((char) => char.charCodeAt(0) >= 32)
            .join('')
            .slice(0, 255),
          s3Key: key,
          fileSize: file.size,
          mimeType: mime,
          status: DocumentStatus.UPLOADED,
          verificationReport: {
            inspectedPageCount,
            storageProtection: 'aes-256-gcm-v1',
            scanStatus,
            scannedAt: new Date().toISOString(),
            fileHash: hash,
            stage: 'uploaded',
            authenticityVerified: false,
          },
        });
      });
      return this.publicDocument(doc);
    } catch (error) {
      await unlink(path).catch(() => undefined);
      throw error;
    }
  }

  async verifyDocument(userId: string, id: string, applicant = '') {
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
      await repo.save(current);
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
    let storageKey: string | null = null;
    await this.docRepo.manager.transaction(async (manager) => {
      const repo = manager.getRepository(VisaDocument);
      const doc = await repo.findOne({
        where: { id, userId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!doc) throw new NotFoundException('Document not found');
      if (
        doc.verificationReport?.stage === 'processing' &&
        Date.now() -
          Date.parse(
            doc.verificationReport.startedAt || new Date().toISOString(),
          ) <
          180000
      )
        throw new ConflictException('Wait for processing to finish');
      doc.reviewRevision++;
      await recordDocumentEvent(
        manager,
        doc,
        { id: userId, name: 'Document owner', role: 'owner' },
        'document_deleted',
      );
      storageKey = doc.s3Key;
      await repo.save(doc);
      await repo.softRemove(doc);
    });
    if (storageKey && /^[a-f0-9-]{36}\.(pdf|png|jpg)$/.test(storageKey))
      await unlink(this.storagePath(storageKey)).catch(
        (error: NodeJS.ErrnoException) => {
          // File cleanup failure must not expose a deleted document again. Operators can reconcile orphan files.
          if (error.code !== 'ENOENT')
            console.error(
              'Private document file cleanup failed; reconciliation required',
            );
        },
      );
    return { success: true };
  }
}
