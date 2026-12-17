import { workflowStatus } from './planning-status';
import {
  BadRequestException,
  HttpException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource, EntityManager } from 'typeorm';
import { createHash, randomUUID } from 'crypto';
import { VisaDocument, DocumentStatus } from './entities/document.entity';
import { PrivateFileSecurity } from './private-file-security';
import { DocumentStorage, safeDocumentKey } from './document-storage';
import { documentTypeInfo, DOCUMENT_TYPE_REGISTRY } from './document-types';
import { reserveUsage } from './usage-policy';
export interface VaultUpload {
  documentType: string;
  title?: string;
  uploadId?: string;
  expectedRevision?: number;
  associationKind?: string;
  associationId?: string;
  autoExtract?: string;
}
export const DOCX_MIME =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
export function sniffUpload(file: Express.Multer.File, limit: number) {
  if (
    !file?.buffer?.length ||
    file.buffer.length > limit ||
    file.size !== file.buffer.length
  )
    throw new BadRequestException(
      'Document exceeds the configured upload size or is empty',
    );
  const name = file.originalname.normalize('NFC');
  if (
    name.length > 255 ||
    Array.from(name).some((char) => {
      const code = char.codePointAt(0)!;
      return (
        char === '/' ||
        char === String.fromCharCode(92) ||
        code < 32 ||
        code === 127 ||
        (code >= 0x202a && code <= 0x202e) ||
        (code >= 0x2066 && code <= 0x2069)
      );
    })
  )
    throw new BadRequestException(
      'Use a plain filename without paths or control characters',
    );
  const b = file.buffer;
  const mime =
    b.subarray(0, 5).toString() === '%PDF-'
      ? 'application/pdf'
      : b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
        ? 'image/png'
        : b[0] === 255 && b[1] === 216 && b[2] === 255
          ? 'image/jpeg'
          : b.subarray(0, 4).equals(Buffer.from([80, 75, 3, 4]))
            ? DOCX_MIME
            : null;
  const ext = (name.split('.').pop() || '').toLowerCase();
  const extensions: Record<string, string[]> = {
    'application/pdf': ['pdf'],
    'image/png': ['png'],
    'image/jpeg': ['jpg', 'jpeg'],
    [DOCX_MIME]: ['docx'],
  };
  if (
    !mime ||
    !extensions[mime].includes(ext) ||
    (file.mimetype &&
      file.mimetype !== 'application/octet-stream' &&
      file.mimetype !== mime &&
      !(mime === 'image/jpeg' && file.mimetype === 'image/jpg'))
  )
    throw new BadRequestException(
      'File type, extension and signature must agree: PDF, JPEG, PNG or DOCX only',
    );
  return { mime, ext: ext === 'jpeg' ? 'jpg' : ext, name };
}
@Injectable()
export class DocumentVaultService {
  constructor(
    readonly db: DataSource,
    readonly storage: DocumentStorage,
    readonly security: PrivateFileSecurity,
    private readonly config: ConfigService,
  ) {}
  async event(
    m: EntityManager,
    owner: string,
    documentId: string,
    action: string,
    details: Record<string, unknown> = {},
    actor = owner,
  ) {
    await m.query(
      `INSERT INTO audit_logs(id,"userId",action,"resourceType","resourceId",details)VALUES($1,$2,$3,$4,$5,$6)`,
      [
        randomUUID(),
        actor,
        action,
        'document',
        documentId,
        JSON.stringify(details),
      ],
    );
  }
  private async student(m: EntityManager, id: string) {
    const [u] = await m.query(
      `SELECT id,role FROM users WHERE id=$1 AND "isActive"=true FOR UPDATE`,
      [id],
    );
    if (!u || u.role !== 'student')
      throw new ForbiddenException('A student account is required');
    return u;
  }
  private async owned(
    m: EntityManager,
    owner: string,
    id: string,
    lock = false,
  ) {
    const doc = await m.getRepository(VisaDocument).findOne({
      where: { id, userId: owner },
      ...(lock ? { lock: { mode: 'pessimistic_write' as const } } : {}),
    });
    if (!doc) {
      await this.event(this.db.manager, owner, id, 'document.access.denied', {
        outcome: 'not_found',
      }).catch(() => undefined);
      throw new NotFoundException('Document not found');
    }
    return doc;
  }
  private safeVersion(v: Record<string, unknown>) {
    const safe = { ...v };
    for (const key of [
      'storage_key',
      'sha256',
      'key_id',
      'upload_id',
      'owner_id',
      'review_snapshot',
    ])
      delete safe[key];
    return safe;
  }
  private async addJob(
    m: EntityManager,
    version: string,
    owner: string,
    kind = 'scan',
    available = new Date(),
  ) {
    await m.query(
      'INSERT INTO document_security_jobs(id,version_id,owner_id,kind,available_at)VALUES($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING',
      [randomUUID(), version, owner, kind, available],
    );
  }
  async adoptLegacy(m: EntityManager, doc: VisaDocument) {
    if (doc.currentVersionId || !doc.s3Key || !safeDocumentKey(doc.s3Key))
      return;
    if (!doc.fileSize || doc.fileSize < 1)
      throw new ServiceUnavailableException(
        'Earlier file size metadata requires storage reconciliation before replacement or cleanup',
      );
    let legacyKeyId: string | null = null;
    try {
      const envelope = await this.storage.get(doc.s3Key, 'local');
      const length = envelope[8];
      if (
        envelope.subarray(0, 8).toString() === 'ABRDOC01' &&
        length > 0 &&
        length <= 32
      ) {
        const value = envelope.subarray(9, 9 + length).toString();
        if (/^[a-zA-Z0-9_-]{1,32}$/.test(value)) legacyKeyId = value;
      }
    } catch {}
    const id = randomUUID(),
      clean = doc.verificationReport?.scanStatus === 'clean',
      devReleased =
        doc.verificationReport?.scanStatus === 'development_unscanned' &&
        this.config.get('NODE_ENV') === 'development' &&
        this.config.get('DOCUMENT_ALLOW_UNSCANNED_DEVELOPMENT') === 'true',
      hash = /^[a-f0-9]{64}$/.test(doc.verificationReport?.fileHash || '')
        ? doc.verificationReport!.fileHash
        : null;
    await m.query(
      `INSERT INTO document_file_versions(id,document_id,owner_id,version_number,upload_id,storage_key,storage_provider,original_name,mime,bytes,sha256,key_id,state,scan_result,error_code)VALUES($1,$2,$3,1,$1,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
      [
        id,
        doc.id,
        doc.userId,
        doc.s3Key,
        'local',
        doc.originalFileName || 'Earlier document',
        doc.mimeType || 'application/octet-stream',
        doc.fileSize,
        hash,
        legacyKeyId,
        clean || devReleased ? 'READY' : 'SCAN_FAILED',
        clean ? 'legacy_clean' : devReleased ? 'development_unscanned' : null,
        clean || devReleased ? null : 'LEGACY_RESCAN_REQUIRED',
      ],
    );
    doc.currentVersionId = id;
    await m.getRepository(VisaDocument).save(doc);
  }
  async upload(
    owner: string,
    file: Express.Multer.File,
    input: VaultUpload,
    replaceId?: string,
  ) {
    const detected = sniffUpload(file, this.storage.maxBytes),
      type = documentTypeInfo(input.documentType);
    if (!type)
      throw new BadRequestException('Choose a supported document type');
    if (
      input.title !== undefined &&
      (typeof input.title !== 'string' ||
        !input.title.trim() ||
        input.title.length > 150)
    )
      throw new BadRequestException('Title must contain 1-150 characters');
    const uploadId = input.uploadId || randomUUID(),
      hash = createHash('sha256').update(file.buffer).digest('hex'),
      versionId = randomUUID(),
      key = randomUUID() + '.' + detected.ext;
    try {
      const result = await this.db.transaction(async (m) => {
        await this.student(m, owner);
        if (replaceId) await this.owned(m, owner, replaceId, true);
        const [retry] = await m.query(
          `SELECT document_id,sha256 FROM document_file_versions WHERE owner_id=$1 AND upload_id=$2`,
          [owner, uploadId],
        );
        if (retry) {
          if (retry.sha256 !== hash)
            throw new ConflictException(
              'Upload identifier was already used for another file',
            );
          const d = await this.owned(m, owner, retry.document_id);
          if (
            d.documentType !== input.documentType ||
            (replaceId && d.id !== replaceId)
          )
            throw new ConflictException(
              'Upload identifier belongs to a different document',
            );
          return { id: d.id, duplicate: true };
        }
        if (input.associationKind || input.associationId) {
          const table = (
            {
              education: 'student_profile_education',
              language: 'student_profile_language',
              experience: 'student_profile_experience',
            } as Record<string, string>
          )[input.associationKind || ''];
          if (!table || !input.associationId)
            throw new BadRequestException('Choose a valid profile association');
          const rows = await m.query(
            `SELECT id FROM ${table} WHERE id=$1 AND "userId"=$2`,
            [input.associationId, owner],
          );
          if (!rows.length)
            throw new NotFoundException('Associated profile record not found');
        }
        if (replaceId) {
          const target = await this.owned(m, owner, replaceId, true);
          if (target.documentType !== input.documentType)
            throw new BadRequestException(
              'Replacement must retain the document type',
            );
        }
        const duplicate = await m.query(
          `SELECT v.document_id FROM document_file_versions v JOIN documents d ON d.id=v.document_id WHERE v.owner_id=$1 AND v.sha256=$2 AND d."documentType"=$3 AND d."deletedAt" IS NULL AND v.state<>'DELETED' LIMIT 1`,
          [owner, hash, input.documentType],
        );
        if (duplicate.length) {
          if (replaceId && duplicate[0].document_id !== replaceId)
            throw new ConflictException(
              'This file is already in another document in your vault',
            );
          return { id: duplicate[0].document_id, duplicate: true };
        }
        let doc: VisaDocument;
        if (replaceId) {
          doc = await this.owned(m, owner, replaceId, true);
          if (input.expectedRevision !== doc.fileRevision)
            throw new ConflictException(
              'Document changed. Reload before replacing it',
            );
          if (doc.pendingVersionId) {
            const [pending] = await m.query(
              'SELECT state FROM document_file_versions WHERE id=$1',
              [doc.pendingVersionId],
            );
            if (pending && !['REJECTED', 'SCAN_FAILED'].includes(pending.state))
              throw new ConflictException(
                'A replacement is already awaiting security checks',
              );
            doc.pendingVersionId = null;
          }
          if (
            ['processing', 'review_requested'].includes(
              doc.verificationReport?.stage,
            )
          )
            throw new ConflictException(
              'Wait for current processing to finish',
            );
          await this.adoptLegacy(m, doc);
        } else {
          await reserveUsage(m, owner, 'documents', 1, 'vault:' + uploadId);
          doc = await m.getRepository(VisaDocument).save(
            m.getRepository(VisaDocument).create({
              userId: owner,
              documentType: input.documentType,
              title: input.title?.trim() || type.label,
              status: DocumentStatus.UPLOADED,
              verificationReport: {
                stage: 'uploaded',
                authenticityVerified: false,
              },
            }),
          );
        }
        const [{ unknown }] = await m.query(
          'SELECT COUNT(*) AS unknown FROM documents WHERE "userId"=$1 AND "currentVersionId" IS NULL AND "s3Key" IS NOT NULL AND "fileSize" IS NULL',
          [owner],
        );
        if (Number(unknown) > 0)
          throw new ServiceUnavailableException(
            'Earlier file metadata requires reconciliation before storage limits can be enforced safely',
          );
        const [usage] = await m.query(
          `SELECT COALESCE((SELECT SUM(bytes) FROM document_file_versions WHERE owner_id=$1 AND purged_at IS NULL),0)+COALESCE((SELECT SUM("fileSize") FROM documents WHERE "userId"=$1 AND "currentVersionId" IS NULL AND "s3Key" IS NOT NULL),0) AS bytes`,
          [owner],
        );
        if (Number(usage.bytes) + file.size > this.storage.quotaBytes)
          throw new BadRequestException(
            'Your vault storage limit is reached. Retained versions also count until cleanup completes',
          );
        const [{ number }] = await m.query(
          `SELECT COALESCE(MAX(version_number),0)+1 AS number FROM document_file_versions WHERE document_id=$1`,
          [doc.id],
        );
        const encrypted = this.security.encrypt(file.buffer, key, owner),
          keyId = encrypted.subarray(9, 9 + encrypted[8]).toString();
        await this.storage.put(key, encrypted);
        await m.query(
          `INSERT INTO document_file_versions(id,document_id,owner_id,version_number,upload_id,storage_key,storage_provider,original_name,mime,bytes,sha256,key_id,association_kind,association_id,processing_status)VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)`,
          [
            versionId,
            doc.id,
            owner,
            number,
            uploadId,
            key,
            this.storage.provider,
            detected.name,
            detected.mime,
            file.size,
            hash,
            keyId,
            input.associationKind || null,
            input.associationId || null,
            input.autoExtract === 'true' ? 'AUTO_REQUESTED' : 'NOT_REQUESTED',
          ],
        );
        doc.pendingVersionId = versionId;
        doc.fileRevision++;
        await m.getRepository(VisaDocument).save(doc);
        await this.addJob(m, versionId, owner);
        await this.event(
          m,
          owner,
          doc.id,
          replaceId
            ? 'document.replacement.quarantined'
            : 'document.upload.quarantined',
          { versionId, bytes: file.size },
        );
        return { id: doc.id, duplicate: false };
      });
      return {
        ...(await this.detail(owner, result.id)),
        duplicate: result.duplicate,
      };
    } catch (e) {
      // Preserve ciphertext on an uncertain database commit. Old unreferenced
      // objects are reconciled after the cleanup grace; never delete a file
      // that a committed version might still reference.
      if (e instanceof HttpException) throw e;
      throw new ServiceUnavailableException(
        'Document could not be stored. Retry when the service is available.',
      );
    }
  }
  private async versionPage(
    m: EntityManager,
    owner: string,
    id: string,
    before?: number,
    limit = 20,
  ) {
    const rows: Array<Record<string, unknown>> = await m.query(
      'SELECT * FROM document_file_versions WHERE document_id=$1 AND owner_id=$2 AND($3::integer IS NULL OR version_number<$3)ORDER BY version_number DESC LIMIT $4',
      [id, owner, before || null, limit + 1],
    );
    const items = rows.slice(0, limit).map((v) => this.safeVersion(v));
    return {
      items,
      nextCursor:
        rows.length > limit
          ? Number(items[items.length - 1].version_number)
          : null,
    };
  }
  async versions(owner: string, id: string, before?: number) {
    return this.db.transaction('REPEATABLE READ', async (m) => {
      await this.owned(m, owner, id);
      return this.versionPage(m, owner, id, before);
    });
  }
  async associations(owner: string) {
    const output: Array<{ kind: string; id: string; label: string }> = [];
    for (const kind of ['education', 'language', 'experience']) {
      const table = (
        {
          education: 'student_profile_education',
          language: 'student_profile_language',
          experience: 'student_profile_experience',
        } as Record<string, string>
      )[kind];
      const label = (
        {
          education: `COALESCE(institution,qualification,'Education record')`,
          language: `COALESCE("testType",'Language record')`,
          experience: `COALESCE(organization,type,'Experience record')`,
        } as Record<string, string>
      )[kind];
      const rows: Array<{ id: string; label: string }> = await this.db.query(
        `SELECT id,${label} AS label FROM ${table} WHERE "userId"=$1 ORDER BY position LIMIT 50`,
        [owner],
      );
      for (const row of rows) output.push({ kind, ...row });
    }
    return output;
  }
  async detail(owner: string, id: string) {
    return this.db.transaction('REPEATABLE READ', async (m) => {
      const doc = await this.owned(m, owner, id),
        page = await this.versionPage(m, owner, id);
      const { s3Key, verificationReport, ...safe } = doc;
      return {
        ...safe,
        category: documentTypeInfo(doc.documentType)?.category || 'Other',
        versions: page.items,
        versionNextCursor: page.nextCursor,
        processing: {
          status: verificationReport?.stage || 'not_requested',
          authenticityVerified: false,
        },
        fileUrl: doc.currentVersionId || s3Key ? `/documents/${id}/file` : null,
      };
    });
  }
  async list(
    owner: string,
    q: {
      page?: number;
      limit?: number;
      search?: string;
      type?: string;
      state?: string;
      sort?: string;
    },
  ) {
    const page = q.page || 1,
      limit = q.limit || 20,
      params: unknown[] = [owner],
      clauses = [
        'd."userId"=$1',
        'd."deletedAt" IS NULL',
        '(d."currentVersionId" IS NOT NULL OR d."pendingVersionId" IS NOT NULL OR d."s3Key" IS NOT NULL)',
      ];
    if (q.search) {
      params.push('%' + q.search.replace(/[\\%_]/g, '\\$&') + '%');
      clauses.push(`d.title ILIKE $${params.length}`);
    }
    if (q.type) {
      params.push(q.type);
      clauses.push(`d."documentType"=$${params.length}`);
    }
    if (q.state) {
      params.push(q.state);
      clauses.push(`COALESCE(p.state,c.state,'LEGACY')=$${params.length}`);
    }
    const where = clauses.join(' AND '),
      base =
        'FROM documents d LEFT JOIN document_file_versions c ON c.id=d."currentVersionId" LEFT JOIN document_file_versions p ON p.id=d."pendingVersionId" WHERE ' +
        where;
    return this.db.transaction('REPEATABLE READ', async (m) => {
      const [{ count }] = await m.query(`SELECT COUNT(*) ` + base, params);
      const direction = q.sort === 'oldest' ? 'ASC' : 'DESC';
      const rows = await m.query(
        `SELECT d.id,d.title,d."documentType",d."updatedAt",d."fileRevision",d."currentVersionId",d."pendingVersionId",COALESCE(p.state,c.state,'LEGACY') AS "storageState",COALESCE(p.scan_result,c.scan_result) AS "scanResult",COALESCE(p.original_name,c.original_name,d."originalFileName") AS "originalFileName",COALESCE(p.bytes,c.bytes,d."fileSize") AS bytes,c.processing_status AS "processingStatus",c.review_status AS "reviewStatus" ` +
          base +
          ` ORDER BY d."updatedAt" ${direction},d.id ${direction} LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, limit, (page - 1) * limit],
      );
      return {
        items: rows.map(
          (r: Record<string, unknown> & { documentType: string }) => ({
            ...r,
            category: documentTypeInfo(r.documentType)?.category || 'Other',
          }),
        ),
        total: Number(count),
        page,
        limit,
      };
    });
  }
  async summary(owner: string) {
    const [row] = await this.db.query(
      `SELECT COUNT(*)::int AS total,COUNT(*) FILTER(WHERE c.state='READY')::int AS ready,COUNT(*) FILTER(WHERE p.state IN('QUARANTINED','SCANNING'))::int AS checking,COUNT(*) FILTER(WHERE COALESCE(p.state,c.state) IN('REJECTED','SCAN_FAILED'))::int AS attention FROM documents d LEFT JOIN document_file_versions c ON c.id=d."currentVersionId" LEFT JOIN document_file_versions p ON p.id=d."pendingVersionId" WHERE d."userId"=$1 AND d."deletedAt" IS NULL AND(d."currentVersionId" IS NOT NULL OR d."pendingVersionId" IS NOT NULL OR d."s3Key" IS NOT NULL)`,
      [owner],
    );
    const [usage] = await this.db.query(
      `SELECT COALESCE((SELECT SUM(bytes) FROM document_file_versions WHERE owner_id=$1 AND purged_at IS NULL),0)+COALESCE((SELECT SUM("fileSize") FROM documents WHERE "userId"=$1 AND "currentVersionId" IS NULL AND "s3Key" IS NOT NULL),0) AS bytes`,
      [owner],
    );
    return {
      ...row,
      storedBytes: Number(usage.bytes),
      quotaBytes: this.storage.quotaBytes,
      maxFileBytes: this.storage.maxBytes,
      maxBatchFiles: 10,
      scannerBypass:
        this.config.get('NODE_ENV') === 'development' &&
        this.config.get('DOCUMENT_ALLOW_UNSCANNED_DEVELOPMENT') === 'true',
    };
  }
  async readyVersion(owner: string, id: string, versionId?: string) {
    const doc = await this.owned(this.db.manager, owner, id);
    const selected = versionId || doc.currentVersionId;
    if (!selected)
      throw new ConflictException('This document is awaiting security release');
    const [v] = await this.db.query(
      `SELECT * FROM document_file_versions WHERE id=$1 AND document_id=$2 AND owner_id=$3 AND state='READY' AND deleted_at IS NULL`,
      [selected, id, owner],
    );
    if (!v)
      throw new ConflictException('This version is not released for access');
    if (
      v.scan_result === 'development_unscanned' &&
      !(
        this.config.get('NODE_ENV') === 'development' &&
        this.config.get('DOCUMENT_ALLOW_UNSCANNED_DEVELOPMENT') === 'true'
      )
    )
      throw new ServiceUnavailableException(
        'This development file requires a real malware scan',
      );
    return v;
  }
  async download(
    owner: string,
    id: string,
    versionId?: string,
    actor = owner,
    action = 'document.download',
  ) {
    const v = await this.readyVersion(owner, id, versionId);
    try {
      const buffer = this.security.decrypt(
        await this.storage.get(v.storage_key, v.storage_provider),
        v.storage_key,
        owner,
      );
      if (
        v.sha256 &&
        createHash('sha256').update(buffer).digest('hex') !== v.sha256
      )
        throw new Error('Integrity');
      await this.db.transaction(async (m) => {
        await this.owned(m, owner, id);
        await this.event(m, owner, id, action, { versionId: v.id }, actor);
      });
      return { buffer, mime: v.mime, name: v.original_name };
    } catch (e) {
      if (e instanceof NotFoundException) throw e;
      throw new ServiceUnavailableException(
        'Private document is unavailable or failed integrity checks',
      );
    }
  }
  async retry(owner: string, id: string, versionId: string) {
    return this.db.transaction(async (m) => {
      await this.student(m, owner);
      await this.owned(m, owner, id, true);
      const [v] = await m.query(
        `SELECT * FROM document_file_versions WHERE id=$1 AND document_id=$2 AND owner_id=$3 FOR UPDATE`,
        [versionId, id, owner],
      );
      if (!v || !['SCAN_FAILED'].includes(v.state) || v.deleted_at)
        throw new ConflictException(
          'Only failed security checks can be retried',
        );
      await m.query(
        `UPDATE document_file_versions SET state='QUARANTINED',error_code=NULL WHERE id=$1`,
        [versionId],
      );
      await this.addJob(m, versionId, owner);
      await this.event(m, owner, id, 'document.scan.retry', { versionId });
      return { status: 'QUARANTINED' };
    });
  }
  async remove(owner: string, id: string, revision: number) {
    return this.db.transaction(async (m) => {
      await this.student(m, owner);
      const doc = await this.owned(m, owner, id, true);
      if (doc.fileRevision !== revision)
        throw new ConflictException('Document changed. Reload before deleting');
      if (
        ['processing', 'review_requested'].includes(
          doc.verificationReport?.stage,
        )
      )
        throw new ConflictException('Wait for current processing to finish');
      await this.adoptLegacy(m, doc);
      const seconds = Number(
        this.config.get('DOCUMENT_DELETION_GRACE_SECONDS') || 86400,
      );
      const purgeAt = new Date(Date.now() + seconds * 1000);
      await m.query(
        `UPDATE document_file_versions SET state='DELETED',deleted_at=now(),purge_after=$2 WHERE document_id=$1 AND purged_at IS NULL`,
        [id, purgeAt],
      );
      await m.query(
        `UPDATE document_security_jobs SET status='failed',error_code='CANCELLED_DELETION',lease_until=NULL WHERE version_id IN(SELECT id FROM document_file_versions WHERE document_id=$1) AND status IN('pending','processing')`,
        [id],
      );
      await m.query(
        `UPDATE document_extraction_jobs SET status='cancelled',stage='CANCELLED',cancel_requested=true,completed_at=now(),"claimToken"=NULL,"lockedAt"=NULL,"errorCode"='DOCUMENT_DELETED' WHERE "documentId"=$1 AND status IN('pending','processing')`,
        [id],
      );
      const versions = await m.query(
        `SELECT id FROM document_file_versions WHERE document_id=$1 AND purged_at IS NULL`,
        [id],
      );
      for (const v of versions)
        await this.addJob(m, v.id, owner, 'purge', purgeAt);
      doc.fileRevision++;
      await m.getRepository(VisaDocument).save(doc);
      await m.getRepository(VisaDocument).softDelete(id);
      await this.event(m, owner, id, 'document.deleted', {
        purgeAfter: purgeAt.toISOString(),
      });
      return { deleted: true, physicalCleanupAfter: purgeAt };
    });
  }
  async checklist(owner: string) {
    const [profile] = await this.db.query(
      `SELECT "targetCountry" FROM student_profiles WHERE "userId"=$1`,
      [owner],
    );
    const preferences: Array<{ document_type: string; disposition: string }> =
      await this.db.query(
        `SELECT document_type,disposition FROM document_checklist_preferences WHERE owner_id=$1`,
        [owner],
      );
    const docs: Array<{
      documentType: string;
      state: string;
      pending: string;
      id: string; scan_result: string; processing_status: string; review_status: string;
    }> = await this.db.query(
      `SELECT d.id,d."documentType",c.state,c.scan_result,c.processing_status,c.review_status,p.state AS pending FROM documents d LEFT JOIN document_file_versions c ON c.id=d."currentVersionId" LEFT JOIN document_file_versions p ON p.id=d."pendingVersionId" WHERE d."userId"=$1 AND d."deletedAt" IS NULL AND(d."currentVersionId" IS NOT NULL OR d."pendingVersionId" IS NOT NULL OR d."s3Key" IS NOT NULL)`,
      [owner],
    );
    const code =
      (
        {
          CA: 'CA', IE: 'IE', AE: 'AE', AU: 'AU', GB: 'GB',
          Canada: 'CA',
          Ireland: 'IE',
          UAE: 'AE',
          Australia: 'AU',
          'United Kingdom': 'GB',
          UK: 'GB',
        } as Record<string, string>
      )[profile?.targetCountry || ''] || null;
    const [preference] = await this.db.query(
      'SELECT "qualificationLevel" FROM student_profile_preferences WHERE "userId"=$1',
      [owner],
    );
    const [finance] = await this.db.query(
      'SELECT "fundingSource" FROM student_profile_finances WHERE "userId"=$1',
      [owner],
    );
    const rules: Array<{
      document_type: string;
      requirement: string;
      official: boolean;
      source_url: string | null;
      effective_date: Date | null;
      rule_version: string;
    }> = await this.db.query(
      'SELECT * FROM document_checklist_rules WHERE enabled=true AND(NOT official OR effective_date<=CURRENT_DATE) AND(country_code IS NULL OR country_code=$1)AND(qualification IS NULL OR qualification=$2)AND(funding_source IS NULL OR funding_source=$3) ORDER BY code',
      [
        code,
        preference?.qualificationLevel || null,
        finance?.fundingSource || null,
      ],
    );
    return {
      label: 'Preliminary platform planning checklist',
      country: profile?.targetCountry || 'Undecided',
      officialRequirements: false,
      source: null,
      items: rules.map((rule) => {
        const type = rule.document_type,
          disposition =
            preferences.find((p) => p.document_type === type)?.disposition ||
            'applicable',
          matches = docs.filter((d) => d.documentType === type);
        return {
          type,
          label: documentTypeInfo(type)?.label || type,
          requirement: rule.requirement,
          official: rule.official,
          source: rule.source_url,
          effectiveDate: rule.effective_date,
          ruleVersion: rule.rule_version,
          disposition,
          workflowStatus: disposition === 'not_applicable' ? 'not_applicable' : matches.length ? workflowStatus(matches.find(d=>d.state==='READY') || matches[0]) : 'missing',
          status:
            disposition === 'not_applicable'
              ? 'not_applicable'
              : disposition === 'unavailable'
                ? 'unavailable'
                : matches.some((d) => d.state === 'READY')
                  ? 'ready'
                  : matches.some((d) =>
                        ['REJECTED', 'SCAN_FAILED'].includes(
                          d.pending || d.state,
                        ),
                      )
                    ? 'needs_attention'
                    : matches.length
                      ? 'uploaded'
                      : 'missing',
        };
      }),
    };
  }

  async checklistPreference(owner: string, type: string, disposition: string) {
    if (!documentTypeInfo(type))
      throw new BadRequestException('Unknown document type');
    await this.db.query(
      `INSERT INTO document_checklist_preferences(owner_id,document_type,disposition)VALUES($1,$2,$3)ON CONFLICT(owner_id,document_type)DO UPDATE SET disposition=EXCLUDED.disposition,updated_at=now()`,
      [owner, type, disposition],
    );
    return this.checklist(owner);
  }
  types() {
    return DOCUMENT_TYPE_REGISTRY;
  }
}
