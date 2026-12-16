import {
  Injectable,
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { createHash, randomUUID } from 'crypto';
import { isDeepStrictEqual } from 'util';
import { User } from '../users/entities/user.entity';
import { PrivateFileSecurity } from '../documents/private-file-security';
import { DocumentIntelligenceService } from '../documents/document-intelligence.service';
import { assertConsultantAccess } from '../consultants/consultant-access';
import { assessVisa, EvidenceState } from './visa.engine';
import {
  validateBundle,
  validateDraft,
  RuleBundle,
  VisaDraft,
  VISA_COUNTRIES,
  VISA_VERSION,
} from './visa.model';
@Injectable()
export class VisaService {
  constructor(
    private readonly db: DataSource,
    private readonly security: PrivateFileSecurity,
    private readonly intelligence: DocumentIntelligenceService,
  ) {}
  private seal(data: unknown, key: string, owner: string) {
    return this.security.encrypt(
      Buffer.from(JSON.stringify(data)),
      'visa:' + key,
      owner,
    );
  }
  private open(data: Buffer, key: string, owner: string) {
    return JSON.parse(
      this.security.decrypt(data, 'visa:' + key, owner).toString('utf8'),
    );
  }
  private admin(u: User) {
    if (u.role !== 'admin')
      throw new ForbiddenException('Administrator access required');
  }
  private async audit(
    m: EntityManager,
    u: User,
    action: string,
    id: string,
    details: object = {},
  ) {
    await m.query(
      'INSERT INTO audit_logs("userId",action,"resourceType","resourceId",details)VALUES($1,$2,$3,$4,$5)',
      [u.id, action, 'visa_preparation', id, JSON.stringify(details)],
    );
  }
  private async access(u: User, row: any, write = false) {
    if (!row) throw new NotFoundException('Assessment not found');
    if (row.owner_id !== u.id) {
      if (write) throw new NotFoundException('Assessment not found');
      await assertConsultantAccess(this.db.manager, u, row.owner_id);
    }
  }
  async context(u: User, programmeId?: string) {
    const [profile] = await this.db.query(
      'SELECT "portfolioRevision" FROM student_profiles WHERE "userId"=$1',
      [u.id],
    );
    const portfolio: Record<string, unknown[]> = {};
    for (const name of [
      'personal',
      'education',
      'language',
      'experience',
      'finances',
      'destinations',
      'immigration',
    ]) {
      // Fixed table allowlist, bounded existing profile architecture; no unconfirmed OCR import.
      const table = {
        personal: 'student_profile_personal',
        education: 'student_profile_education',
        language: 'student_profile_language',
        experience: 'student_profile_experience',
        finances: 'student_profile_finances',
        destinations: 'student_profile_destinations',
        immigration: 'student_profile_immigration',
      }[name]!;
      portfolio[name] = await this.db.query(
        `SELECT * FROM ${table} WHERE "userId"=$1 ORDER BY position LIMIT 20`,
        [u.id],
      );
    }
    const documents = await this.db.query(
      `SELECT d.id,d.title,d."documentType",d."currentVersionId",v.state,v.scan_result,r.id AS result_id,r.review_status,r.review_revision FROM documents d JOIN document_file_versions v ON v.id=d."currentVersionId" LEFT JOIN document_extraction_results r ON r.id=(d."verificationReport"->>'intelligenceResultId')::uuid WHERE d."userId"=$1 AND d."deletedAt" IS NULL AND v.state='READY' AND v.scan_result='clean' ORDER BY d."updatedAt" DESC,d.id LIMIT 100`,
      [u.id],
    );
    let programme: any = null;
    if (programmeId) {
      const [p] = await this.db.query(
        `SELECT p.id,p.revision,p.facts,p.state,u.name AS institution,u.country,c.name AS campus,c.city FROM discovery_programmes p JOIN discovery_campuses c ON c.id=p.campus_id JOIN discovery_universities u ON u.id=c.university_id WHERE p.id=$1 AND p.state='published'`,
        [programmeId],
      );
      if (!p) throw new NotFoundException('Published programme not found');
      programme = p;
    }
    return {
      profileRevision: profile?.portfolioRevision || 0,
      portfolio,
      documents,
      programme,
      countries: VISA_COUNTRIES,
      provenance:
        'Saved portfolio values are student-declared unless separately confirmed/reconciled; document confirmation is not issuer authenticity.',
      exchangeRates: {
        available: false,
        reason: 'No approved dated exchange-rate feed is configured.',
      },
    };
  }
  async rules(u: User, management = false) {
    if (management) this.admin(u);
    return this.db.query(
      `SELECT id,country,revision,state,definition,created_at,published_at FROM visa_rule_bundles ${management ? '' : "WHERE state='published'"} ORDER BY country,revision DESC LIMIT 100`,
    );
  }
  async ruleDraft(u: User, definition: RuleBundle) {
    this.admin(u);
    validateBundle(definition);
    return this.db.transaction(async (m) => {
      await m.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))', [
        'visa-rules:' + definition.country,
      ]);
      const [{ n }] = await m.query(
        'SELECT COALESCE(max(revision),0)+1 AS n FROM visa_rule_bundles WHERE country=$1',
        [definition.country],
      );
      const [r] = await m.query(
        'INSERT INTO visa_rule_bundles(country,revision,definition,created_by)VALUES($1,$2,$3,$4)RETURNING id,revision,state',
        [definition.country, n, JSON.stringify(definition), u.id],
      );
      await this.audit(m, u, 'visa.rule.drafted', r.id, {
        revision: r.revision,
      });
      return r;
    });
  }
  async ruleState(
    u: User,
    id: string,
    state: string,
    reviewed: boolean,
    note: string,
  ) {
    this.admin(u);
    if (
      !['published', 'archived'].includes(state) ||
      !note?.trim() ||
      note.length > 1500
    )
      throw new BadRequestException(
        'Reviewed publication/archival note required',
      );
    return this.db.transaction(async (m) => {
      const [r] = await m.query(
        'SELECT * FROM visa_rule_bundles WHERE id=$1 FOR UPDATE',
        [id],
      );
      if (!r) throw new NotFoundException();
      if (state === 'published' && (r.state !== 'draft' || !reviewed))
        throw new ConflictException(
          'Only explicitly reviewed drafts may publish',
        );
      validateBundle(r.definition);
      if (
        state === 'published' &&
        r.definition.reviewAfter < new Date().toISOString().slice(0, 10)
      )
        throw new ConflictException('Stale rules cannot publish');
      await m.query(
        'UPDATE visa_rule_bundles SET state=$2,published_by=$3,published_at=now() WHERE id=$1',
        [id, state, u.id],
      );
      await m.query(
        'INSERT INTO visa_rule_source_reviews(rule_id,actor_id,note)VALUES($1,$2,$3)',
        [id, u.id, note],
      );
      await this.audit(m, u, 'visa.rule.' + state, id, {
        revision: r.revision,
      });
      return { id, state };
    });
  }
  async create(u: User, d: VisaDraft) {
    validateDraft(d);
    if (u.role !== 'student')
      throw new ForbiddenException(
        'Student-owned assessment creation required',
      );
    const id = randomUUID();
    await this.db.transaction(async (m) => {
      await m.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))', [
        'visa-cases:' + u.id,
      ]);
      const [{ n }] = await m.query(
        'SELECT count(*)::int AS n FROM visa_preparation_cases WHERE owner_id=$1',
        [u.id],
      );
      if (n >= 100) throw new ConflictException('Assessment limit reached');
      await m.query(
        'INSERT INTO visa_preparation_cases(id,owner_id,payload)VALUES($1,$2,$3)',
        [id, u.id, this.seal(d, 'case:' + id, u.id)],
      );
      await this.audit(m, u, 'visa.case.created', id);
    });
    return this.case(u, id);
  }
  async list(u: User, studentId?: string) {
    const owner = studentId || u.id;
    if (owner !== u.id) await assertConsultantAccess(this.db.manager, u, owner);
    const rows = await this.db.query(
      'SELECT id,owner_id,revision,payload,updated_at FROM visa_preparation_cases WHERE owner_id=$1 ORDER BY updated_at DESC,id LIMIT 100',
      [owner],
    );
    return rows.map((r: any) => {
      const d = this.open(r.payload, 'case:' + r.id, owner);
      return {
        id: r.id,
        revision: r.revision,
        country: d.country,
        institution: d.institution,
        programme: d.programme,
        step: d.step,
        updatedAt: r.updated_at,
      };
    });
  }
  async case(u: User, id: string) {
    const [r] = await this.db.query(
      'SELECT * FROM visa_preparation_cases WHERE id=$1',
      [id],
    );
    await this.access(u, r);
    return {
      id,
      ownerId: r.owner_id,
      revision: r.revision,
      draft: this.open(r.payload, 'case:' + id, r.owner_id),
      updatedAt: r.updated_at,
    };
  }
  async update(u: User, id: string, revision: number, d: VisaDraft) {
    validateDraft(d);
    return this.db.transaction(async (m) => {
      const [r] = await m.query(
        'SELECT * FROM visa_preparation_cases WHERE id=$1 FOR UPDATE',
        [id],
      );
      await this.access(u, r, true);
      if (r.revision !== revision)
        throw new ConflictException('Assessment changed; reload before saving');
      await m.query(
        'UPDATE visa_preparation_cases SET payload=$2,revision=revision+1,updated_at=now() WHERE id=$1',
        [id, this.seal(d, 'case:' + id, u.id)],
      );
      await this.audit(m, u, 'visa.case.updated', id, {
        revision: revision + 1,
      });
      return { id, revision: revision + 1 };
    });
  }
  private async selectedRule(country: string, today: string) {
    return (
      (
        await this.db.query(
          `SELECT id,revision,definition FROM visa_rule_bundles WHERE country=$1 AND state='published' AND definition->>'effectiveFrom'<=$2 AND (NOT definition ? 'effectiveUntil' OR definition->>'effectiveUntil'>=$2) ORDER BY revision DESC LIMIT 1`,
          [country, today],
        )
      )[0] || null
    );
  }
  private async evidence(owner: string, d: VisaDraft) {
    const result: EvidenceState[] = [];
    for (const ref of d.evidence) {
      const [r] = await this.db.query(
        `SELECT d.id,d."currentVersionId",d."verificationReport",v.state,v.scan_result FROM documents d JOIN document_file_versions v ON v.id=d."currentVersionId" WHERE d.id=$1 AND d."userId"=$2 AND d."deletedAt" IS NULL`,
        [ref.documentId, owner],
      );
      if (
        !r ||
        r.currentVersionId !== ref.versionId ||
        r.state !== 'READY' ||
        r.scan_result !== 'clean'
      )
        throw new ConflictException(
          'A linked document is unavailable, superseded or not security-approved',
        );
      let status: EvidenceState['status'] = 'uploaded',
        fields: unknown[] = [],
        reviewRevision: number | undefined;
      if (ref.resultId) {
        if (r.verificationReport?.intelligenceResultId !== ref.resultId)
          throw new ConflictException('Extraction reference is not current');
        const extraction = await this.intelligence.result(
          { id: owner, role: 'student' } as User,
          ref.documentId,
          ref.resultId,
        );
        reviewRevision = extraction.revision;
        if (extraction.currentVersion && extraction.confirmedData) {
          status =
            extraction.reviewStatus === 'HUMAN_REVIEWED'
              ? 'human_reviewed'
              : 'student_confirmed';
          reviewRevision = extraction.revision;
          const allowedKeys = new Set([
            'currency',
            'closing_balance',
            'available_balance',
            'statement_start',
            'statement_end',
            'loan_amount',
            'sanction_date',
            'tuition_fee',
            'closingBalance',
            'availableBalance',
            'statementStart',
            'statementEnd',
            'loanAmount',
            'sanctionDate',
            'tuitionFee',
          ]);
          fields = (extraction.confirmedData.fields || [])
            .filter((f: any) => allowedKeys.has(f.key))
            .map((f: any) => ({ key: f.key, normalized: f.normalized }));
          const compatible: Record<string, string[]> = {
            passport: ['passport'],
            academic: ['academic', 'degree'],
            english: ['english'],
            financial: ['financial'],
            admission: ['university', 'immigration'],
            sponsorship: ['financial', 'university', 'immigration'],
            loan_sanction: ['financial'],
            scholarship: ['financial', 'university'],
            gic: ['financial'],
          };
          if (
            compatible[ref.kind] &&
            !compatible[ref.kind].includes(
              extraction.confirmedData.selectedType,
            )
          )
            status = 'awaiting_review';
        } else status = 'awaiting_review';
      }
      result.push({ ...ref, status, fields, reviewRevision });
    }
    return result;
  }
  async run(u: User, id: string, revision: number) {
    const current = await this.case(u, id);
    if (current.ownerId !== u.id) throw new NotFoundException();
    if (current.revision !== revision)
      throw new ConflictException('Save/reload the current revision first');
    const d = current.draft as VisaDraft;
    if (!d.country) throw new BadRequestException('Select a destination');
    const today = new Date().toISOString().slice(0, 10),
      rule = await this.selectedRule(d.country, today),
      context = await this.context(u, d.programmeId),
      evidence = await this.evidence(u.id, d);
    if (context.programme && context.programme.country !== d.country)
      throw new BadRequestException(
        'Programme destination differs from assessment',
      );
    const result = assessVisa(d, rule?.definition || null, evidence, today);
    const snapshotId = randomUUID();
    const fingerprint = createHash('sha256')
      .update(
        JSON.stringify({
          draft: { ...d, step: 0 },
          rule: rule?.id,
          profile: context.profileRevision,
          programme: context.programme?.revision,
          evidence: evidence.map((e) => ({
            document: e.documentId,
            version: e.versionId,
            result: e.resultId,
            status: e.status,
            reviewRevision: e.reviewRevision,
            fields: e.fields,
          })),
          today,
          engine: VISA_VERSION,
        }),
      )
      .digest('hex');
    const payload = {
      draft: d,
      result,
      rule: rule
        ? { id: rule.id, revision: rule.revision, definition: rule.definition }
        : null,
      evidence,
      profile: context.portfolio,
      profileRevision: context.profileRevision,
      programme: context.programme,
      engineVersion: VISA_VERSION,
      assessmentDate: today,
    };
    const actual = await this.db.transaction(async (m) => {
      const [locked] = await m.query(
        'SELECT revision FROM visa_preparation_cases WHERE id=$1 AND owner_id=$2 FOR UPDATE',
        [id, u.id],
      );
      if (locked?.revision !== revision)
        throw new ConflictException('Draft changed during assessment');
      for (const e of [...evidence].sort((a, b) =>
        a.documentId.localeCompare(b.documentId),
      )) {
        const [v] = await m.query(
          'SELECT d."currentVersionId",d."verificationReport",v.state,v.scan_result FROM documents d JOIN document_file_versions v ON v.id=d."currentVersionId" WHERE d.id=$1 AND d."userId"=$2 AND d."deletedAt" IS NULL FOR SHARE OF d,v',
          [e.documentId, u.id],
        );
        if (
          !v ||
          v.currentVersionId !== e.versionId ||
          v.state !== 'READY' ||
          v.scan_result !== 'clean' ||
          (e.resultId &&
            v.verificationReport?.intelligenceResultId !== e.resultId)
        )
          throw new ConflictException(
            'Document evidence changed during assessment',
          );
        if (e.resultId) {
          const [r] = await m.query(
            'SELECT review_revision FROM document_extraction_results WHERE id=$1 AND owner_id=$2 FOR SHARE',
            [e.resultId, u.id],
          );
          if (r?.review_revision !== e.reviewRevision)
            throw new ConflictException(
              'Document review changed during assessment',
            );
        }
      }
      const [existing] = await m.query(
        'SELECT id FROM visa_preparation_snapshots WHERE case_id=$1 AND fingerprint=$2',
        [id, fingerprint],
      );
      if (existing) return existing.id;
      await m.query(
        'INSERT INTO visa_preparation_snapshots(id,case_id,owner_id,draft_revision,rule_id,fingerprint,payload)VALUES($1,$2,$3,$4,$5,$6,$7)',
        [
          snapshotId,
          id,
          u.id,
          revision,
          rule?.id || null,
          fingerprint,
          this.seal(payload, 'snapshot:' + snapshotId, u.id),
        ],
      );
      await this.audit(m, u, 'visa.assessment.executed', snapshotId, {
        caseId: id,
        ruleId: rule?.id || null,
      });
      return snapshotId;
    });
    return this.snapshot(u, actual);
  }
  async history(u: User, caseId: string) {
    await this.case(u, caseId);
    return this.db.query(
      'SELECT id,draft_revision,rule_id,created_at FROM visa_preparation_snapshots WHERE case_id=$1 ORDER BY created_at DESC,id LIMIT 30',
      [caseId],
    );
  }
  async snapshot(u: User, id: string) {
    const [r] = await this.db.query(
      'SELECT * FROM visa_preparation_snapshots WHERE id=$1',
      [id],
    );
    await this.access(u, r);
    const payload = this.open(r.payload, 'snapshot:' + id, r.owner_id);
    const [draft] = await this.db.query(
      'SELECT revision,payload FROM visa_preparation_cases WHERE id=$1',
      [r.case_id],
    );
    const [profile] = await this.db.query(
      'SELECT "portfolioRevision" FROM student_profiles WHERE "userId"=$1',
      [r.owner_id],
    );
    const rule = await this.selectedRule(
      payload.draft.country,
      new Date().toISOString().slice(0, 10),
    );
    const reasons: string[] = [];
    if (
      !isDeepStrictEqual(
        {
          ...this.open(draft.payload, 'case:' + r.case_id, r.owner_id),
          step: 0,
        },
        { ...payload.draft, step: 0 },
      )
    )
      reasons.push('Assessment draft changed');
    if ((profile?.portfolioRevision || 0) !== payload.profileRevision)
      reasons.push('Student profile changed');
    if (
      rule?.id !== r.rule_id ||
      rule?.definition.reviewAfter < new Date().toISOString().slice(0, 10)
    )
      reasons.push('Rule version changed, unavailable or stale');
    if (payload.programme) {
      const [p] = await this.db.query(
        'SELECT revision,state FROM discovery_programmes WHERE id=$1',
        [payload.programme.id],
      );
      if (
        !p ||
        p.revision !== payload.programme.revision ||
        p.state !== 'published'
      )
        reasons.push('University information changed');
    }
    for (const e of payload.evidence) {
      const [v] = await this.db.query(
        'SELECT d."currentVersionId",d."deletedAt",v.state,v.scan_result FROM documents d LEFT JOIN document_file_versions v ON v.id=d."currentVersionId" WHERE d.id=$1 AND d."userId"=$2',
        [e.documentId, r.owner_id],
      );
      if (
        !v ||
        v.deletedAt ||
        v.currentVersionId !== e.versionId ||
        v.state !== 'READY' ||
        v.scan_result !== 'clean'
      )
        reasons.push('Document evidence changed or unavailable');
      if (e.resultId) {
        const [reviewState] = await this.db.query(
          'SELECT review_revision FROM document_extraction_results WHERE id=$1 AND owner_id=$2',
          [e.resultId, r.owner_id],
        );
        if (!reviewState || reviewState.review_revision !== e.reviewRevision)
          reasons.push('Document review changed');
      }
    }
    const reviews = await this.db.query(
      'SELECT id,actor_id,payload,created_at FROM visa_preparation_reviews WHERE snapshot_id=$1 ORDER BY created_at,id LIMIT 30',
      [id],
    );
    await this.audit(this.db.manager, u, 'visa.assessment.viewed', id);
    return {
      id,
      caseId: r.case_id,
      ownerId: r.owner_id,
      createdAt: r.created_at,
      ...payload,
      potentiallyOutdated: reasons.length > 0,
      outdatedReasons: [...new Set(reasons)],
      reviews: reviews.map((e: any) => ({
        id: e.id,
        actorId: e.actor_id,
        createdAt: e.created_at,
        ...this.open(e.payload, 'review:' + e.id, r.owner_id),
      })),
    };
  }
  async review(u: User, id: string, note: string) {
    const [r] = await this.db.query(
      'SELECT owner_id FROM visa_preparation_snapshots WHERE id=$1',
      [id],
    );
    if (!r || r.owner_id === u.id) throw new NotFoundException();
    await assertConsultantAccess(this.db.manager, u, r.owner_id);
    if (!note?.trim() || note.length > 3000)
      throw new BadRequestException('Review note required');
    const reviewId = randomUUID();
    await this.db.transaction(async (m) => {
      await assertConsultantAccess(m, u, r.owner_id, true);
      await m.query(
        'INSERT INTO visa_preparation_reviews(id,snapshot_id,owner_id,actor_id,payload)VALUES($1,$2,$3,$4,$5)',
        [
          reviewId,
          id,
          r.owner_id,
          u.id,
          this.seal(
            {
              note,
              scope:
                'Preparation review only; no official rule override or authority acceptance',
            },
            'review:' + reviewId,
            r.owner_id,
          ),
        ],
      );
      await this.audit(m, u, 'visa.assessment.reviewed', id);
    });
    return { id: reviewId };
  }
  async preview(u: User, definition: RuleBundle, draft: VisaDraft) {
    this.admin(u);
    validateBundle(definition);
    validateDraft(draft);
    return assessVisa(draft, definition, []);
  }
  async report(u: User, id: string) {
    const s = await this.snapshot(u, id);
    return {
      id: s.id,
      assessmentDate: s.assessmentDate,
      createdAt: s.createdAt,
      potentiallyOutdated: s.potentiallyOutdated,
      outdatedReasons: s.outdatedReasons,
      rule: s.rule,
      result: s.result,
      draft: {
        country: s.draft.country,
        institution: s.draft.institution,
        programme: s.draft.programme,
        intake: s.draft.intake,
        costs: s.draft.costs,
        funds: s.draft.funds.map((f: any) => ({
          kind: f.kind,
          amount: f.amount,
          currency: f.currency,
          status: f.status,
        })),
        sponsors: s.draft.sponsors.map((s: any) => ({
          relationship: s.relationship,
          country: s.country,
          declaration: s.declaration,
        })),
      },
    };
  }
}
