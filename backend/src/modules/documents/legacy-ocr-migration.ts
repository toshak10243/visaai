import { createHash } from 'crypto';
import { DataSource } from 'typeorm';
import { PrivateFileSecurity } from './private-file-security';

const hash = (value: unknown) =>
  createHash('sha256').update(JSON.stringify(value)).digest('hex');
const workflowStage = (report: any) =>
  [
    'extracted',
    'accepted',
    'unreadable',
    'verified',
    'legacy_demo_result',
    'failed',
    'extraction_failed',
    'student_confirmed',
  ].includes(report?.stage)
    ? report.stage
    : null;
/** Explicit operator utility, never called on startup. Default is a metadata-only audit. */
export class LegacyOcrMigration {
  constructor(
    private db: DataSource,
    private security: PrivateFileSecurity,
  ) {}
  async audit() {
    const [total] = await this.db.query(
      `SELECT count(*)::int AS total FROM documents WHERE "verificationReport" IS NOT NULL AND COALESCE("verificationReport"->>'intelligenceSchema','')<>'ocr-v2' AND COALESCE("verificationReport"->>'legacyEncrypted','')<>'true'`,
    );
    const [counts] = await this.db.query(
      `SELECT count(*)::int AS candidates FROM documents WHERE "verificationReport" IS NOT NULL AND COALESCE("verificationReport"->>'intelligenceSchema','')<>'ocr-v2' AND COALESCE("verificationReport"->>'legacyEncrypted','')<>'true' AND "deletedAt" IS NULL AND COALESCE("verificationReport"->>'stage','') NOT IN('processing','review_requested','awaiting_confirmation','correction_required') AND NOT EXISTS(SELECT 1 FROM document_extraction_jobs j WHERE j."documentId"=documents.id AND j.status IN('pending','processing'))`,
    );
    return { ...counts, totalUnencryptedReports: total.total };
  }
  async encryptBatch(limit = 25) {
    if (!Number.isInteger(limit) || limit < 1 || limit > 100)
      throw Error('Bounded migration batch required');
    return this.db.transaction(async (m) => {
      const rows = await m.query(
        `SELECT id,"userId","verificationReport" FROM documents WHERE "verificationReport" IS NOT NULL AND COALESCE("verificationReport"->>'intelligenceSchema','')<>'ocr-v2' AND COALESCE("verificationReport"->>'legacyEncrypted','')<>'true' AND "deletedAt" IS NULL AND COALESCE("verificationReport"->>'stage','') NOT IN('processing','review_requested','awaiting_confirmation','correction_required') AND NOT EXISTS(SELECT 1 FROM document_extraction_jobs j WHERE j."documentId"=documents.id AND j.status IN('pending','processing')) ORDER BY id FOR UPDATE SKIP LOCKED LIMIT $1`,
        [limit],
      );
      for (const row of rows) {
        const report = row.verificationReport,
          sourceHash = hash(report),
          context = 'legacy-ocr:' + row.id;
        const serialized = Buffer.from(JSON.stringify(report));
        if (serialized.length > 2500000)
          throw Error(
            'Legacy report exceeds bounded migration limit; manual review required',
          );
        const payload = this.security.encrypt(serialized, context, row.userId);
        const recovered = JSON.parse(
          this.security.decrypt(payload, context, row.userId).toString('utf8'),
        );
        if (hash(recovered) !== sourceHash)
          throw Error('Legacy migration integrity failure');
        const [existing] = await m.query(
          'SELECT state,source_hash FROM document_legacy_ocr_archives WHERE document_id=$1 FOR UPDATE',
          [row.id],
        );
        if (existing?.state === 'ENCRYPTED')
          throw Error(
            'Existing archive conflicts with unencrypted source; operator review required',
          );
        await m.query(
          `INSERT INTO document_legacy_ocr_archives(document_id,owner_id,payload,source_hash,state)VALUES($1,$2,$3,$4,'ENCRYPTED') ON CONFLICT(document_id) DO UPDATE SET payload=EXCLUDED.payload,source_hash=EXCLUDED.source_hash,state='ENCRYPTED',restored_at=NULL`,
          [row.id, row.userId, payload, sourceHash],
        );
        // Preserve workflow metadata only, never copied OCR strings/fields.
        await m.query(
          'UPDATE documents SET "verificationReport"=$2::jsonb WHERE id=$1',
          [
            row.id,
            JSON.stringify({
              legacyEncrypted: true,
              stage: workflowStage(report),
              legacyArchiveHash: sourceHash,
            }),
          ],
        );
      }
      return { encrypted: rows.length };
    });
  }
  async read(owner: string, id: string, marker: any) {
    if (!marker?.legacyEncrypted) return marker;
    const [row] = await this.db.query(
      `SELECT a.* FROM document_legacy_ocr_archives a JOIN documents d ON d.id=a.document_id WHERE a.document_id=$1 AND a.owner_id=$2 AND d."userId"=$2 AND d."deletedAt" IS NULL AND a.state='ENCRYPTED'`,
      [id, owner],
    );
    if (!row) throw Error('Legacy archive unavailable');
    const report = JSON.parse(
      this.security
        .decrypt(row.payload, 'legacy-ocr:' + id, owner)
        .toString('utf8'),
    );
    if (
      hash(report) !== row.source_hash ||
      row.source_hash !== marker.legacyArchiveHash
    )
      throw Error('Legacy archive integrity failure');
    return report;
  }
  async restoreBatch(limit = 25) {
    if (!Number.isInteger(limit) || limit < 1 || limit > 100)
      throw Error('Bounded migration batch required');
    return this.db.transaction(async (m) => {
      const rows = await m.query(
        `SELECT d.id,d."userId",d."verificationReport",a.payload,a.source_hash FROM documents d JOIN document_legacy_ocr_archives a ON a.document_id=d.id AND a.owner_id=d."userId" WHERE a.state='ENCRYPTED' AND d."verificationReport"->>'legacyEncrypted'='true' ORDER BY d.id FOR UPDATE OF d,a SKIP LOCKED LIMIT $1`,
        [limit],
      );
      for (const row of rows) {
        const report = JSON.parse(
          this.security
            .decrypt(row.payload, 'legacy-ocr:' + row.id, row.userId)
            .toString('utf8'),
        );
        if (
          hash(report) !== row.source_hash ||
          row.verificationReport.legacyArchiveHash !== row.source_hash ||
          row.verificationReport.stage !== workflowStage(report)
        )
          throw Error(
            'Rollback source changed; preserve records for operator review',
          );
        await m.query(
          'UPDATE documents SET "verificationReport"=$2::jsonb WHERE id=$1',
          [row.id, JSON.stringify(report)],
        );
        await m.query(
          "UPDATE document_legacy_ocr_archives SET state='RESTORED',restored_at=now() WHERE document_id=$1",
          [row.id],
        );
      }
      return { restored: rows.length };
    });
  }
}
