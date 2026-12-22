import {
  emitNotification,
  notifyAssignedConsultant,
} from '../notifications/notification-events';
import {
  Injectable,
  BadRequestException,
  ConflictException,
  NotFoundException,
  ServiceUnavailableException,
  HttpException,
} from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { randomUUID, createHash } from 'crypto';
import { DocumentVaultService } from './document-vault.service';
import { VisaDocument } from './entities/document.entity';
import { User } from '../users/entities/user.entity';
import { assertConsultantAccess } from '../consultants/consultant-access';
import {
  PROFILE_SECTIONS,
  normalizeRecords,
} from '../profiles/portfolio-schema';
import { usageContext, reserveUsage, releaseUsage } from './usage-policy';
import { settleOcrUsage } from './ocr-accounting';
import { OcrAiBudget, usdUnits } from './ocr-ai-budget';
import { OcrAiCoordinator } from './ocr-ai-coordinator';
import { geminiExtract } from './ocr-gemini';
import sharp from 'sharp';
import { hasStructuredExtraction } from './extraction-usability';
import { resumeReview, reviewedExtraction } from './ocr-reviewed';
import { parsePhoneNumberFromString } from 'libphonenumber-js/max';

export function privateOcrOrigin(
  value = process.env.OCR_SERVICE_URL || 'http://127.0.0.1:8000',
) {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error('Invalid private OCR origin configuration');
  }
  if (
    !['http:', 'https:'].includes(url.protocol) ||
    !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
    url.username ||
    url.password ||
    !['', '/'].includes(url.pathname) ||
    url.search ||
    url.hash
  )
    throw new Error(
      'Approved loopback OCR origin required; remote deployment needs infrastructure review',
    );
  return url.origin;
}
export function normalizedCompare(a: unknown, b: unknown, dataType?: string) {
  if (a == null || a === '') return 'MISSING_IN_DOCUMENT';
  if (b == null || b === '') return 'MISSING_IN_PROFILE';
  if (String(a) === String(b)) return 'EXACT_MATCH';
  if (dataType === 'phone') {
    const reference = String(b).trim().startsWith('+') ? parsePhoneNumberFromString(String(b)) : undefined;
    const candidate = String(a).trim().startsWith('+') ? parsePhoneNumberFromString(String(a)) : reference?.country ? parsePhoneNumberFromString(String(a),reference.country) : undefined;
    return reference?.isValid() && candidate?.isValid() && reference.number === candidate.number ? 'NORMALIZED_MATCH' : 'MISMATCH';
  }
  if (
    dataType === 'decimal' &&
    [a, b].every((v) => /^-?\d+(?:\.\d+)?$/.test(String(v)))
  ) {
    const normalize = (value: unknown) => {
      let text = String(value),
        negative = text.startsWith('-');
      if (negative) text = text.slice(1);
      let [integer, fraction = ''] = text.split('.');
      integer = integer.replace(/^0+(?=\d)/, '');
      fraction = fraction.replace(/0+$/, '');
      return (
        (negative && (integer !== '0' || fraction) ? '-' : '') +
        integer +
        (fraction ? '.' + fraction : '')
      );
    };
    return normalize(a) === normalize(b) ? 'NORMALIZED_MATCH' : 'MISMATCH';
  }

  const norm = (v: unknown) =>
    String(v)
      .normalize('NFKC')
      .toLocaleLowerCase('en')
      .replace(/[^\p{L}\p{N}]+/gu, ' ')
      .trim();
  return norm(a) === norm(b) ? 'NORMALIZED_MATCH' : 'MISMATCH';
}
export function validateIntelligenceResult(r: any) {
  if (
    !r ||
    r.schemaVersion !== 'ocr-v2' ||
    !['COMPLETED', 'PARTIAL'].includes(r.status) ||
    r.authenticityVerified !== false ||
    r.issuerVerification !== 'NOT_PERFORMED' ||
    typeof r.rawText !== 'string' ||
    r.rawText.length > 250000 ||
    !Array.isArray(r.pages) ||
    r.pages.length > 50 ||
    !Array.isArray(r.fields) ||
    r.fields.length > 160 ||
    !Array.isArray(r.findings) ||
    r.findings.length > 1000 ||
    !Array.isArray(r.tables) ||
    r.tables.length > 100 ||
    r.aiFallback?.enabled !== false ||
    r.aiFallback?.externalRequests !== 0 ||
    JSON.stringify(r).length > 2500000
  )
    throw new ServiceUnavailableException('Invalid private OCR result');
  const seen = new Set();
  for (const f of r.fields) {
    if (
      !/^[A-Za-z][A-Za-z0-9]{0,79}$/.test(f.key) ||
      seen.has(f.key) ||
      ![f.original, f.normalized].every(
        (v) => v === null || (typeof v === 'string' && v.length <= 2000),
      )
    )
      throw new ServiceUnavailableException('Invalid field contract');
    seen.add(f.key);
  }
  for (const p of r.pages)
    if (
      !Number.isInteger(p.number) ||
      p.number < 1 ||
      p.number > 50 ||
      typeof p.text !== 'string' ||
      p.text.length > 50000
    )
      throw new ServiceUnavailableException('Invalid page contract');
  return r;
}
@Injectable()
export class DocumentIntelligenceService {
  private previewRequests = 0;
  constructor(
    readonly db: DataSource,
    private readonly vault: DocumentVaultService,
  ) {}
  async onModuleInit() {
    privateOcrOrigin();
    const [schema] = await this.db.query(
      "SELECT to_regclass('document_extraction_results') IS NOT NULL AND to_regclass('document_extraction_ai_suggestions') IS NOT NULL AND to_regclass('ocr_ai_reconciliations') IS NOT NULL AND (SELECT count(*)=2 FROM information_schema.columns WHERE table_schema=current_schema() AND table_name='document_extraction_jobs' AND column_name IN ('usage_settled','language_hint')) AND EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema=current_schema() AND table_name='ocr_ai_usage' AND column_name='approval_reference') AS ready",
    );
    if (!schema.ready)
      throw new Error(
        'Apply the Phase 4 and Phase 4.2 document intelligence migrations before starting',
      );
    if (
      process.env.OCR_AI_FALLBACK_ENABLED &&
      process.env.OCR_AI_FALLBACK_ENABLED !== 'false'
    )
      throw new Error(
        'Automatic external OCR fallback remains disabled; use the separately approved synthetic workflow',
      );
    for (const key of ['OCR_ENABLED', 'OCR_WORKER_ENABLED'])
      if (process.env[key] && !['true', 'false'].includes(process.env[key]!))
        throw new Error('Invalid OCR boolean configuration');
  }
  private seal(value: unknown, context: string, owner: string) {
    return this.vault.security.encrypt(
      Buffer.from(JSON.stringify(value)),
      context,
      owner,
    );
  }
  private open(value: Buffer, context: string, owner: string) {
    return JSON.parse(
      this.vault.security.decrypt(value, context, owner).toString('utf8'),
    );
  }
  private async document(
    m: EntityManager,
    owner: string,
    id: string,
    lock = false,
  ) {
    const doc = await m.getRepository(VisaDocument).findOne({
      where: { id, userId: owner },
      ...(lock ? { lock: { mode: 'pessimistic_write' as const } } : {}),
    });
    if (!doc) throw new NotFoundException('Document not found');
    return doc;
  }
  private async eligible(
    m: EntityManager,
    owner: string,
    id: string,
    versionId?: string,
    lock = false,
  ) {
    const [account] = await m.query(
      `SELECT id FROM users WHERE id=$1 AND "isActive"=true AND role='student'`,
      [owner],
    );
    if (!account) throw new NotFoundException('Student unavailable');
    const doc = await this.document(m, owner, id, lock);
    if (
      !doc.currentVersionId ||
      (versionId && doc.currentVersionId !== versionId)
    )
      throw new ConflictException(
        'Current security-approved document version required',
      );
    const [v] = await m.query(
      'SELECT * FROM document_file_versions WHERE id=$1 AND document_id=$2 AND owner_id=$3',
      [doc.currentVersionId, id, owner],
    );
    if (
      !v ||
      v.state !== 'READY' ||
      v.scan_result !== 'clean' ||
      v.deleted_at ||
      v.purged_at
    )
      throw new ConflictException(
        'Security approval with a real clean scan is required',
      );
    return { doc, v };
  }
  async dispatchAutoRequests() {
    // Only explicit new-upload requests; historical uploads are never swept.
    // enqueue repeats ownership, clean/current version, quota and review guards
    // under its normal transaction. No external provider is dispatched here.
    const requests = await this.db.query(
      `SELECT v.id,v.document_id,v.owner_id FROM document_file_versions v JOIN documents d ON d."currentVersionId"=v.id AND d."userId"=v.owner_id JOIN users u ON u.id=v.owner_id WHERE v.processing_status='AUTO_REQUESTED' AND v.state='READY' AND v.scan_result='clean' AND v.deleted_at IS NULL AND v.purged_at IS NULL AND d."deletedAt" IS NULL AND u."isActive"=true AND u.role='student' ORDER BY v.created_at,v.id LIMIT 3`,
    );
    for (const request of requests) {
      try {
        await this.enqueue(request.owner_id, request.document_id, false, 'auto', request.id);
        // Cached/idempotent results may not touch the version processing slot.
        await this.db.query("UPDATE document_file_versions SET processing_status='QUEUED' WHERE id=$1 AND processing_status='AUTO_REQUESTED'",[request.id]);
      } catch {
        // Do not spin on quota/review/configuration failures or leak details.
        // Existing manual extraction is the explicit retry after resolution.
        await this.db.query("UPDATE document_file_versions SET processing_status='AUTO_BLOCKED' WHERE id=$1 AND processing_status='AUTO_REQUESTED'",[request.id]);
      }
    }
  }
  async capabilities() {
    const key = process.env.OCR_SERVICE_KEY;
    if (!key)
      throw new ServiceUnavailableException('Private OCR not configured');
    const r = await fetch(
      privateOcrOrigin() + '/api/v1/documents/capabilities',
      { headers: { 'X-Service-Key': key }, signal: AbortSignal.timeout(5000) },
    ).catch(() => null);
    if (!r?.ok)
      throw new ServiceUnavailableException('Private OCR service unavailable');
    return r.json();
  }
  async enqueue(
    owner: string,
    id: string,
    reprocess = false,
    language = 'auto',
    expectedVersion?: string,
  ) {
    if (process.env.OCR_ENABLED === 'false')
      throw new ServiceUnavailableException('Local OCR is disabled');
    if (!process.env.OCR_SERVICE_KEY)
      throw new ServiceUnavailableException(
        'Private OCR configuration pending',
      );
    return this.db.transaction(async (m) => {
      // Owner lock enforces per-account backpressure in addition to document serialization.
      const [user] = await m.query(
        'SELECT id FROM users WHERE id=$1 AND role=\'student\' AND "isActive"=true FOR UPDATE',
        [owner],
      );
      if (!user) throw new NotFoundException('Student unavailable');
      const { doc, v } = await this.eligible(m, owner, id, expectedVersion, true);
      const active = await m.query(
        "SELECT id,status FROM document_extraction_jobs WHERE \"documentId\"=$1 AND status IN('pending','processing') LIMIT 1",
        [id],
      );
      if (active.length) return active[0];
      const [last] = await m.query(
        'SELECT id,review_status FROM document_extraction_results WHERE version_id=$1 AND owner_id=$2 ORDER BY created_at DESC LIMIT 1',
        [v.id, owner],
      );
      if (last && !reprocess) return { resultId: last.id, status: 'succeeded' };
      if (
        ['review_requested', 'accepted'].includes(doc.verificationReport?.stage)
      )
        throw new ConflictException(
          'Wait for the existing review outcome before reprocessing',
        );
      const [{ count }] = await m.query(
        "SELECT count(*)::int AS count FROM document_extraction_jobs WHERE \"userId\"=$1 AND status IN('pending','processing')",
        [owner],
      );
      if (count >= 3)
        throw new ConflictException(
          'Three processing jobs are already queued; wait before adding more',
        );
      await m.query('SELECT pg_advisory_xact_lock(78421904)');
      const [{ count: globalCount }] = await m.query(
        "SELECT count(*)::int AS count FROM document_extraction_jobs WHERE status IN('pending','processing')",
      );
      if (globalCount >= 1000)
        throw new ServiceUnavailableException(
          'Processing queue is full; retry later',
        );
      await usageContext(m, owner);
      const jobId = randomUUID();
      await reserveUsage(m, owner, 'ocrAttempts', 1, 'ocr-v2-attempt:' + jobId);
      const pages = Number(v.page_count) || 1;
      const reservation = await reserveUsage(
        m,
        owner,
        'ocrPages',
        pages,
        'ocr-v2-pages:' + jobId,
      );
      // Reservation stays private in audit-safe encrypted result lifecycle; pages are known from inspection except DOCX logical block.
      await m.query(
        'INSERT INTO document_extraction_jobs(id,"documentId","versionId","userId",status,attempts,"nextAttemptAt",pipeline,stage,total_pages)VALUES($1,$2,$3,$4,\'pending\',0,now(),\'ocr-v2\',\'QUEUED\',$5)',
        [jobId, id, v.id, owner, v.page_count],
      );
      if (!['auto', 'en', 'hi'].includes(language))
        throw new BadRequestException('Unsupported OCR language');
      await m.query(
        'UPDATE document_extraction_jobs SET language_hint=$2 WHERE id=$1',
        [jobId, language],
      );
      await m.query(
        "UPDATE document_file_versions SET processing_status='QUEUED' WHERE id=$1",
        [v.id],
      );
      await this.vault.event(
        m,
        owner,
        id,
        reprocess ? 'ocr.reprocessing.requested' : 'ocr.requested',
        { jobId, versionId: v.id, pagesReserved: reservation.amount },
      );
      return { id: jobId, status: 'pending' };
    });
  }
  async releaseFailedPages(job: any) {
    await this.db.transaction(async (m) => {
      const [usage] = await m.query(
        'SELECT * FROM document_usage_events WHERE "userId"=$1 AND metric=\'ocrPages\' AND reference=$2',
        [job.userId, 'ocr-v2-pages:' + job.id],
      );
      if (usage)
        await releaseUsage(
          m,
          {
            userId: job.userId,
            period: usage.period,
            metric: 'ocrPages',
            reference: usage.reference,
            amount: usage.delta,
          },
          usage.delta,
        );
    });
  }
  async jobs(owner: string, id: string) {
    await this.document(this.db.manager, owner, id);
    return this.db.query(
      'SELECT id,"versionId",status,stage,progress_page,total_pages,attempts,"errorCode","createdAt",completed_at FROM document_extraction_jobs WHERE "userId"=$1 AND "documentId"=$2 ORDER BY "createdAt" DESC,id DESC LIMIT 20',
      [owner, id],
    );
  }
  async history(actor: User, id: string, page = 1) {
    await this.document(this.db.manager, actor.id, id);
    return this.db.query(
      'SELECT id,version_id,review_revision,review_status,created_at FROM document_extraction_results WHERE owner_id=$1 AND document_id=$2 ORDER BY created_at DESC,id DESC LIMIT 20 OFFSET $3',
      [actor.id, id, (page - 1) * 20],
    );
  }
  async result(actor: User, id: string, resultId: string) {
    return this.db.transaction(async (m) => {
      const [r] = await m.query(
        'SELECT * FROM document_extraction_results WHERE id=$1 AND document_id=$2',
        [resultId, id],
      );
      if (!r) throw new NotFoundException('Extraction not found');
      const doc = await this.document(m, r.owner_id, id);
      if (actor.id !== r.owner_id) {
        if (
          !['REQUESTED', 'HUMAN_REVIEWED', 'CORRECTION_REQUIRED'].includes(
            r.review_status,
          )
        )
          throw new NotFoundException('Submitted extraction not found');
        await assertConsultantAccess(m, actor, r.owner_id);
      }
      const [v] = await m.query(
        'SELECT state,scan_result,mime FROM document_file_versions WHERE id=$1 AND owner_id=$2',
        [r.version_id, r.owner_id],
      );
      if (!v || v.state !== 'READY' || v.scan_result !== 'clean')
        throw new ConflictException('Extraction source is no longer available');
      const [review] = await m.query(
        'SELECT * FROM document_extraction_reviews WHERE result_id=$1 ORDER BY revision DESC LIMIT 1',
        [r.id],
      );
      await this.vault.event(m, actor.id, id, 'ocr.result.viewed', {
        resultId: r.id,
        versionId: r.version_id,
      });
      const data = this.open(r.payload, 'ocr:' + r.id, r.owner_id);
      const reviewed = review ? this.open(review.payload, 'ocr-review:' + review.id, r.owner_id) : {corrections:{},action:'DRAFT'};
      const effective = reviewedExtraction(data, reviewed);
      effective.profileComparisons = (data.profileComparisons || []).map((comparison: any)=>{
        const field = effective.fields.find((f: any)=>f.key===comparison.field);
        return {...comparison,documentValue:field?.normalized ?? null,outcome:normalizedCompare(field?.normalized,comparison.profileValue,comparison.field==='phone'?'phone':field?.dataType)};
      });
      const currentVersion = doc.currentVersionId === r.version_id && doc.verificationReport?.intelligenceResultId === r.id;
      return {
        id: r.id,
        documentId: id,
        jobId: r.job_id,
        versionId: r.version_id,
        mime: v.mime,
        currentVersion:
          doc.currentVersionId === r.version_id &&
          doc.verificationReport?.intelligenceResultId === r.id,
        createdAt: r.created_at,
        revision: r.review_revision,
        reviewStatus: r.review_status,
        data, review:reviewed, effective,
        canonical: {
          ...(data.canonical || {schemaVersion:'canonical-document-v1',legacyAdapter:true,structureTruncated:true}),
          documentId:id,versionId:r.version_id,resultId:r.id,
          reviewRevision:r.review_revision,reviewStatus:r.review_status,
          fieldsRef:'effective.fields',tablesRef:'effective.tables',resumeRef:'effective.resume',
          fullTextRef:'data.rawText',sourceEvidenceRef:'data.pages',
          currentVersion,
        },
        confirmedData: currentVersion && ['STUDENT_CONFIRMED','HUMAN_REVIEWED'].includes(r.review_status) ? effective : null,
      };
    });
  }
  async reviewHistory(actor: User, id: string, resultId: string, page = 1) {
    await this.result(actor, id, resultId);
    const rows = await this.db.query(
      'SELECT e.*,r.owner_id,u.role AS actor_role FROM document_extraction_reviews e JOIN document_extraction_results r ON r.id=e.result_id JOIN users u ON u.id=e.actor_id JOIN documents d ON d.id=r.document_id WHERE e.result_id=$1 AND d."deletedAt" IS NULL ORDER BY e.revision DESC LIMIT 20 OFFSET $2',
      [resultId, (page - 1) * 20],
    );
    return rows.map((row: any) => {
      const review = this.open(
        row.payload,
        'ocr-review:' + row.id,
        row.owner_id,
      );
      return {
        revision: row.revision,
        action: row.action,
        actorRole: review.actorRole || row.actor_role,
        createdAt: row.created_at,
        review,
      };
    });
  }
  async cancel(owner: string, id: string, jobId: string) {
    const result = await this.db.transaction(async (m) => {
      await this.document(m, owner, id, true);
      const rows = await m.query(
        'UPDATE document_extraction_jobs SET cancel_requested=true,status=\'cancelled\',stage=\'CANCELLED\',"claimToken"=NULL,"lockedAt"=NULL,completed_at=now() WHERE id=$1 AND "documentId"=$2 AND "userId"=$3 AND status IN(\'pending\',\'processing\') RETURNING "versionId"',
        [jobId, id, owner],
      );
      if (!rows[0]?.length)
        throw new ConflictException('Job cannot be cancelled');
      await this.vault.event(m, owner, id, 'ocr.cancelled', { jobId });
      return { status: 'cancelled' };
    });
    await settleOcrUsage(this.db, owner);
    return result;
  }
  private async comparisons(
    m: EntityManager,
    owner: string,
    doc: any,
    result: any,
  ) {
    const [account] = await m.query(
      'SELECT "firstName","lastName",email,phone FROM users WHERE id=$1',
      [owner],
    );
    const [personal] = await m.query(
      'SELECT "dateOfBirth"::text AS "dateOfBirth" FROM student_profile_personal WHERE "userId"=$1 LIMIT 1',
      [owner],
    );
    const profile: any = {
      fullName: [account.firstName, account.lastName].filter(Boolean).join(' '),
      email: account.email,
      phone: account.phone,
      dateOfBirth: personal?.dateOfBirth,
    };
    if (
      doc.associationId &&
      ['education', 'language', 'experience'].includes(doc.associationKind)
    ) {
      // Association is looked up again under the same owner. Never merge an arbitrary record.
      const [record] = await m.query(
        'SELECT * FROM student_profile_' +
          doc.associationKind +
          ' WHERE id=$1 AND "userId"=$2',
        [doc.associationId, owner],
      );
      if (record)
        Object.assign(profile, record, {
          percentage:
            record.gradingSystem === 'Percentage' ? record.score : null,
          cgpa: record.gradingSystem === 'CGPA' ? record.score : null,
          gradingScale: ['CGPA', 'GPA'].includes(record.gradingSystem)
            ? record.maximumScore
            : null,
          fullName: profile.fullName,
        });
    }
    const comparisons = result.fields.map((f: any) => ({
      field: f.key,
      documentValue: f.normalized,
      profileValue: profile[f.key] ?? null,
      outcome: normalizedCompare(f.normalized, profile[f.key], f.key === 'phone' ? 'phone' : f.dataType),
      sourceVersionId: doc.currentVersionId,
    }));
    const previous = await m.query(
      'SELECT r.id,r.version_id,r.payload FROM document_extraction_results r JOIN documents d ON d.id=r.document_id JOIN document_file_versions v ON v.id=r.version_id WHERE r.owner_id=$1 AND r.document_id<>$2 AND d."deletedAt" IS NULL AND d."currentVersionId"=r.version_id AND v.state=\'READY\' AND v.scan_result=\'clean\' AND d."verificationReport"->>\'intelligenceResultId\'=r.id::text ORDER BY r.created_at DESC LIMIT 20',
      [owner, doc.id],
    );
    const cross = [];
    for (const r of previous) {
      const data = this.open(r.payload, 'ocr:' + r.id, owner);
      for (const key of ['fullName', 'dateOfBirth']) {
        const a = result.fields.find((f: any) => f.key === key)?.normalized,
          b = data.fields.find((f: any) => f.key === key)?.normalized;
        if (a && b)
          cross.push({
            field: key,
            otherResultId: r.id,
            otherVersionId: r.version_id,
            outcome: normalizedCompare(a, b),
          });
      }
    }
    return { profileComparisons: comparisons, crossDocumentComparisons: cross };
  }
  async run(job: any) {
    const [claim] = await this.db.query(
      'SELECT id FROM document_extraction_jobs WHERE id=$1 AND "claimToken"=$2 AND status=\'processing\' AND cancel_requested=false',
      [job.id, job.claimToken],
    );
    if (!claim) throw new ConflictException('Job lease was superseded');
    const { doc, v } = await this.eligible(
      this.db.manager,
      job.userId,
      job.documentId,
      job.versionId,
    );
    const { buffer, mime } = await this.vault.download(
      job.userId,
      job.documentId,
      v.id,
      job.userId,
      'ocr.read',
    );
    await this.vault.event(
      this.db.manager,
      job.userId,
      job.documentId,
      'ocr.started',
      { jobId: job.id, versionId: job.versionId, actorRole: 'system' },
    );
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), 195000);
    let lost = false;
    const heartbeat = setInterval(() => {
      void this.db
        .query(
          'UPDATE document_extraction_jobs SET "lockedAt"=now() WHERE id=$1 AND "claimToken"=$2 AND status=\'processing\' AND cancel_requested=false RETURNING id',
          [job.id, job.claimToken],
        )
        .then((rows) => {
          if (!rows[0]?.length) {
            lost = true;
            abort.abort();
          }
        })
        .catch(() => {
          lost = true;
          abort.abort();
        });
    }, 10000);
    try {
      const form = new FormData();
      form.append(
        'file',
        new Blob([new Uint8Array(buffer)], { type: mime }),
        'document',
      );
      form.append(
        'selected_type',
        doc.documentType + (job.language_hint === 'hi' ? '_hindi' : ''),
      );
      const response = await fetch(
        privateOcrOrigin() + '/api/v1/documents/analyze',
        {
          method: 'POST',
          headers: { 'X-Service-Key': process.env.OCR_SERVICE_KEY! },
          redirect: 'error',
          body: form,
          signal: abort.signal,
        },
      );
      if ([413, 422].includes(response.status))
        throw new BadRequestException(
          'Document exceeds processing limits or cannot be read; upload a supported clearer version',
        );
      if (!response.ok || !response.body)
        throw new ServiceUnavailableException('OCR worker unavailable');
      let pending = '',
        result: any = null;
      const decoder = new TextDecoder();
      const reader = response.body.getReader();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        pending += decoder.decode(value, { stream: true });
        if (pending.length > 2600000) throw new Error('Response limit');
        let position;
        while ((position = pending.indexOf('\n')) >= 0) {
          const line = pending.slice(0, position);
          pending = pending.slice(position + 1);
          if (!line) continue;
          const event = JSON.parse(line);
          if (event.event === 'error') {
            if (['RESOURCE_LIMIT', 'UNREADABLE_DOCUMENT'].includes(event.code))
              throw new BadRequestException(
                'Document exceeds processing limits or is unreadable; upload a supported clearer version',
              );
            throw new ServiceUnavailableException('OCR processing incomplete');
          }
          if (event.event === 'result')
            result = validateIntelligenceResult(event.result);
          if (event.event === 'progress') {
            if (
              ![
                'PREPARING',
                'QUALITY_ANALYSIS',
                'EXTRACTING',
                'VALIDATING',
              ].includes(event.stage) ||
              !Number.isInteger(event.page) ||
              event.page < 0 ||
              event.page > 50
            )
              throw new Error('Progress contract');
            if (
              v.mime ===
              'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
            ) {
              event.page = 0;
              event.total = null;
            }
            const updated = await this.db.query(
              'UPDATE document_extraction_jobs SET stage=$3,progress_page=$4,total_pages=$5,"lockedAt"=now() WHERE id=$1 AND "claimToken"=$2 AND status=\'processing\' AND cancel_requested=false RETURNING id',
              [job.id, job.claimToken, event.stage, event.page, event.total],
            );
            if (!updated[0]?.length) {
              lost = true;
              abort.abort();
              throw new ConflictException('Job superseded');
            }
          }
        }
      }
      if (!result || lost)
        throw new ConflictException('Processing did not finish');
      await this.db.transaction(async (m) => {
        const { doc: current } = await this.eligible(
          m,
          job.userId,
          job.documentId,
          job.versionId,
          true,
        );
        const [active] = await m.query(
          'SELECT id FROM document_extraction_jobs WHERE id=$1 AND "claimToken"=$2 AND status=\'processing\' AND cancel_requested=false FOR UPDATE',
          [job.id, job.claimToken],
        );
        if (!active) throw new ConflictException('Job lease lost');
        const comparisons = await this.comparisons(
          m,
          job.userId,
          {
            ...current,
            associationKind: v.association_kind,
            associationId: v.association_id,
          },
          result,
        );
        Object.assign(result, comparisons);
        const id = randomUUID();
        await m.query(
          "INSERT INTO document_extraction_results(id,document_id,version_id,owner_id,job_id,schema_version,payload)VALUES($1,$2,$3,$4,$5,'ocr-v2',$6)",
          [
            id,
            current.id,
            v.id,
            job.userId,
            job.id,
            this.seal(result, 'ocr:' + id, job.userId),
          ],
        );
        current.verificationReport = {
          ...current.verificationReport,
          stage: 'awaiting_confirmation',
          intelligenceResultId: id,
          intelligenceSchema: 'ocr-v2',
          processedAt: new Date().toISOString(),
          authenticityVerified: false,
        };
        current.reviewRevision++;
        await m.getRepository(VisaDocument).save(current);
        await m.query(
          'UPDATE document_extraction_jobs SET status=\'succeeded\',stage=$3,"claimToken"=NULL,"lockedAt"=NULL,completed_at=now() WHERE id=$1 AND "claimToken"=$2',
          [
            job.id,
            job.claimToken,
            result.status === 'PARTIAL' ? 'PARTIAL' : 'AWAITING_REVIEW',
          ],
        );
        await m.query(
          "UPDATE document_file_versions SET processing_status='COMPLETED',processing_engine='hybrid-local',processing_engine_version='ocr-v2' WHERE id=$1",
          [v.id],
        );
        await this.vault.event(m, job.userId, current.id, 'ocr.completed', {
          jobId: job.id,
          resultId: id,
          versionId: v.id,
          status: result.status,
        });
        await emitNotification(
          m,
          job.userId,
          'ocr-completed:' + id,
          'document',
          'Document extraction ready',
          'Your document information is ready for review. Open the secure workspace to inspect it.',
          '/documents/' + current.id + '/review',
        );
      });
    } finally {
      clearTimeout(timer);
      clearInterval(heartbeat);
      abort.abort();
    }
  }
  async review(
    actor: User,
    id: string,
    resultId: string,
    body: {
      revision: number;
      action: string;
      corrections: Record<string, string | null>;
      note?: string;
      tableCorrections?: Record<string, string | null>;
      resumeCorrections?: Record<string, unknown>;
      documentClassification?: string;
    },
  ) {
    const existing = await this.result(actor, id, resultId);
    if (body.action === 'STUDENT_CONFIRMED' &&
        (!existing.data.rawText?.trim() ||
         !hasStructuredExtraction(existing.data)))
      throw new BadRequestException('No structured extraction is available to confirm. Retry extraction or request expert review.');
    const documentClassification =
      body.documentClassification ??
      existing.review.documentClassification ??
      null;
    if (
      documentClassification !== null &&
      ![
        'passport',
        'academic',
        'degree',
        'english',
        'resume',
        'employment',
        'financial',
        'university',
        'immigration',
        'UNKNOWN',
      ].includes(documentClassification)
    )
      throw new BadRequestException('Unsupported review classification');
    const ownerId = (
      await this.db.query(
        'SELECT owner_id FROM document_extraction_results WHERE id=$1',
        [resultId],
      )
    )[0].owner_id;
    const owner = actor.id === ownerId;
    const studentActions = ['DRAFT', 'STUDENT_CONFIRMED', 'REQUESTED', 'WITHDRAWN'];
    if (
      owner
        ? !studentActions.includes(body.action)
        : !['HUMAN_REVIEWED', 'CORRECTION_REQUIRED'].includes(body.action)
    )
      throw new BadRequestException('Review action is not permitted');
    if (!owner && !body.note?.trim())
      throw new BadRequestException('Reviewer reason is required');
    if (body.action === 'WITHDRAWN' && !body.note?.trim())
      throw new BadRequestException('Withdrawal reason is required');
    body.corrections = {
      ...existing.review.corrections,
      ...body.corrections,
    };
    const resumeCorrections = {...existing.review.resumeCorrections,...body.resumeCorrections};
    resumeReview(existing.data.resume,resumeCorrections);
    const tableCorrections = {
      ...existing.review.tableCorrections,
      ...body.tableCorrections,
    };
    if (Object.keys(tableCorrections).length > 500)
      throw new BadRequestException('Too many table corrections');
    for (const [key, value] of Object.entries(tableCorrections)) {
      if (
        !/^\d+:\d+:\d+$/.test(key) ||
        (value !== null && (typeof value !== 'string' || value.length > 2000))
      )
        throw new BadRequestException('Invalid table correction');
      const [t, r, c] = key.split(':').map(Number);
      if (existing.data.tables[t]?.rows[r]?.cells[c] === undefined)
        throw new BadRequestException('Table source cell not found');
    }
    if (
      Buffer.byteLength(
        JSON.stringify({
          corrections: body.corrections,
          resumeCorrections,
          tableCorrections,
          note: body.note,
        }),
      ) > 180000
    )
      throw new BadRequestException(
        'Review draft is too large; reduce the correction payload',
      );
    const keys = new Set(existing.data.fields.map((f: any) => f.key));
    if (
      !body.corrections ||
      Object.keys(body.corrections).length > 160 ||
      Object.entries(body.corrections).some(
        ([k, v]) =>
          !keys.has(k) ||
          (v !== null && (typeof v !== 'string' || v.length > 2000)),
      )
    )
      throw new BadRequestException('Invalid correction fields');
    if (
      body.corrections.accountNumber != null &&
      !/^\*{4}\d{0,4}$/.test(body.corrections.accountNumber)
    )
      throw new BadRequestException(
        'Keep account identifiers masked; use only the last four digits',
      );
    for (const field of existing.data.fields) {
      if (
        field.origin === 'calculated' &&
        Object.hasOwn(body.corrections, field.key) &&
        body.corrections[field.key] !== field.normalized
      )
        throw new BadRequestException(
          'Calculated machine values are retained; correct the printed input fields instead',
        );
    }
    if (owner && ['STUDENT_CONFIRMED', 'REQUESTED'].includes(body.action)) {
      for (const field of existing.data.fields) {
        const changed = Object.hasOwn(body.corrections, field.key),
          value = changed ? body.corrections[field.key] : field.normalized;
        if (value == null) {
          if (field.original != null && !changed)
            throw new BadRequestException(
              'Correct or mark unavailable: ' + field.label,
            );
          continue;
        }
        if (field.dataType === 'decimal' && !/^-?\d+(?:\.\d+)?$/.test(value))
          throw new BadRequestException(
            'Confirm a normalized numeric value: ' + field.label,
          );
        if (
          field.dataType === 'date' &&
          (!/^\d{4}-\d{2}-\d{2}$/.test(value) ||
            Number.isNaN(Date.parse(value)) ||
            new Date(value).toISOString().slice(0, 10) !== value)
        )
          throw new BadRequestException(
            'Confirm an unambiguous ISO date: ' + field.label,
          );
      }
    }
    return this.db.transaction(async (m) => {
      const doc = await this.document(m, ownerId, id, true);
      const [r] = await m.query(
        'SELECT * FROM document_extraction_results WHERE id=$1 AND document_id=$2 FOR UPDATE',
        [resultId, id],
      );
      if (!r || r.review_revision !== body.revision)
        throw new ConflictException('Review changed; reload before saving');
      if (
        doc.currentVersionId !== r.version_id ||
        doc.verificationReport?.intelligenceResultId !== r.id
      )
        throw new ConflictException(
          'Historical extraction cannot change current review',
        );
      if (!owner) await assertConsultantAccess(m, actor, r.owner_id, true);
      if (owner && (r.review_status === 'HUMAN_REVIEWED' || (r.review_status === 'REQUESTED' && body.action !== 'WITHDRAWN')))
        throw new ConflictException(
          'Wait for expert review before changing this result',
        );
      if (body.action === 'WITHDRAWN' && (!owner || r.review_status !== 'REQUESTED'))
        throw new ConflictException('Only the owner can withdraw a still-pending review request');
      const reviewId = randomUUID(),
        revision = r.review_revision + 1;
      await m.query(
        'INSERT INTO document_extraction_reviews(id,result_id,actor_id,revision,action,payload)VALUES($1,$2,$3,$4,$5,$6)',
        [
          reviewId,
          r.id,
          actor.id,
          revision,
          body.action,
          this.seal(
            {
              corrections: body.corrections,
              resumeCorrections,
              documentClassification,
              tableCorrections,
              action: body.action,
              actorRole: actor.role,
              actorId: actor.id,
              note: body.note || null,
              at: new Date().toISOString(),
            },
            'ocr-review:' + reviewId,
            r.owner_id,
          ),
        ],
      );
      await m.query(
        'UPDATE document_extraction_results SET review_revision=$2,review_status=$3 WHERE id=$1',
        // Withdrawal is an audit action returning the workflow to its existing draft state.
        [r.id, revision, body.action === 'WITHDRAWN' ? 'DRAFT' : body.action],
      );
      if (body.action === 'WITHDRAWN')
        doc.verificationReport = {...doc.verificationReport,stage:'awaiting_confirmation'};
      else if (body.action === 'REQUESTED')
        doc.verificationReport = {
          ...doc.verificationReport,
          stage: 'review_requested',
        };
      else if (body.action === 'CORRECTION_REQUIRED')
        doc.verificationReport = {
          ...doc.verificationReport,
          stage: 'correction_required',
        };
      else if (body.action === 'HUMAN_REVIEWED')
        doc.verificationReport = {
          ...doc.verificationReport,
          stage: 'accepted',
          authenticityVerified: false,
        };
      await m.query(
        'UPDATE document_file_versions SET review_status=$2 WHERE id=$1',
        [
          r.version_id,
          body.action === 'REQUESTED'
            ? 'NEEDS_REVIEW'
            : ['DRAFT','WITHDRAWN'].includes(body.action)
              ? 'NOT_REVIEWED'
              : body.action,
        ],
      );
      if (body.action === 'REQUESTED')
        await notifyAssignedConsultant(
          m,
          r.owner_id,
          'ocr-review-request:' + r.id + ':' + revision,
          'document',
          'Document ready for expert review',
          '/reviews',
        );
      if (!owner)
        await emitNotification(
          m,
          r.owner_id,
          'ocr-expert-review:' + r.id + ':' + revision,
          'document',
          'Document review updated',
          'A reviewer updated your document review. Open the secure workspace for details.',
          '/documents/' + id + '/review',
        );
      doc.reviewRevision++;
      await m.getRepository(VisaDocument).save(doc);
      await this.vault.event(
        m,
        actor.id,
        id,
        'ocr.review.' + body.action.toLowerCase(),
        { resultId, revision },
      );
      return { revision, reviewStatus: body.action === 'WITHDRAWN' ? 'DRAFT' : body.action };
    });
  }
  async reconcile(actor: User, id: string, resultId: string, body: any) {
    // Only existing non-identity records are eligible; never create or silently merge records.
    const viewed = await this.result(actor, id, resultId);
    const allowed: any = {
      education: {
        institution: 'institution',
        course: 'programme',
        specialization: 'specialization',
        percentage: 'score',
        cgpa: 'score',
        gradingScale: 'maximumScore',
      },
      language: {
        testDate: 'testDate',
        overall: 'overall',
        reading: 'reading',
        listening: 'listening',
        speaking: 'speaking',
        writing: 'writing',
      },
      experience: {
        organization: 'organization',
        jobTitle: 'jobTitle',
        startDate: 'startDate',
        endDate: 'endDate',
      },
    };
    if (!allowed[body.section] || !allowed[body.section][body.fieldKey])
      throw new BadRequestException(
        'Identity updates and unsupported profile fields are not allowed',
      );
    if (
      !['STUDENT_CONFIRMED', 'REQUESTED', 'HUMAN_REVIEWED'].includes(
        viewed.reviewStatus,
      ) ||
      viewed.revision !== body.reviewRevision
    )
      throw new ConflictException(
        'Confirm the current extraction review first',
      );
    const f = viewed.data.fields.find((x: any) => x.key === body.fieldKey);
    const value = Object.hasOwn(viewed.review.corrections, body.fieldKey)
      ? viewed.review.corrections[body.fieldKey]
      : f?.normalized;
    if (value == null)
      throw new BadRequestException(
        'Unavailable value cannot update a profile',
      );
    return this.db.transaction(async (m) => {
      const doc = await this.document(m, actor.id, id, true);
      if (
        doc.currentVersionId !== viewed.versionId ||
        doc.verificationReport?.intelligenceResultId !== resultId
      )
        throw new ConflictException('Document changed');
      const [review] = await m.query(
        'SELECT review_revision FROM document_extraction_results WHERE id=$1 AND owner_id=$2 FOR UPDATE',
        [resultId, actor.id],
      );
      if (!review || review.review_revision !== body.reviewRevision)
        throw new ConflictException('Review changed');
      const [profile] = await m.query(
        'SELECT "portfolioRevision" AS revision FROM student_profiles WHERE "userId"=$1 FOR UPDATE',
        [actor.id],
      );
      if (profile?.revision !== body.profileRevision)
        throw new ConflictException('Profile changed; reload');
      const section = PROFILE_SECTIONS.find((s) => s.key === body.section)!;
      const rows = await m.query(
        'SELECT * FROM student_profile_' +
          section.key +
          ' WHERE "userId"=$1 ORDER BY position,id LIMIT 50',
        [actor.id],
      );
      const record = rows.find((r: any) => r.id === body.recordId);
      if (!record)
        throw new NotFoundException('Choose an existing owned profile record');
      const target = allowed[section.key][body.fieldKey];
      const definition = section.fields.find((f) => f.key === target)!;
      if (
        (body.fieldKey === 'percentage' &&
          record.gradingSystem !== 'Percentage') ||
        (body.fieldKey === 'cgpa' && record.gradingSystem !== 'CGPA')
      )
        throw new BadRequestException(
          'Existing grading system differs; edit the profile explicitly',
        );
      const selected: Record<string, unknown> = { id: record.id };
      for (const f of section.fields) {
        let v = record[f.key];
        if (v instanceof Date) v = v.toISOString().slice(0, 10);
        if (f.type === 'number' && v != null) v = Number(v);
        selected[f.key] = v;
      }
      selected[target] = definition.type === 'number' ? Number(value) : value;
      normalizeRecords(section, [selected]);
      await m.query(
        'UPDATE student_profile_' +
          section.key +
          ' SET "' +
          target +
          '"=$3 WHERE id=$1 AND "userId"=$2',
        [record.id, actor.id, selected[target]],
      );
      await m.query(
        'UPDATE student_profiles SET "portfolioRevision"="portfolioRevision"+1,"updatedAt"=now() WHERE "userId"=$1',
        [actor.id],
      );
      await m.query(
        'INSERT INTO document_profile_reconciliations(id,owner_id,result_id,section,record_id,field_key,profile_revision)VALUES($1,$2,$3,$4,$5,$6,$7)',
        [
          randomUUID(),
          actor.id,
          resultId,
          section.key,
          record.id,
          target,
          body.profileRevision + 1,
        ],
      );
      await this.vault.event(m, actor.id, id, 'ocr.profile.reconciled', {
        resultId,
        section: section.key,
        recordId: record.id,
        fieldKey: target,
      });
      return { profileRevision: body.profileRevision + 1 };
    });
  }
  async previewResultPage(
    actor: User,
    id: string,
    resultId: string,
    page: number,
  ) {
    const result = await this.result(actor, id, resultId);
    const [row] = await this.db.query(
      'SELECT owner_id FROM document_extraction_results WHERE id=$1 AND document_id=$2',
      [resultId, id],
    );
    const bytes = await this.previewPage(
      actor,
      id,
      result.versionId,
      page,
      row.owner_id,
    );
    await this.result(actor, id, resultId);
    return bytes;
  }
  async previewPage(
    actor: User,
    id: string,
    version: string,
    page: number,
    owner = actor.id,
  ) {
    if (!Number.isInteger(page) || page < 1 || page > 50)
      throw new BadRequestException('Bounded page number required');
    const original = await this.vault.readyVersion(owner, id, version);
    if (
      ![
        'application/pdf',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      ].includes(original.mime) ||
      original.scan_result !== 'clean'
    )
      throw new ConflictException('Security-approved PDF or DOCX required');
    if (this.previewRequests >= 2)
      throw new HttpException('Preview capacity busy; retry shortly', 429);
    this.previewRequests++;
    try {
      const file = await this.vault.download(
        owner,
        id,
        version,
        actor.id,
        'document.page.preview',
      );
      const form = new FormData();
      form.append(
        'file',
        new Blob([new Uint8Array(file.buffer)], { type: original.mime }),
        original.mime === 'application/pdf' ? 'document.pdf' : 'document.docx',
      );
      form.append('page', String(page));
      const response = await fetch(
        privateOcrOrigin() + '/api/v1/documents/preview-page',
        {
          method: 'POST',
          redirect: 'error',
          headers: { 'X-Service-Key': process.env.OCR_SERVICE_KEY! },
          body: form,
          signal: AbortSignal.timeout(25000),
        },
      );
      if (!response.ok || !response.body) {
        await response.body?.cancel();
        if ([413, 422].includes(response.status))
          throw new BadRequestException(
            'Page unavailable or exceeds safe preview limits; download the original',
          );
        throw new ServiceUnavailableException(
          'Page preview unavailable; download the original or retry shortly',
        );
      }
      const reader = response.body.getReader(),
        chunks: Uint8Array[] = [];
      let size = 0;
      try {
        while (true) {
          const item = await reader.read();
          if (item.done) break;
          size += item.value.length;
          if (size > 8388608)
            throw new ServiceUnavailableException('Preview byte limit');
          chunks.push(item.value);
        }
      } finally {
        await reader.cancel();
      }
      const bytes = Buffer.concat(chunks);
      if (
        bytes.length < 8 ||
        bytes.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a'
      )
        throw new ServiceUnavailableException('Invalid private preview');
      const current = await this.vault.readyVersion(owner, id, version);
      if (current.scan_result !== 'clean')
        throw new ConflictException('Preview source is no longer available');
      return bytes;
    } finally {
      this.previewRequests--;
    }
  }
  async aiStatus(actor: User, id: string) {
    await this.eligible(this.db.manager, actor.id, id);
    try {
      await this.aiGate(actor.id);
      return { available: true, syntheticOnly: true };
    } catch {
      return { available: false, syntheticOnly: true };
    }
  }
  private async aiGate(owner: string) {
    if (
      process.env.LOCAL_OCR_ACCEPTANCE === 'true' ||
      process.env.NODE_ENV === 'production' ||
      process.env.OCR_AI_LIVE_APPROVED !== 'true' ||
      process.env.OCR_AI_SYNTHETIC_ONLY !== 'true' ||
      !process.env.GEMINI_API_KEY ||
      !(process.env.OCR_AI_TEST_OWNER_IDS || '').split(',').includes(owner)
    )
      throw new ServiceUnavailableException(
        'External processing disabled; approved synthetic test identity required',
      );
    if (
      (process.env.OCR_AI_PROVIDER &&
        process.env.OCR_AI_PROVIDER !== 'gemini') ||
      (process.env.OCR_AI_REQUIRE_CONSENT &&
        process.env.OCR_AI_REQUIRE_CONSENT !== 'true')
    )
      throw new ServiceUnavailableException(
        'Consented Gemini configuration required',
      );
    if (process.env.GEMINI_MODEL !== 'gemini-3.5-flash-lite')
      throw new ServiceUnavailableException(
        'Selected model requires approved pricing and capability verification',
      );
  }
  async aiConsent(actor: User, id: string, revoke = false) {
    const { v } = await this.eligible(this.db.manager, actor.id, id);
    if (revoke) {
      await this.db.query(
        'UPDATE ocr_ai_consents SET revoked_at=now() WHERE owner_id=$1 AND document_id=$2 AND revoked_at IS NULL',
        [actor.id, id],
      );
      await this.vault.event(
        this.db.manager,
        actor.id,
        id,
        'ocr.ai.consent.revoked',
        { versionId: v.id },
      );
      return { status: 'REVOKED' };
    }
    await this.aiGate(actor.id);
    const reference = randomUUID();
    await this.db.query(
      `INSERT INTO ocr_ai_consents(reference,owner_id,document_id,version_id,provider,policy_version,expires_at) VALUES($1,$2,$3,$4,'gemini','synthetic-excerpts-v1',now()+interval '1 hour')`,
      [reference, actor.id, id, v.id],
    );
    await this.vault.event(this.db.manager, actor.id, id, 'ocr.ai.consent', {
      versionId: v.id,
      policyVersion: 'synthetic-excerpts-v1',
    });
    return {
      reference,
      versionId: v.id,
      expiresInSeconds: 3600,
      scope: 'synthetic minimized excerpts only',
    };
  }
  async aiSuggestions(actor: User, id: string, resultId: string) {
    const result = await this.result(actor, id, resultId);
    const rows = await this.db.query(
      'SELECT id,owner_id,payload FROM document_extraction_ai_suggestions WHERE result_id=$1 ORDER BY created_at DESC LIMIT 10',
      [result.id],
    );
    return rows.map((row: any) =>
      this.open(row.payload, 'ocr-ai:' + row.id, row.owner_id),
    );
  }
  async aiSuggest(
    actor: User,
    id: string,
    resultId: string,
    reference: string,
    requestId: string,
  ) {
    await this.aiGate(actor.id);
    const result = await this.result(actor, id, resultId);
    if (!result.currentVersion)
      throw new ConflictException('Current extraction required');
    const { v } = await this.eligible(
      this.db.manager,
      actor.id,
      id,
      result.versionId,
    );
    const text = result.data.rawText.slice(0, 12000);
    const allowed = result.data.fields
      .filter(
        (f: any) =>
          f.origin !== 'calculated' &&
          !['accountNumber', 'iban', 'pan', 'aadhaar'].includes(f.key),
      )
      .map((f: any) => f.key)
      .slice(0, 40);
    if (!allowed.length || !text.trim())
      throw new BadRequestException('Supported local excerpt required');
    let image: { mimeType: string; data: string } | undefined;
    let imageEvidence:
      | {
          sha256: string;
          page: number;
          bbox: number[][];
          allowedFields: string[];
        }
      | undefined;
    const imageField = result.data.fields.find(
      (f: any) =>
        allowed.includes(f.key) && f.source?.bbox && f.source.page === 1,
    );
    const source = imageField?.source;
    if (source && ['image/png', 'image/jpeg'].includes(v.mime)) {
      const file = await this.vault.download(
        actor.id,
        id,
        v.id,
        actor.id,
        'ocr.ai.crop',
      );
      const upright = await sharp(file.buffer, { limitInputPixels: 12000000 })
        .rotate()
        .png()
        .toBuffer({ resolveWithObject: true });
      const normalized = sharp(upright.data);
      const meta = upright.info;
      const xs = source.bbox.map((point: number[]) => point[0]),
        ys = source.bbox.map((point: number[]) => point[1]);
      const left = Math.max(0, Math.floor(Math.min(...xs)) - 8),
        top = Math.max(0, Math.floor(Math.min(...ys)) - 8);
      const width = Math.min(
          (meta.width || 0) - left,
          Math.ceil(Math.max(...xs)) - left + 8,
        ),
        height = Math.min(
          (meta.height || 0) - top,
          Math.ceil(Math.max(...ys)) - top + 8,
        );
      if (width > 0 && height > 0 && width * height <= 1000000) {
        const crop = await normalized
          .extract({ left, top, width, height })
          .png()
          .toBuffer();
        if (crop.length <= 256000) {
          image = { mimeType: 'image/png', data: crop.toString('base64') };
          imageEvidence = {
            sha256: createHash('sha256').update(crop).digest('hex'),
            page: 1,
            bbox: [
              [left, top],
              [left + width, top],
              [left + width, top + height],
              [left, top + height],
            ],
            allowedFields: [imageField.key],
          };
        }
      }
    }
    const pricing = {
      version: 'google-standard-20261215-gemini35lite-synthetic-approval',
      model: process.env.GEMINI_MODEL!,
      inputUsdPerMillion: '0.30',
      outputUsdPerMillion: '2.50',
      maximumInputTokens: 65536,
      maximumOutputTokens: 1500,
    };
    // Owner approvals are separate lifetime envelopes; never reset historical usage.
    const phase43 =
      process.env.OCR_AI_APPROVAL_REFERENCE === 'owner-20261215-phase43-040';
    const maximumUsd = phase43 ? '0.40' : '0.25';
    const maximumRequests = phase43 ? 100 : 20;
    const approvalReference = phase43
      ? 'owner-20261215-phase43-040'
      : 'owner-20261215-ocr-synthetic-025';
    const cap = (value: string | undefined) => {
      const configured = value ?? maximumUsd;
      return usdUnits(configured) < usdUnits(maximumUsd)
        ? configured
        : maximumUsd;
    };
    const policy = {
      dailyUsd: cap(process.env.OCR_AI_DAILY_BUDGET_USD),
      monthlyUsd: cap(process.env.OCR_AI_MONTHLY_BUDGET_USD),
      userDailyUsd: cap(process.env.OCR_AI_USER_DAILY_BUDGET_USD),
      userMonthlyUsd: cap(process.env.OCR_AI_USER_MONTHLY_BUDGET_USD),
      dailyRequests: phase43 ? 120 : 20,
      userDailyRequests: maximumRequests,
      documentRequests: 3,
      approvedTotalUsd: maximumUsd,
      approvedTotalRequests: maximumRequests,
      approvalReference,
    };
    const gate = async () => {
      await this.aiGate(actor.id);
      await this.eligible(this.db.manager, actor.id, id, result.versionId);
      const [consent] = await this.db.query(
        'SELECT reference FROM ocr_ai_consents WHERE reference=$1 AND owner_id=$2 AND document_id=$3 AND version_id=$4 AND revoked_at IS NULL AND expires_at>now()',
        [reference, actor.id, id, v.id],
      );
      if (!consent) throw new ConflictException('Current consent required');
    };
    let usage: any;
    const response = await new OcrAiCoordinator(
      new OcrAiBudget(this.db),
      false,
      gate,
    ).execute(
      {
        owner: actor.id,
        documentId: id,
        requestKey: 'ocr-ai:' + id + ':' + requestId,
        provider: 'gemini',
        consentReference: reference,
        necessaryText: text,
        allowedFields: allowed,
        imageEvidence,
      },
      policy,
      pricing,
      async (permit) => {
        usage = await geminiExtract({
          key: process.env.GEMINI_API_KEY!,
          model: permit.model,
          text,
          allowed,
          signal: permit.signal,
          maximumOutputTokens: permit.maximumOutputTokens,
          image,
        });
        await this.db.query(
          'UPDATE ocr_ai_usage SET input_tokens=$2,output_tokens=$3,model_version=$4 WHERE id=$1',
          [
            permit.reservationId,
            usage.inputTokens,
            usage.outputTokens,
            usage.modelVersion,
          ],
        );
        return usage;
      },
    );
    if (response.reused) return { status: response.status, reused: true };
    await this.db.transaction(async (m) => {
      await this.eligible(m, actor.id, id, result.versionId, true);
      const [active] = await m.query(
        'SELECT reference FROM ocr_ai_consents WHERE reference=$1 AND revoked_at IS NULL AND expires_at>now() FOR SHARE',
        [reference],
      );
      if (!active)
        throw new ConflictException(
          'Consent withdrawn; suggestions not published',
        );
      const suggestionId = randomUUID();
      const payload = {
        ...response,
        model: pricing.model,
        modelVersion: usage.modelVersion,
        fields: response.fields,
        visionCropUsed: !!image,
        reviewRequired: true,
        authenticityVerified: false,
      };
      await m.query(
        'INSERT INTO document_extraction_ai_suggestions(id,result_id,owner_id,version_id,reservation_id,payload)VALUES($1,$2,$3,$4,$5,$6)',
        [
          suggestionId,
          resultId,
          actor.id,
          v.id,
          response.reservationId,
          this.seal(payload, 'ocr-ai:' + suggestionId, actor.id),
        ],
      );
      await m.query(
        'UPDATE ocr_ai_usage SET input_tokens=$2,output_tokens=$3,model_version=$4 WHERE id=$1',
        [
          response.reservationId,
          usage.inputTokens,
          usage.outputTokens,
          usage.modelVersion,
        ],
      );
      await this.vault.event(m, actor.id, id, 'ocr.ai.suggested', {
        resultId,
        versionId: v.id,
        reservationId: response.reservationId,
      });
    });
    return { status: 'SUCCEEDED', reviewRequired: true };
  }
}
