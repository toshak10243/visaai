import {
  Injectable,
  NotFoundException,
  ConflictException,
  ForbiddenException,
  ServiceUnavailableException,
  BadRequestException,
} from "@nestjs/common";
import { DataSource, EntityManager } from "typeorm";
import { randomUUID } from "crypto";
import { DocumentIntelligenceService } from "./document-intelligence.service";
import { PrivateFileSecurity } from "./private-file-security";
import { assertConsultantAccess } from "../consultants/consultant-access";
import { User } from "../users/entities/user.entity";
import { knowledgeRoute } from "./knowledge.routing";
import { assessSupport } from "./knowledge.support";
import {
  KNOWLEDGE_MODEL,
  knowledgeChunks,
  retrieveChunks,
  semanticSupport,
  validateVectors,
  evidenceContext,
  Chunk,
} from "./knowledge.engine";

@Injectable()
export class KnowledgeService {
  private timer?: ReturnType<typeof setInterval>;
  private busy = false;
  constructor(
    private readonly db: DataSource,
    private readonly intelligence: DocumentIntelligenceService,
    private readonly security: PrivateFileSecurity,
  ) {}
  // Ordinary private indexing stays disabled until security/owner approval.
  // Synthetic-only activation is explicit, non-production, acceptance-mode and
  // reserved verified account scoped; never infer consent from upload/OCR.
  // The local owner may additionally opt named accounts in (non-production only).
  private localOwners() {
    return (process.env.KNOWLEDGE_LOCAL_OWNER_EMAILS || "")
      .split(",")
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean);
  }
  private enabled() {
    return (
      process.env.NODE_ENV !== "production" &&
      process.env.LOCAL_OCR_ACCEPTANCE === "true" &&
      (process.env.KNOWLEDGE_SYNTHETIC_ENABLED === "true" ||
        this.localOwners().length > 0)
    );
  }
  private allowed(email: string) {
    const value = email.toLowerCase();
    return (
      this.localOwners().includes(value) ||
      (process.env.KNOWLEDGE_SYNTHETIC_ENABLED === "true" &&
        value.endsWith("@example.test"))
    );
  }
  async onModuleInit() {
    if (this.enabled())
      this.timer = setInterval(
        () => void this.tick().catch(() => undefined),
        2000,
      );
  }
  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }
  private async actor(m: EntityManager, u: User, owner: string, write = false) {
    if (u.id !== owner) {
      if (write) throw new NotFoundException("Knowledge not found");
      await assertConsultantAccess(m, u, owner, true);
    }
    const [account] = await m.query(
      'SELECT id,email FROM users WHERE id=$1 AND "isActive"=true AND "isEmailVerified"=true AND role=\'student\' FOR SHARE',
      [owner],
    );
    if (!account) throw new NotFoundException("Knowledge not found");
    if (!this.enabled() || !this.allowed(account.email))
      throw new ForbiddenException(
        "Private knowledge indexing is disabled pending approval",
      );
  }
  private async source(
    m: EntityManager,
    u: User,
    id: string,
    consent = false,
    write = false,
  ) {
    const [row] = await m.query(
      `SELECT d."userId" AS owner_id,d.id AS document_id,d."currentVersionId" AS version_id,r.id AS result_id,r.review_revision,r.review_status,r.payload
    FROM documents d JOIN document_file_versions v ON v.id=d."currentVersionId" AND v.document_id=d.id AND v.owner_id=d."userId"
    JOIN document_extraction_results r ON r.id::text=d."verificationReport"->>'intelligenceResultId' AND r.version_id=v.id AND r.owner_id=d."userId" AND r.document_id=d.id
    WHERE d.id=$1 AND d."deletedAt" IS NULL AND v.state='READY' AND v.scan_result='clean' AND v.deleted_at IS NULL AND v.purged_at IS NULL
    AND r.review_status IN ('STUDENT_CONFIRMED','HUMAN_REVIEWED') FOR SHARE OF d,v,r`,
      [id],
    );
    if (!row)
      throw new NotFoundException(
        "Current confirmed clean knowledge source required",
      );
    await this.actor(m, u, row.owner_id, write);
    if (u.id !== row.owner_id && row.review_status !== "HUMAN_REVIEWED")
      throw new NotFoundException("Submitted confirmed knowledge required");
    if (consent) {
      const [c] = await m.query(
        "SELECT generation FROM knowledge_consents WHERE document_id=$1 AND owner_id=$2 AND allowed=true FOR SHARE",
        [id, row.owner_id],
      );
      if (!c) throw new NotFoundException("Knowledge authorization required");
      row.generation = c.generation;
    }
    return row;
  }
  private seal(value: any, id: string, owner: string) {
    return this.security.encrypt(
      Buffer.from(JSON.stringify(value)),
      "knowledge:" + id,
      owner,
    );
  }
  private open(value: Buffer, id: string, owner: string) {
    return JSON.parse(
      this.security.decrypt(value, "knowledge:" + id, owner).toString("utf8"),
    );
  }
  private async audit(m: EntityManager, u: User, id: string, action: string) {
    await m.query(
      'INSERT INTO audit_logs("userId",action,"resourceType","resourceId",details)VALUES($1,$2,\'knowledge\',$3,\'{}\')',
      [u.id, action, id],
    );
  }
  async status(u: User, id: string) {
    // Default-off status is safe and contains no foreign-document metadata.
    const [doc] = await this.db.query(
      'SELECT id FROM documents WHERE id=$1 AND "userId"=$2 AND "deletedAt" IS NULL',
      [id, u.id],
    );
    if (!doc) throw new NotFoundException("Document not found");
    if (!this.enabled())
      return { availability: "DISABLED", privateIndexingApproved: false };
    return this.db.transaction(async (m) => {
      await this.actor(m, u, u.id);
      const [c] = await m.query(
        "SELECT allowed FROM knowledge_consents WHERE document_id=$1 AND owner_id=$2",
        [id, u.id],
      );
      const jobs = await m.query(
        "SELECT state,error_code,attempts FROM knowledge_jobs WHERE document_id=$1 AND owner_id=$2 ORDER BY created_at DESC LIMIT 1",
        [id, u.id],
      );
      return {
        availability: "SYNTHETIC_ONLY",
        privateIndexingApproved: false,
        authorized: c?.allowed || false,
        job: jobs[0] || null,
      };
    });
  }
  async authorize(u: User, id: string) {
    return this.db.transaction(async (m) => {
      const row = await this.source(m, u, id, false, true);
      const generation = randomUUID();
      await m.query(
        "INSERT INTO knowledge_consents(document_id,owner_id,generation,allowed)VALUES($1,$2,$3,true) ON CONFLICT(document_id) DO UPDATE SET allowed=true,generation=EXCLUDED.generation,updated_at=now()",
        [id, u.id, generation],
      );
      await m.query(
        "DELETE FROM knowledge_indexes WHERE document_id=$1 AND owner_id=$2",
        [id, u.id],
      );
      await m.query(
        "UPDATE knowledge_jobs SET state='cancelled',claim=NULL WHERE document_id=$1 AND state IN ('queued','processing')",
        [id],
      );
      await this.audit(m, u, id, "knowledge.authorization.granted");
      return { authorized: true, versionId: row.version_id };
    });
  }
  async revoke(u: User, id: string) {
    return this.db.transaction(async (m) => {
      // Revocation remains available after replacement/deletion/scan failure.
      await this.actor(m, u, u.id, true);
      const [c] = await m.query(
        "UPDATE knowledge_consents SET allowed=false,generation=$3,updated_at=now() WHERE document_id=$1 AND owner_id=$2 RETURNING document_id",
        [id, u.id, randomUUID()],
      );
      if (!c) throw new NotFoundException("Knowledge authorization not found");
      await m.query(
        "DELETE FROM knowledge_indexes WHERE document_id=$1 AND owner_id=$2",
        [id, u.id],
      );
      await m.query(
        "UPDATE knowledge_jobs SET state='cancelled',claim=NULL WHERE document_id=$1 AND owner_id=$2 AND state IN ('queued','processing')",
        [id, u.id],
      );
      await this.audit(m, u, id, "knowledge.authorization.revoked");
      return { authorized: false };
    });
  }
  async enqueue(u: User, id: string) {
    return this.db.transaction(async (m) => {
      const r = await this.source(m, u, id, true, true);
      const original = this.security.decrypt(
        r.payload,
        "ocr:" + r.result_id,
        r.owner_id,
      );
      const data = JSON.parse(original.toString("utf8"));
      const [review] = await m.query(
        "SELECT id,payload FROM document_extraction_reviews WHERE result_id=$1 AND revision=$2",
        [r.result_id, r.review_revision],
      );
      const classification = review
        ? JSON.parse(
            this.security
              .decrypt(review.payload, "ocr-review:" + review.id, r.owner_id)
              .toString("utf8"),
          ).documentClassification
        : null;
      if (
        classification &&
        !["resume", "academic", "employment", "degree"].includes(classification)
      )
        throw new ConflictException(
          "The reviewed sensitive or unsupported category is excluded from semantic indexing",
        );
      if (
        !["resume", "academic", "employment", "degree"].includes(
          data.detectedType,
        ) ||
        data.pageClassifications?.some((p: any) =>
          ["passport", "financial", "immigration"].includes(p.detectedType),
        )
      )
        throw new ConflictException(
          "This sensitive or unsupported category is excluded from semantic indexing",
        );
      const rows = await m.query(
        `INSERT INTO knowledge_jobs(id,document_id,owner_id,version_id,result_id,review_revision,generation,model,state)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8,'queued') ON CONFLICT(document_id,result_id,review_revision,generation,model)
    DO UPDATE SET state=CASE WHEN knowledge_jobs.state='failed' THEN 'queued' ELSE knowledge_jobs.state END,attempts=CASE WHEN knowledge_jobs.state='failed' THEN 0 ELSE knowledge_jobs.attempts END RETURNING id,state`,
        [
          randomUUID(),
          id,
          u.id,
          r.version_id,
          r.result_id,
          r.review_revision,
          r.generation,
          KNOWLEDGE_MODEL,
        ],
      );
      await this.audit(m, u, id, "knowledge.index.requested");
      return rows[0];
    });
  }
  private async embed(texts: string[], query = false) {
    try {
      return await this.embeddingResponse(texts, query);
    } catch {
      // Optional retrieval failures must be controlled/retryable, not leak
      // transport/parser details as an unexpected 500. OCR is independent.
      throw new ServiceUnavailableException(
        "Local knowledge model unavailable; retry later",
      );
    }
  }
  private async embeddingResponse(texts: string[], query: boolean) {
    // Hardcoded loopback endpoint: content never chooses URLs or model downloads.
    const response = await fetch("http://127.0.0.1:8003/embed", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Service-Key": process.env.OCR_SERVICE_KEY || "",
      },
      body: JSON.stringify({ texts, query }),
      signal: AbortSignal.timeout(30000),
    });
    if (!response.ok)
      throw new ServiceUnavailableException(
        "Local knowledge model unavailable",
      );
    const reader = response.body?.getReader();
    if (!reader)
      throw new ServiceUnavailableException("Empty embedding response");
    const parts: Buffer[] = [];
    let size = 0;
    try {
      while (true) {
        const item = await reader.read();
        if (item.done) break;
        size += item.value.length;
        if (size > 150000)
          throw new ServiceUnavailableException("Embedding response limit");
        parts.push(Buffer.from(item.value));
      }
    } finally {
      await reader.cancel().catch(() => undefined);
    }
    const body = JSON.parse(Buffer.concat(parts).toString("utf8"));
    if (body.model !== KNOWLEDGE_MODEL)
      throw new ServiceUnavailableException(
        "Knowledge model version changed; reindex required",
      );
    return validateVectors(body.vectors, texts.length);
  }
  async tick() {
    if (this.busy || !this.enabled()) return;
    this.busy = true;
    let job: any;
    try {
      // Bounded physical cleanup is independent of immediate retrieval denial.
      // Ciphertext backups retain their separately governed retention policy.
      await this.db.query(`DELETE FROM knowledge_indexes k WHERE k.id IN (
    SELECT x.id FROM knowledge_indexes x LEFT JOIN knowledge_consents c ON c.document_id=x.document_id
    LEFT JOIN documents d ON d.id=x.document_id LEFT JOIN document_extraction_results r ON r.id=x.result_id
    LEFT JOIN document_file_versions v ON v.id=x.version_id
    WHERE c.allowed IS DISTINCT FROM true OR c.generation<>x.generation OR d."deletedAt" IS NOT NULL
    OR d."currentVersionId"<>x.version_id OR d."verificationReport"->>'intelligenceResultId'<>x.result_id::text
    OR r.review_revision<>x.review_revision OR r.review_status NOT IN ('STUDENT_CONFIRMED','HUMAN_REVIEWED')
    OR v.state<>'READY' OR v.scan_result<>'clean' OR v.deleted_at IS NOT NULL OR v.purged_at IS NOT NULL LIMIT 10)`);
      // No source text is in job metadata. Expired claims are fenced on publish.
      job = await this.db.transaction(async (m) => {
        const [r] = await m.query(
          "SELECT * FROM knowledge_jobs WHERE attempts<3 AND available_at<=now() AND (state='queued' OR (state='processing' AND lease_until<now())) ORDER BY created_at FOR UPDATE SKIP LOCKED LIMIT 1",
        );
        if (!r) return null;
        const claim = randomUUID();
        await m.query(
          "UPDATE knowledge_jobs SET state='processing',attempts=attempts+1,claim=$2,lease_until=now()+interval '4 minutes' WHERE id=$1",
          [r.id, claim],
        );
        return { ...r, claim };
      });
      if (!job) return;
      const user = { id: job.owner_id, role: "student" } as User;
      await this.db.transaction(async (m) => {
        const r = await this.source(m, user, job.document_id, true);
        if (
          r.result_id !== job.result_id ||
          r.review_revision !== job.review_revision ||
          r.generation !== job.generation
        )
          throw Error("STALE");
      });
      const extraction = await this.intelligence.result(
        user,
        job.document_id,
        job.result_id,
      );
      if (
        !extraction.confirmedData ||
        extraction.revision !== job.review_revision ||
        !extraction.currentVersion
      )
        throw Error("STALE");
      const chunks = knowledgeChunks(
        extraction.confirmedData,
        extraction.review,
      );
      if (!chunks.length) throw Error("NO_SUPPORTED_CONTENT");
      const deadline = Date.now() + 180000;
      for (let i = 0; i < chunks.length; i += 8) {
        if (Date.now() > deadline) throw Error("INDEX_TIME_BOUND");
        const vectors = await this.embed(
          chunks.slice(i, i + 8).map((c) => c.text),
        );
        vectors.forEach((v, j) => (chunks[i + j].vector = v));
      }
      await this.db.transaction(async (m) => {
        const r = await this.source(m, user, job.document_id, true);
        if (
          r.version_id !== job.version_id ||
          r.result_id !== job.result_id ||
          r.review_revision !== job.review_revision ||
          r.generation !== job.generation
        )
          throw Error("STALE");
        const [active] = await m.query(
          "SELECT id FROM knowledge_jobs WHERE id=$1 AND claim=$2 AND state='processing' AND lease_until>now() FOR UPDATE",
          [job.id, job.claim],
        );
        if (!active) throw Error("LEASE_LOST");
        const payload = this.seal(chunks, job.id, job.owner_id);
        if (payload.length > 1500000) throw Error("INDEX_BOUND");
        await m.query("DELETE FROM knowledge_indexes WHERE document_id=$1", [
          job.document_id,
        ]);
        await m.query(
          "INSERT INTO knowledge_indexes(id,owner_id,document_id,version_id,result_id,review_revision,generation,model,payload)VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)",
          [
            job.id,
            job.owner_id,
            job.document_id,
            job.version_id,
            job.result_id,
            job.review_revision,
            job.generation,
            job.model,
            payload,
          ],
        );
        await m.query(
          "UPDATE knowledge_jobs SET state='ready',claim=NULL,lease_until=NULL,error_code=NULL WHERE id=$1 AND claim=$2",
          [job.id, job.claim],
        );
        await this.audit(m, user, job.document_id, "knowledge.index.ready");
      });
    } catch {
      if (job)
        await this.db.query(
          "UPDATE knowledge_jobs SET state=CASE WHEN attempts>=3 THEN 'failed' ELSE 'queued' END,error_code='INDEX_INCOMPLETE',available_at=now()+interval '30 seconds',claim=NULL,lease_until=NULL WHERE id=$1 AND claim=$2",
          [job.id, job.claim],
        );
    } finally {
      this.busy = false;
    }
  }
  async retrieve(
    u: User,
    id: string,
    body: {
      query: string;
      mode: "keyword" | "vector" | "hybrid";
      purpose: "future-sop" | "future-interview";
    },
    sharedVector?: number[],
  ) {
    if (!body.query.trim())
      throw new BadRequestException("A bounded nonempty query is required");
    // Authorization precedes embedding; again under shared locks before results.
    await this.db.transaction((m) => this.source(m, u, id, true));
    const route = knowledgeRoute("student-private", body.query);
    if (route.method === "structured")
      return {
        status: "STRUCTURED_SERVICE_REQUIRED",
        route,
        ...evidenceContext(body.purpose, []),
      };
    const vector =
      body.mode === "keyword"
        ? undefined
        : sharedVector || (await this.embed([body.query], true))[0];
    return this.db.transaction(async (m) => {
      const r = await this.source(m, u, id, true);
      const [index] = await m.query(
        "SELECT * FROM knowledge_indexes WHERE document_id=$1 AND owner_id=$2 AND version_id=$3 AND result_id=$4 AND review_revision=$5 AND generation=$6 AND model=$7 FOR SHARE",
        [
          id,
          r.owner_id,
          r.version_id,
          r.result_id,
          r.review_revision,
          r.generation,
          KNOWLEDGE_MODEL,
        ],
      );
      if (!index)
        return {
          status: "INSUFFICIENT_EVIDENCE",
          ...evidenceContext(body.purpose, []),
          support: {
            outcome: "SOURCE_UNAVAILABLE",
            factualVerification: false,
          },
        };
      const chunks = this.open(
        index.payload,
        index.id,
        index.owner_id,
      ) as Chunk[];
      if (!Array.isArray(chunks) || chunks.length > 160)
        throw new ServiceUnavailableException("Protected index invalid");
      const assessment = assessSupport(
        body.query,
        retrieveChunks(chunks, body.query, body.mode, vector),
        semanticSupport(chunks, vector),
      );
      const bind = (c: (typeof assessment.accepted)[number]) => ({
        ...c,
        documentId: id,
        versionId: r.version_id,
        resultId: r.result_id,
        reviewRevision: r.review_revision,
        reviewStatus: r.review_status,
        domain: "student-private",
        sourceFreshness: "CURRENT_VERSION",
        model: index.model,
        claimKind: /wish|aspir|motivat|career objective|इच्छा|प्रेरणा/i.test(
          c.text + " " + c.section,
        )
          ? "student-aspiration"
          : "confirmed-document-statement",
      });
      const items = assessment.accepted.map(bind);
      const conflictingEvidence = assessment.conflicting.map(bind);
      await this.audit(m, u, id, "knowledge.retrieved");
      return {
        status: items.length ? "EVIDENCE" : "INSUFFICIENT_EVIDENCE",
        ...evidenceContext(body.purpose, items),
        conflictingEvidence,
        support: {
          outcome: assessment.outcome,
          candidateCount: assessment.candidateCount,
          reason: assessment.reason,
          factualVerification: false,
        },
      };
    });
  }
  async context(
    u: User,
    ids: string[],
    body: {
      query: string;
      mode: "keyword" | "vector" | "hybrid";
      purpose: "future-sop" | "future-interview";
    },
  ) {
    if (
      !body.query.trim() ||
      !ids.length ||
      ids.length > 3 ||
      new Set(ids).size !== ids.length
    )
      throw new BadRequestException("Select one to three distinct documents");
    const snapshots = new Map<string, any>();
    await this.db.transaction(async (m) => {
      for (const id of [...ids].sort())
        snapshots.set(id, await this.source(m, u, id, true));
    });
    const route = knowledgeRoute("student-private", body.query);
    if (route.method === "structured")
      return {
        status: "STRUCTURED_SERVICE_REQUIRED",
        route,
        ...evidenceContext(body.purpose, []),
      };
    const shared =
      body.mode === "keyword"
        ? undefined
        : (await this.embed([body.query], true))[0];
    const evidence: any[] = [];
    const outcomes: string[] = [];
    const conflictingEvidence: any[] = [];
    for (const id of ids) {
      const result = await this.retrieve(u, id, body, shared);
      if ("support" in result) outcomes.push(result.support.outcome);
      if ("evidence" in result) evidence.push(...result.evidence);
      if ("conflictingEvidence" in result)
        conflictingEvidence.push(...result.conflictingEvidence);
    }
    return this.db.transaction(async (m) => {
      for (const id of [...ids].sort()) {
        const current = await this.source(m, u, id, true),
          before = snapshots.get(id);
        if (
          current.version_id !== before.version_id ||
          current.result_id !== before.result_id ||
          current.review_revision !== before.review_revision ||
          current.generation !== before.generation
        )
          throw new ConflictException("Knowledge context changed; retry");
      }
      const bounded = evidence
        .sort((a, b) => b.relevance - a.relevance)
        .slice(0, 5);
      return {
        status:
          bounded.length && !outcomes.includes("CONFLICTING_EVIDENCE")
            ? "EVIDENCE"
            : "INSUFFICIENT_EVIDENCE",
        ...evidenceContext(
          body.purpose,
          outcomes.includes("CONFLICTING_EVIDENCE") ? [] : bounded,
        ),
        conflictingEvidence: conflictingEvidence.slice(0, 5),
        support: {
          outcome: outcomes.includes("CONFLICTING_EVIDENCE")
            ? "CONFLICTING_EVIDENCE"
            : bounded.length
              ? "PARTIAL_SUPPORT"
              : "INSUFFICIENT_EVIDENCE",
          factualVerification: false,
        },
      };
    });
  }
  async publicSource(domain: string, id: string) {
    if (domain === "university") {
      const [r] = await this.db.query(
        "SELECT id,revision,facts FROM discovery_programmes WHERE id=$1 AND state='published'",
        [id],
      );
      if (!r) throw new NotFoundException("Published programme not found");
      const verified = Date.parse(r.facts.verifiedOn),
        due = verified + Number(r.facts.staleAfterDays || 30) * 86400000;
      if (
        !Number.isFinite(verified) ||
        verified > Date.now() ||
        Date.now() > due
      )
        return { status: "SOURCE_REVIEW_REQUIRED", domain, sourceId: id };
      return {
        status: "EVIDENCE",
        domain,
        sourceId: id,
        revision: r.revision,
        data: r.facts,
        generationPerformed: false,
        authority:
          "Incomplete published programme facts; requirements coverage remains explicit.",
      };
    }
    if (domain === "immigration") {
      const [r] = await this.db.query(
        "SELECT id,country,revision,definition FROM visa_rule_bundles WHERE id=$1 AND state='published'",
        [id],
      );
      if (!r) throw new NotFoundException("Published country rules not found");
      const d = r.definition,
        now = new Date().toISOString().slice(0, 10);
      if (
        !d.verifiedOn ||
        !d.reviewAfter ||
        d.verifiedOn > now ||
        d.reviewAfter < now ||
        d.effectiveFrom > now ||
        (d.effectiveUntil && d.effectiveUntil < now)
      )
        return { status: "SOURCE_REVIEW_REQUIRED", domain, sourceId: id };
      return {
        status: "EVIDENCE",
        domain,
        sourceId: id,
        country: r.country,
        revision: r.revision,
        data: d,
        generationPerformed: false,
        authority:
          "Selected published requirements only; no eligibility or financial evidence admissibility guarantee.",
      };
    }
    throw new BadRequestException(
      "Separate university or immigration domain required",
    );
  }
  async exact(u: User, id: string, resultId: string, key: string) {
    // Exact identity/financial/academic evidence uses the existing authorized
    // confirmed-data API, with no embedding or indexing requirement.
    if (!/^[A-Za-z][A-Za-z0-9]{0,79}$/.test(key))
      throw new BadRequestException("Invalid exact field");
    const r = await this.intelligence.result(u, id, resultId);
    if (!r.currentVersion || !r.confirmedData)
      throw new ConflictException("Current confirmed source required");
    return this.db.transaction(async (m) => {
      const [current] = await m.query(
        `SELECT d."userId" AS owner_id,r.review_status FROM documents d
    JOIN document_file_versions v ON v.id=d."currentVersionId" AND v.owner_id=d."userId"
    JOIN document_extraction_results r ON r.id=$2 AND r.document_id=d.id AND r.version_id=v.id AND r.owner_id=d."userId"
    WHERE d.id=$1 AND d."deletedAt" IS NULL AND d."verificationReport"->>'intelligenceResultId'=r.id::text
    AND r.review_revision=$3 AND r.review_status IN ('STUDENT_CONFIRMED','HUMAN_REVIEWED')
    AND v.state='READY' AND v.scan_result='clean' AND v.deleted_at IS NULL AND v.purged_at IS NULL FOR SHARE OF d,v,r`,
        [id, resultId, r.revision],
      );
      if (!current)
        throw new ConflictException("Confirmed evidence changed; reload");
      if (current.owner_id !== u.id)
        await assertConsultantAccess(m, u, current.owner_id, true);
      const [owner] = await m.query(
        'SELECT id FROM users WHERE id=$1 AND "isActive"=true FOR SHARE',
        [current.owner_id],
      );
      if (!owner) throw new NotFoundException("Confirmed evidence unavailable");
      const field = r.confirmedData.fields.find((f: any) => f.key === key);
      return {
        status:
          field?.normalized != null ? "EVIDENCE" : "INSUFFICIENT_EVIDENCE",
        method: "structured",
        field: field || null,
        documentId: id,
        versionId: r.versionId,
        resultId: r.id,
        reviewRevision: r.revision,
        generationPerformed: false,
      };
    });
  }
}
