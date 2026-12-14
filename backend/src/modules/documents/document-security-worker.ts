import {
  Injectable,
  OnModuleInit,
  OnModuleDestroy,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID, createHash } from 'crypto';
import { DocumentVaultService, DOCX_MIME } from './document-vault.service';
import { inspectVaultFile } from './file-inspection';
import { VisaDocument, DocumentStatus } from './entities/document.entity';
@Injectable()
export class DocumentSecurityWorker implements OnModuleInit, OnModuleDestroy {
  private timer?: ReturnType<typeof setInterval>;
  private running = false;
  private ticks = 0;
  private readonly log = new Logger(DocumentSecurityWorker.name);
  constructor(
    readonly vault: DocumentVaultService,
    private readonly config: ConfigService,
  ) {}
  async onModuleInit() {
    this.vault.security.encrypt(
      Buffer.alloc(0),
      'configuration-check',
      'system',
    );
    const count = Number(this.config.get('DOCUMENT_SCAN_RETRIES') || 3),
      concurrency = Number(this.config.get('DOCUMENT_WORKER_CONCURRENCY') || 2),
      grace = Number(
        this.config.get('DOCUMENT_DELETION_GRACE_SECONDS') || 86400,
      );
    if (
      !Number.isInteger(count) ||
      count < 1 ||
      count > 5 ||
      !Number.isInteger(concurrency) ||
      concurrency < 1 ||
      concurrency > 2 ||
      !Number.isInteger(grace) ||
      grace < 0 ||
      grace > 31536000 ||
      (this.config.get('NODE_ENV') === 'production' && grace < 86400)
    )
      throw new Error('Invalid document worker/retention configuration');
    const [schema] = await this.vault.db.query(
      "SELECT to_regclass('document_security_jobs') IS NOT NULL AS ready",
    );
    if (!schema.ready)
      throw new Error('Apply the document vault migration before starting');
    if (this.config.get('DOCUMENT_WORKER_ENABLED') === 'false') return;
    this.timer = setInterval(() => {
      void this.run().catch(() =>
        this.log.error('Security worker unavailable; durable jobs retained'),
      );
    }, 5000);
    this.timer.unref();
  }
  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }
  async claim() {
    return this.vault.db.transaction(async (m) => {
      const candidates = await m.query(
        "SELECT j.id,v.document_id FROM document_security_jobs j JOIN document_file_versions v ON v.id=j.version_id WHERE (j.status='pending' AND j.available_at<=now()) OR (j.status='processing' AND j.lease_until<now()) ORDER BY j.available_at,j.created_at LIMIT 10",
      );
      for (const candidate of candidates) {
        const parent = await m.query(
          'SELECT id FROM documents WHERE id=$1 FOR UPDATE SKIP LOCKED',
          [candidate.document_id],
        );
        if (!parent.length) continue;
        const [job] = await m.query(
          "SELECT * FROM document_security_jobs WHERE id=$1 AND ((status='pending' AND available_at<=now()) OR(status='processing' AND lease_until<now())) FOR UPDATE SKIP LOCKED",
          [candidate.id],
        );
        if (!job) continue;
        if (
          job.attempts >= Number(this.config.get('DOCUMENT_SCAN_RETRIES') || 3)
        ) {
          await m.query(
            "UPDATE document_security_jobs SET status='failed',error_code='LEASE_EXPIRED',lease_until=NULL WHERE id=$1",
            [job.id],
          );
          if (job.kind === 'scan')
            await m.query(
              "UPDATE document_file_versions SET state='SCAN_FAILED',error_code='LEASE_EXPIRED' WHERE id=$1 AND deleted_at IS NULL",
              [job.version_id],
            );
          continue;
        }
        const claim = randomUUID();
        await m.query(
          "UPDATE document_security_jobs SET status='processing',attempts=attempts+1,claim_id=$2,lease_until=now()+interval '90 seconds',updated_at=now() WHERE id=$1",
          [job.id, claim],
        );
        const [version] = await m.query(
          'SELECT * FROM document_file_versions WHERE id=$1',
          [job.version_id],
        );
        if (job.kind === 'scan')
          await m.query(
            "UPDATE document_file_versions SET state='SCANNING' WHERE id=$1 AND deleted_at IS NULL",
            [version.id],
          );
        return { ...job, claim_id: claim, attempts: job.attempts + 1, version };
      }
      return null;
    });
  }

  async processOne() {
    const job = await this.claim();
    if (!job) return false;
    try {
      const v = job.version;
      if (job.kind === 'purge') {
        if (
          !v.purge_after ||
          new Date(v.purge_after) > new Date() ||
          !['DELETED', 'REJECTED'].includes(v.state)
        )
          throw new Error('Cleanup not eligible');
        await this.vault.storage.delete(v.storage_key, v.storage_provider);
        await this.finish(job, async (m) => {
          await m.query(
            'UPDATE document_file_versions SET purged_at=now() WHERE id=$1',
            [v.id],
          );
          await this.vault.event(
            m,
            v.owner_id,
            v.document_id,
            'document.file.purged',
            { versionId: v.id },
          );
        });
        return true;
      }
      if (v.deleted_at) throw new Error('Deleted version');
      const data = this.vault.security.decrypt(
        await this.vault.storage.get(v.storage_key, v.storage_provider),
        v.storage_key,
        v.owner_id,
      );
      const hash = createHash('sha256').update(data).digest('hex');
      if (v.sha256 && hash !== v.sha256)
        throw new BadRequestException('Integrity check failed');
      const scan = await this.vault.security.scan(data);
      const inspected = await inspectVaultFile(data, v.mime);
      await this.vault.storage.promote(v.storage_key, v.storage_provider);
      await this.finish(job, async (m) => {
        const doc = await m.getRepository(VisaDocument).findOne({
          where: { id: v.document_id, userId: v.owner_id },
          lock: { mode: 'pessimistic_write' },
        });
        if (!doc) return;
        if (
          doc.pendingVersionId === v.id &&
          ['processing', 'review_requested'].includes(
            doc.verificationReport?.stage,
          )
        )
          throw new Error('DOCUMENT_PROCESSING_BUSY');
        const [{ deleted_at }] = await m.query(
          'SELECT deleted_at FROM document_file_versions WHERE id=$1 FOR UPDATE',
          [v.id],
        );
        if (deleted_at) return;
        await m.query(
          "UPDATE document_file_versions SET state='READY',scan_result=$2,page_count=$3,sha256=$4,scanned_at=now(),error_code=NULL WHERE id=$1",
          [v.id, scan, v.mime === DOCX_MIME ? null : inspected.pageCount, hash],
        );
        if (doc.pendingVersionId === v.id) {
          if (doc.currentVersionId)
            await m.query(
              'UPDATE document_file_versions SET review_snapshot=$2 WHERE id=$1',
              [doc.currentVersionId, doc.verificationReport],
            );
          doc.currentVersionId = v.id;
          doc.pendingVersionId = null;
          doc.s3Key = v.storage_key;
          doc.originalFileName = v.original_name;
          doc.fileSize = Number(v.bytes);
          doc.mimeType = v.mime;
          doc.status = DocumentStatus.UPLOADED;
          doc.reviewRevision++;
          doc.fileRevision++;
          doc.verifiedAt = null;
          doc.verificationReport = {
            stage: 'uploaded',
            authenticityVerified: false,
            fileHash: hash,
            scanStatus: scan,
            scannedAt: new Date().toISOString(),
            inspectedPageCount:
              v.mime === DOCX_MIME ? null : inspected.pageCount,
            documentVersionId: v.id,
            storageProtection: 'aes-256-gcm-v1',
          };
          await m.getRepository(VisaDocument).save(doc);
        } else if (doc.currentVersionId === v.id) {
          doc.fileRevision++;
          doc.verificationReport = {
            ...doc.verificationReport,
            scanStatus: scan,
            scannedAt: new Date().toISOString(),
            inspectedPageCount:
              v.mime === DOCX_MIME ? null : inspected.pageCount,
          };
          await m.getRepository(VisaDocument).save(doc);
        }
        await this.vault.event(
          m,
          v.owner_id,
          v.document_id,
          'document.security.released',
          { versionId: v.id, scan },
        );
      });
    } catch (error) {
      const rejected = error instanceof BadRequestException,
        terminal =
          rejected ||
          job.attempts >= Number(this.config.get('DOCUMENT_SCAN_RETRIES') || 3),
        code = rejected ? 'SECURITY_REJECTED' : 'SECURITY_SERVICE_UNAVAILABLE';
      await this.vault.db.transaction(async (m) => {
        await m.query('SELECT id FROM documents WHERE id=$1 FOR UPDATE', [
          job.version.document_id,
        ]);
        const [active] = await m.query(
          "SELECT id FROM document_security_jobs WHERE id=$1 AND claim_id=$2 AND status='processing' FOR UPDATE",
          [job.id, job.claim_id],
        );
        if (!active) return;
        await m.query(
          "UPDATE document_security_jobs SET status=$3,error_code=$4,lease_until=NULL,available_at=now()+$5*interval '1 second',updated_at=now() WHERE id=$1 AND claim_id=$2",
          [
            job.id,
            job.claim_id,
            terminal ? 'failed' : 'pending',
            code,
            Math.min(300, 5 * 2 ** job.attempts) +
              Math.floor(Math.random() * 5),
          ],
        );
        if (job.kind === 'scan')
          await m.query(
            'UPDATE document_file_versions SET state=$2,error_code=$3 WHERE id=$1 AND deleted_at IS NULL',
            [
              job.version.id,
              rejected ? 'REJECTED' : terminal ? 'SCAN_FAILED' : 'QUARANTINED',
              code,
            ],
          );
        if (rejected && job.kind === 'scan') {
          const purgeAt = new Date(
            Date.now() +
              Number(
                this.config.get('DOCUMENT_DELETION_GRACE_SECONDS') || 86400,
              ) *
                1000,
          );
          await m.query(
            'UPDATE document_file_versions SET purge_after=$2 WHERE id=$1 AND deleted_at IS NULL',
            [job.version.id, purgeAt],
          );
          await m.query(
            "INSERT INTO document_security_jobs(id,version_id,owner_id,kind,available_at)VALUES($1,$2,$3,'purge',$4)ON CONFLICT DO NOTHING",
            [randomUUID(), job.version.id, job.owner_id, purgeAt],
          );
        }
        await this.vault.event(
          m,
          job.owner_id,
          job.version.document_id,
          'document.security.failure',
          { versionId: job.version_id, errorCode: code, terminal },
        );
      });
    }
    return true;
  }
  private async finish(job: any, apply: (m: any) => Promise<void>) {
    await this.vault.db.transaction(async (m) => {
      await m.query('SELECT id FROM documents WHERE id=$1 FOR UPDATE', [
        job.version.document_id,
      ]);
      const [active] = await m.query(
        "SELECT id FROM document_security_jobs WHERE id=$1 AND claim_id=$2 AND status='processing' FOR UPDATE",
        [job.id, job.claim_id],
      );
      if (!active) return;
      await apply(m);
      await m.query(
        "UPDATE document_security_jobs SET status='done',lease_until=NULL,error_code=NULL,updated_at=now() WHERE id=$1 AND claim_id=$2",
        [job.id, job.claim_id],
      );
    });
  }
  async reconcile() {
    if (this.vault.storage.provider !== 'local') return;
    const keys = await this.vault.storage.inventory();
    for (const key of keys.slice(0, 1000)) {
      const [reference] = await this.vault.db.query(
        'SELECT 1 AS present FROM document_file_versions WHERE storage_key=$1 UNION ALL SELECT 1 AS present FROM documents WHERE "s3Key"=$1 LIMIT 1',
        [key],
      );
      if (!reference) await this.vault.storage.removeOrphan(key);
    }
  }
  async run() {
    if (this.running) return;
    this.running = true;
    try {
      await Promise.all(
        Array.from(
          {
            length: Number(this.config.get('DOCUMENT_WORKER_CONCURRENCY') || 2),
          },
          () => this.processOne(),
        ),
      );
      if (++this.ticks % 120 === 0) await this.reconcile();
    } finally {
      this.running = false;
    }
  }
}
