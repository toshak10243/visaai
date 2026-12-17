import {
  Injectable,
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { isUUID } from 'class-validator';
import { createHash } from 'crypto';
import { parseCatalogueCsv } from './discovery.csv';
import { User } from '../users/entities/user.entity';
import {
  DESTINATIONS,
  DEFAULT_WEIGHTS,
  RECOMMENDATION_ENGINE_VERSION,
  validateFacts,
  validatePreferences,
  safeLink,
  feeAcademicYears,
  subjectTerms,
  ProgrammeFacts,
} from './discovery.model';
import {
  evaluateProgramme,
  StudentEvidence,
  completedWorkMonths,
} from './discovery.engine';

type Row = {
  id: string;
  country: string;
  city: string;
  state: string;
  revision: number;
  facts: ProgrammeFacts;
  [key: string]: any;
};
const selection = `SELECT p.id,p.slug,p.title,p.level,p.subject,p.state,p.revision,p.facts,p.updated_at,u.id AS university_id,u.name AS university,u.country,u.website,u.institution_type,c.city,c.name AS campus,c.region FROM discovery_programmes p JOIN discovery_campuses c ON c.id=p.campus_id JOIN discovery_universities u ON u.id=c.university_id`;
@Injectable()
export class DiscoveryService {
  constructor(private readonly db: DataSource) {}
  private student(user: User) {
    if (user.role !== 'student')
      throw new ForbiddenException('Student access required');
  }
  private admin(user: User) {
    if (user.role !== 'admin')
      throw new ForbiddenException('Administrator access required');
  }
  private async audit(
    m: EntityManager,
    user: User,
    action: string,
    id: string,
    details: Record<string, unknown> = {},
  ) {
    await m.query(
      `INSERT INTO audit_logs("userId",action,"resourceType","resourceId",details)VALUES($1,$2,'programme_discovery',$3,$4)`,
      [user.id, action, id, JSON.stringify(details)],
    );
  }
  async preferences(user: User) {
    this.student(user);
    const [saved] = await this.db.query(
      'SELECT preferences,revision FROM discovery_preferences WHERE user_id=$1',
      [user.id],
    );
    const [profile] = await this.db.query(
      'SELECT "portfolioRevision" FROM student_profiles WHERE "userId"=$1',
      [user.id],
    );
    const [study] = await this.db.query(
      'SELECT * FROM student_profile_preferences WHERE "userId"=$1 ORDER BY position LIMIT 1',
      [user.id],
    );
    const [finances] = await this.db.query(
      'SELECT * FROM student_profile_finances WHERE "userId"=$1 ORDER BY position LIMIT 1',
      [user.id],
    );
    const [destination] = await this.db.query(
      'SELECT * FROM student_profile_destinations WHERE "userId"=$1 ORDER BY position LIMIT 1',
      [user.id],
    );
    const countryCode: Record<string, string> = {
      Canada: 'CA',
      Ireland: 'IE',
      UAE: 'AE',
      Australia: 'AU',
      'United Kingdom': 'GB',
    };
    const preferredCountries = [
      destination?.primaryCountry,
      ...(Array.isArray(destination?.alternativeCountries)
        ? destination.alternativeCountries
        : []),
    ]
      .map((c) => countryCode[c])
      .filter(Boolean);
    const [configuration] = await this.db.query(
      'SELECT weights FROM discovery_configuration WHERE id=1',
    );
    return {
      preferences: saved?.preferences || {
        destinations: [...new Set(preferredCountries)],
        level:
          (
            {
              Bachelor: 'undergraduate',
              Master: 'postgraduate',
              Doctorate: 'doctoral',
            } as Record<string, string>
          )[study?.qualificationLevel] || undefined,
        subject: study?.fieldOfStudy || undefined,
        specialization: study?.specialization || undefined,
        city: destination?.destinationCity || undefined,
        careerGoals: study?.careerObjectives || undefined,
        currency: finances?.currency || 'INR',
        budgetBasis: 'annual',
        tuitionBudget:
          finances?.tuitionBudget == null
            ? undefined
            : Number(finances.tuitionBudget),
        totalBudget:
          finances?.overallBudget == null
            ? undefined
            : Number(finances.overallBudget),
      },
      revision: saved?.revision || 0,
      profileRevision: profile?.portfolioRevision || 0,
      destinations: DESTINATIONS,
      methodology: {
        weights: configuration?.weights || DEFAULT_WEIGHTS,
        minimumKnownWeight: 60,
        missingReceivesZero: true,
        scoreIsAdmissionProbability: false,
      },
      profileSource:
        'Student-entered saved portfolio, including only explicitly reconciled OCR data. Unconfirmed OCR candidates are excluded.',
    };
  }
  async savePreferences(user: User, input: unknown, revision: number) {
    this.student(user);
    const p = validatePreferences(input);
    return this.db.transaction(async (m) => {
      await m.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))', [
        'discovery:' + user.id,
      ]);
      const [old] = await m.query(
        'SELECT revision FROM discovery_preferences WHERE user_id=$1',
        [user.id],
      );
      if ((old?.revision || 0) !== revision)
        throw new ConflictException(
          'Preferences changed. Reload before saving.',
        );
      const [row] = await m.query(
        `INSERT INTO discovery_preferences(user_id,preferences)VALUES($1,$2) ON CONFLICT(user_id)DO UPDATE SET preferences=$2,revision=discovery_preferences.revision+1,updated_at=now() RETURNING revision`,
        [user.id, JSON.stringify(p)],
      );
      return row;
    });
  }
  private async evidence(
    m: EntityManager,
    user: User,
  ): Promise<StudentEvidence> {
    const academics: Row[] = await m.query(
      `SELECT qualification,specialization,programme,score,"gradingSystem","maximumScore",status FROM student_profile_education WHERE "userId"=$1 ORDER BY position LIMIT 50`,
      [user.id],
    );
    const english: Row[] = await m.query(
      `SELECT "testType",overall,reading,writing,listening,speaking,"testDate"::text AS date FROM student_profile_language WHERE "userId"=$1 AND status='Completed' ORDER BY position LIMIT 50`,
      [user.id],
    );
    const [profile] = await m.query(
      'SELECT "portfolioRevision" AS revision FROM student_profiles WHERE "userId"=$1',
      [user.id],
    );
    const experience = await m.query(
      `SELECT type,"startDate"::text AS "startDate","endDate"::text AS "endDate",current FROM student_profile_experience WHERE "userId"=$1 ORDER BY position LIMIT 50`,
      [user.id],
    );
    return {
      academics: academics.map((a) => ({
        qualification: a.qualification,
        subject: a.specialization || a.programme,
        score: a.score == null ? undefined : Number(a.score),
        scale:
          a.gradingSystem === 'Percentage'
            ? 'percentage'
            : a.maximumScore
              ? `${a.gradingSystem}:${Number(a.maximumScore)}`
              : a.gradingSystem,
        completed: a.status === 'Completed',
      })),
      english: english
        .filter((e) => e.overall !== null)
        .map((e) => ({
          test: e.testType,
          overall: Number(e.overall),
          date: e.date,
          sections: Object.fromEntries(
            ['reading', 'writing', 'listening', 'speaking']
              .filter((k) => e[k] !== null)
              .map((k) => [k, Number(e[k])]),
          ),
        })),
      provenance: [
        'Saved student portfolio; self-reported, not issuer verified. Confirmed OCR must be explicitly reconciled into this portfolio.',
        'Experience is non-overlapping completed calendar-month coverage from self-reported full-time dates; current incomplete month excluded. Not independently verified experience.',
      ],
      workMonths: completedWorkMonths(experience),
      revision: profile?.revision || 0,
    };
  }
  async catalogue(user: User, q: Record<string, string>, management = false) {
    if (management) this.admin(user);
    const allowed = [
      'page',
      'country',
      'level',
      'university',
      'subject',
      'search',
      'city',
      'institutionType',
      'englishTest',
      'scholarship',
      'intake',
      'maxDuration',
      'maxTuition',
      'currency',
      'feeBasis',
      'sort',
      ...(management ? ['incomplete'] : []),
    ];
    if (
      Object.entries(q).some(
        ([k, v]) =>
          !allowed.includes(k) || typeof v !== 'string' || v.length > 200,
      )
    )
      throw new BadRequestException('Invalid catalogue filters');
    const page = Number(q.page || 1);
    if (!Number.isInteger(page) || page < 1 || page > 1000)
      throw new BadRequestException('Invalid page');
    const args: unknown[] = [],
      where: string[] = [management ? 'true' : "p.state='published'"];
    const bind = (v: unknown) => {
      args.push(v);
      return '$' + args.length;
    };
    if (q.incomplete) {
      const filters: Record<string, string> = {
        academic: `NOT EXISTS(SELECT 1 FROM jsonb_array_elements(p.facts->'requirements') r WHERE r->>'label' NOT LIKE 'Programme is listed%')`,
        english: `jsonb_array_length(p.facts->'english')=0`,
        tuition: `COALESCE(p.facts->'tuition'->>'international','false')<>'true' AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(COALESCE(p.facts->'tuitionOptions','[]'::jsonb)) o WHERE o->'fee'->>'international'='true')`,
        intake: `jsonb_array_length(p.facts->'intakes')=0`,
        deadline: `NOT EXISTS(SELECT 1 FROM jsonb_array_elements(p.facts->'intakes') i WHERE i ? 'deadline')`,
        rules: `COALESCE(p.facts->>'requirementsComplete','false')<>'true'`,
        stale: `(p.facts->>'verifiedOn')::date + (p.facts->>'staleAfterDays')::int < CURRENT_DATE`,
      };
      if (!filters[q.incomplete])
        throw new BadRequestException('Invalid completeness filter');
      where.push('(' + filters[q.incomplete] + ')');
    }
    if (q.country) {
      if (!Object.hasOwn(DESTINATIONS, q.country))
        throw new BadRequestException('Unsupported destination');
      where.push('u.country=' + bind(q.country));
    }
    if (q.level) where.push('p.level=' + bind(q.level));
    if (q.university && !isUUID(q.university))
      throw new BadRequestException('Invalid university identifier');
    if (q.university) where.push('u.id=' + bind(q.university));
    if ((q.subject || q.search)?.trim()) {
      const terms = subjectTerms((q.search || q.subject).slice(0, 150));
      where.push(
        `(p.search_vector @@ plainto_tsquery('simple',${bind(q.search || q.subject)}) OR ${terms.map((t) => `p.subject ILIKE ${bind('%' + t.replace(/[%_]/g, '') + '%')}`).join(' OR ')})`,
      );
    }
    if (q.city)
      where.push('lower(c.city)=lower(' + bind(q.city.slice(0, 150)) + ')');
    if (q.institutionType)
      where.push('u.institution_type=' + bind(q.institutionType));
    if (q.englishTest)
      where.push(
        `EXISTS(SELECT 1 FROM jsonb_array_elements(p.facts->'english') e WHERE lower(e->>'test')=lower(${bind(q.englishTest)}))`,
      );
    if (q.scholarship === 'true')
      where.push(
        `jsonb_array_length(COALESCE(p.facts->'scholarships','[]'::jsonb))>0`,
      );
    if (q.intake) {
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(q.intake))
        throw new BadRequestException('Invalid intake');
      where.push(
        `EXISTS(SELECT 1 FROM jsonb_array_elements(p.facts->'intakes') i WHERE i->>'month'=${bind(q.intake)})`,
      );
    }
    if (q.maxDuration) {
      const n = Number(q.maxDuration);
      if (!Number.isFinite(n) || n <= 0 || n > 120)
        throw new BadRequestException('Invalid duration');
      where.push(
        `(CASE WHEN jsonb_array_length(COALESCE(p.facts->'durationOptions','[]'::jsonb))>0 THEN (SELECT o->>'months' FROM jsonb_array_elements(p.facts->'durationOptions') o WHERE o->>'intake'=${bind(q.intake || '')} LIMIT 1) ELSE p.facts->>'durationMonths' END)::numeric<=${bind(n)}`,
      );
    }
    if (q.maxTuition) {
      const n = Number(q.maxTuition);
      if (
        !Number.isFinite(n) ||
        n < 0 ||
        n > 1e9 ||
        !/^[A-Z]{3}$/.test(q.currency || '') ||
        !['annual', 'programme', 'credit'].includes(q.feeBasis)
      )
        throw new BadRequestException(
          'Fee filtering requires currency and period',
        );
      where.push(
        `EXISTS(SELECT 1 FROM (SELECT CASE WHEN jsonb_array_length(COALESCE(p.facts->'tuitionOptions','[]'::jsonb))>0 THEN (SELECT o->'fee' FROM jsonb_array_elements(p.facts->'tuitionOptions') o WHERE o->>'intake'=${bind(q.intake || '')} LIMIT 1) ELSE p.facts->'tuition' END AS fee) f WHERE f.fee->>'international'='true' AND f.fee->>'currency'=${bind(q.currency)} AND f.fee->>'basis'=${bind(q.feeBasis)} AND (f.fee->>'amount')::numeric<=${bind(n)} ${q.intake ? `AND f.fee->>'academicYear'=ANY(${bind(feeAcademicYears(q.intake))}::text[])` : ''})`,
      );
    }
    const filter = where.join(' AND ');
    const [count] = await this.db.query(
      `SELECT count(*)::int AS total FROM discovery_programmes p JOIN discovery_campuses c ON c.id=p.campus_id JOIN discovery_universities u ON u.id=c.university_id WHERE ${filter}`,
      args,
    );
    const items = await this.db.query(
      selection +
        ` WHERE ${filter} ORDER BY ${q.sort === 'duration' ? "(p.facts->>'durationMonths')::numeric ASC NULLS LAST," : q.sort === 'tuition' ? "p.facts->'tuition'->>'currency',p.facts->'tuition'->>'basis',(p.facts->'tuition'->>'amount')::numeric ASC NULLS LAST," : q.sort === 'deadline' ? "p.facts->'intakes'->0->>'deadline' ASC NULLS LAST," : ''}p.title,p.id LIMIT 12 OFFSET ${bind((page - 1) * 12)}`,
      args,
    );
    return {
      items,
      total: count.total,
      page,
      pageSize: 12,
      coverage: await this.coverage(),
      scope:
        'Verified initial coverage is limited; this catalogue is not a complete market comparison.',
    };
  }
  async coverage() {
    return this.db.query(
      `SELECT u.country,count(DISTINCT u.id)::int AS universities,count(*)::int AS programmes FROM discovery_programmes p JOIN discovery_campuses c ON c.id=p.campus_id JOIN discovery_universities u ON u.id=c.university_id WHERE p.state='published' GROUP BY u.country ORDER BY u.country`,
    );
  }
  async detail(user: User, id: string) {
    const [row] = await this.db.query(selection + ' WHERE p.id=$1', [id]);
    if (!row || (row.state !== 'published' && user.role !== 'admin'))
      throw new NotFoundException('Programme unavailable');
    return row;
  }
  // Read-only live preparation assessment; never mutates profile or historical runs.
  async currentAssessment(user: User, id: string) {
    this.student(user);
    const row=await this.detail(user,id);
    const [pref]=await this.db.query('SELECT preferences FROM discovery_preferences WHERE user_id=$1',[user.id]);
    const [config]=await this.db.query('SELECT weights FROM discovery_configuration WHERE id=1');
    return {programme:row,assessment:pref?evaluateProgramme(row.facts,row.country,row.city,validatePreferences(pref.preferences),await this.evidence(this.db.manager,user),new Date(),config?.weights||DEFAULT_WEIGHTS):null,
      notice:pref?'Current saved profile and confirmed evidence only. Immigration assessment remains separate.':'Save study preferences to evaluate programme requirements.'};
  }
  async generate(user: User) {
    this.student(user);
    return this.db.transaction('READ COMMITTED', async (m) => {
      await m.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))', [
        'discovery-run:' + user.id,
      ]);
      const [saved] = await m.query(
        'SELECT preferences,revision FROM discovery_preferences WHERE user_id=$1',
        [user.id],
      );
      if (!saved) throw new BadRequestException('Save your preferences first');
      const p = validatePreferences(saved.preferences);
      const s = await this.evidence(m, user);
      const [config] = await m.query(
        'SELECT weights,revision FROM discovery_configuration WHERE id=1',
      );
      const args: unknown[] = [],
        where = ["p.state='published'"];
      if (p.destinations.length) {
        args.push(p.destinations);
        where.push('u.country=ANY($1::text[])');
      }
      if (p.level) {
        args.push(p.level);
        where.push('p.level=$' + args.length);
      }
      if (p.subject) {
        const terms = subjectTerms(p.subject);
        args.push(terms.map((t) => '%' + t.replace(/[%_]/g, '') + '%'));
        where.push(
          '(' +
            `lower(p.subject||' '||p.title) LIKE ANY($${args.length}::text[])` +
            ')',
        );
      }
      const candidates: Row[] = await m.query(
        selection +
          ' WHERE ' +
          where.join(' AND ') +
          ' ORDER BY p.updated_at DESC,p.id LIMIT 201',
        args,
      );
      const truncated = candidates.length > 200;
      const bounded: Row[] = candidates.slice(0, 200);
      const fingerprint = createHash('sha256')
        .update(
          JSON.stringify({
            engineVersion: RECOMMENDATION_ENGINE_VERSION,
            p,
            s,
            config,
            day: new Date().toISOString().slice(0, 10),
            versions: bounded.map((r) => [r.id, r.revision]),
          }),
        )
        .digest('hex');
      const [existing] = await m.query(
        `SELECT id,results,summary,created_at FROM discovery_runs WHERE user_id=$1 AND fingerprint=$2 ORDER BY created_at DESC LIMIT 1`,
        [user.id, fingerprint],
      );
      if (existing) return { ...existing, reused: true };
      const results = bounded.map((r) => ({
        ...r,
        assessment: evaluateProgramme(
          r.facts,
          r.country,
          r.city,
          p,
          s,
          new Date(),
          config?.weights || DEFAULT_WEIGHTS,
        ),
      }));
      results.sort(
        (a, b) =>
          ['strong', 'potential', 'ambitious', 'not_currently_matched'].indexOf(
            a.assessment.category,
          ) -
            [
              'strong',
              'potential',
              'ambitious',
              'not_currently_matched',
            ].indexOf(b.assessment.category) ||
          (b.assessment.score ?? -1) - (a.assessment.score ?? -1) ||
          a.id.localeCompare(b.id),
      );
      const summary = {
        engineVersion: RECOMMENDATION_ENGINE_VERSION,
        candidateCount: results.length,
        candidateLimit: 200,
        truncated,
        categories: Object.fromEntries(
          ['strong', 'potential', 'ambitious', 'not_currently_matched'].map(
            (k) => [
              k,
              results.filter((r) => r.assessment.category === k).length,
            ],
          ),
        ),
        destinations: Object.fromEntries(
          Object.keys(DESTINATIONS).map((k) => [
            k,
            results.filter((r) => r.country === k).length,
          ]),
        ),
        budgetDistribution: Object.fromEntries(
          ['within', 'over', 'unknown'].map((k) => [
            k,
            results.filter((r) => r.assessment.budget.status === k).length,
          ]),
        ),
        missingProfile: [
          ...new Set(
            results.flatMap((r) =>
              r.assessment.checks
                .filter((c) => c.status === 'missing')
                .map((c) => c.reason),
            ),
          ),
        ],
        profileRevision: s.revision,
        preferenceRevision: saved.revision,
        configurationRevision: config?.revision || 1,
        methodology: config?.weights || DEFAULT_WEIGHTS,
        provenance: s.provenance,
        coverageWarning:
          'Counts refer only to the bounded, currently modelled catalogue; not university admission chances.',
      };
      const [run] = await m.query(
        'INSERT INTO discovery_runs(user_id,fingerprint,preferences,results,summary)VALUES($1,$2,$3,$4,$5)RETURNING id,created_at',
        [
          user.id,
          fingerprint,
          JSON.stringify(p),
          JSON.stringify(results),
          JSON.stringify(summary),
        ],
      );
      return { ...run, results, summary, reused: false };
    });
  }
  async history(user: User) {
    this.student(user);
    return this.db.query(
      'SELECT id,summary,created_at FROM discovery_runs WHERE user_id=$1 ORDER BY created_at DESC LIMIT 20',
      [user.id],
    );
  }
  async run(user: User, id: string) {
    this.student(user);
    const [row] = await this.db.query(
      'SELECT id,results,summary,preferences,created_at FROM discovery_runs WHERE id=$1 AND user_id=$2',
      [id, user.id],
    );
    if (!row) throw new NotFoundException('Recommendation not found');
    return {
      ...row,
      historical: true,
      warning:
        'Saved evidence from this run. Regenerate to use current profile and catalogue.',
    };
  }
  async saved(user: User): Promise<Row[]> {
    this.student(user);
    return this.db
      .query(
        selection +
          ` JOIN discovery_shortlists s ON s.programme_id=p.id WHERE s.user_id=$1 ORDER BY s.priority DESC,s.created_at DESC LIMIT 50`,
        [user.id],
      )
      .then(async (rows: Row[]) => {
        const entries: Row[] = await this.db.query(
          'SELECT * FROM discovery_shortlists WHERE user_id=$1',
          [user.id],
        );
        return rows.map((r) => ({
          ...r,
          saved: entries.find((e) => e.programme_id === r.id),
          archived: r.state !== 'published',
          versionChanged:
            entries.find((e) => e.programme_id === r.id)?.saved_revision !==
            r.revision,
        }));
      });
  }
  async save(user: User, id: string, notes?: string, priority?: number) {
    this.student(user);
    if (
      (notes !== undefined &&
        (typeof notes !== 'string' || notes.length > 2000)) ||
      (priority !== undefined &&
        (!Number.isInteger(priority) || priority < 0 || priority > 50))
    )
      throw new BadRequestException('Invalid shortlist note/priority');
    return this.db.transaction(async (m) => {
      await m.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))', [
        'discovery-save:' + user.id,
      ]);
      const [p] = await m.query(
        'SELECT revision,state FROM discovery_programmes WHERE id=$1 FOR SHARE',
        [id],
      );
      const [count] = await m.query(
        'SELECT count(*)::int AS n FROM discovery_shortlists WHERE user_id=$1',
        [user.id],
      );
      const [old] = await m.query(
        'SELECT id,notes,priority FROM discovery_shortlists WHERE user_id=$1 AND programme_id=$2',
        [user.id, id],
      );
      if (!p || (p.state !== 'published' && !old))
        throw new NotFoundException('Programme not available for new saves');
      if (count.n >= 50 && !old)
        throw new BadRequestException('Maximum 50 saved programmes');
      return m.query(
        `INSERT INTO discovery_shortlists(user_id,programme_id,saved_revision,notes,priority)VALUES($1,$2,$3,$4,$5)ON CONFLICT(user_id,programme_id)DO UPDATE SET notes=$4,priority=$5 RETURNING id`,
        [
          user.id,
          id,
          p.revision,
          notes ?? old?.notes ?? '',
          priority ?? old?.priority ?? 0,
        ],
      );
    });
  }
  async remove(user: User, id: string) {
    this.student(user);
    const rows = await this.db.query(
      'WITH removed AS (DELETE FROM discovery_shortlists WHERE user_id=$1 AND programme_id=$2 RETURNING id) SELECT id FROM removed',
      [user.id, id],
    );
    if (!rows.length) throw new NotFoundException('Saved programme not found');
    return { removed: true };
  }
  async compare(user: User, ids: string[]) {
    this.student(user);
    if (ids.length < 2 || ids.length > 4 || new Set(ids).size !== ids.length)
      throw new BadRequestException('Compare two to four saved programmes');
    const rows = await this.saved(user);
    const found = ids.map((id) => {
      const row = rows.find((r) => r.id === id);
      if (!row) throw new NotFoundException('Choose your own saved programmes');
      return row;
    });
    const [pref] = await this.db.query(
      'SELECT preferences FROM discovery_preferences WHERE user_id=$1',
      [user.id],
    );
    const student = await this.evidence(this.db.manager, user);
    return found.map((r) => ({
      ...r,
      assessment:
        r.state === 'published' && pref
          ? evaluateProgramme(
              r.facts,
              r.country,
              r.city,
              pref.preferences,
              student,
            )
          : null,
      comparisonNote:
        'Original currencies and fee periods must be compared like-for-like.',
    }));
  }
  async preview(user: User, input: unknown) {
    this.admin(user);
    if (!Array.isArray(input) || !input.length || input.length > 100)
      throw new BadRequestException('Import 1–100 JSON records');
    const seen = new Set<string>();
    return Promise.all(
      input.map(async (row, index) => {
        try {
          const parsed = this.parseImport(row);
          const identity = [
            parsed.university.slug,
            parsed.campus.name,
            parsed.facts.title.trim().replace(/\s+/g, ' ').toLowerCase(),
            parsed.facts.level,
          ].join('|');
          if (seen.has(parsed.slug) || seen.has(identity))
            throw new BadRequestException('Duplicate batch record');
          seen.add(parsed.slug);
          seen.add(identity);
          const [exists] = await this.db.query(
            'SELECT id,revision FROM discovery_programmes WHERE slug=$1',
            [parsed.slug],
          );
          return {
            index,
            valid: true,
            slug: parsed.slug,
            duplicate: !!exists,
            existingRevision: exists?.revision || null,
          };
        } catch {
          return {
            index,
            valid: false,
            error: 'Invalid record or missing official source evidence',
          };
        }
      }),
    );
  }
  private parseImport(row: unknown) {
    const r = row as {
      slug: string;
      university: {
        slug: string;
        name: string;
        country: string;
        website: string;
        type?: string;
      };
      campus: { name: string; city: string; region?: string };
      facts: ProgrammeFacts;
      revision?: number;
    };
    if (
      !r ||
      Object.keys(r).some(
        (k) =>
          !['slug', 'university', 'campus', 'facts', 'revision'].includes(k),
      ) ||
      typeof r.slug !== 'string' ||
      !/^[a-z0-9-]{2,160}$/.test(r.slug) ||
      !r.university ||
      typeof r.university.slug !== 'string' ||
      !/^[a-z0-9-]{2,120}$/.test(r.university.slug) ||
      typeof r.university.name !== 'string' ||
      !r.university.name.trim() ||
      r.university.name.length > 200 ||
      Object.keys(r.university).some(
        (k) => !['slug', 'name', 'country', 'website', 'type'].includes(k),
      ) ||
      (r.university.type !== undefined &&
        (typeof r.university.type !== 'string' ||
          !r.university.type.trim() ||
          r.university.type.length > 40)) ||
      !Object.hasOwn(DESTINATIONS, r.university.country) ||
      typeof r.campus?.name !== 'string' ||
      !r.campus.name.trim() ||
      r.campus.name.length > 200 ||
      typeof r.campus.city !== 'string' ||
      !r.campus.city.trim() ||
      r.campus.city.length > 150 ||
      Object.keys(r.campus).some(
        (k) => !['name', 'city', 'region'].includes(k),
      ) ||
      (r.campus.region !== undefined &&
        (typeof r.campus.region !== 'string' ||
          r.campus.region.length > 150)) ||
      (r.revision !== undefined &&
        (!Number.isInteger(r.revision) || r.revision < 1))
    )
      throw new BadRequestException('Invalid university/campus');
    safeLink(r.university.website);
    validateFacts(r.facts);
    return r;
  }
  async importCsv(user: User, csv: string, previewOnly: boolean) {
    this.admin(user);
    const records = parseCatalogueCsv(csv);
    return previewOnly
      ? this.preview(user, records)
      : this.import(user, records, 'csv');
  }
  async import(user: User, records: unknown, format: 'json' | 'csv' = 'json') {
    this.admin(user);
    if (!Array.isArray(records) || records.length < 1 || records.length > 100)
      throw new BadRequestException('Import 1–100 records');
    const parsed = records
      .map((r) => this.parseImport(r))
      .sort((a, b) =>
        (a.university.slug + ':' + a.slug).localeCompare(
          b.university.slug + ':' + b.slug,
        ),
      );
    if (new Set(parsed.map((r) => r.slug)).size !== parsed.length)
      throw new BadRequestException('Duplicate slugs in import');
    const identities = parsed.map((r) =>
      [
        r.university.slug,
        r.campus.name.trim().toLowerCase(),
        r.facts.title.trim().replace(/\s+/g, ' ').toLowerCase(),
        r.facts.level,
      ].join('|'),
    );
    if (new Set(identities).size !== identities.length)
      throw new BadRequestException('Duplicate programme identities in import');
    const shared = new Map<string, string>();
    for (const r of parsed) {
      for (const [key, value] of [
        ['university:' + r.university.slug, JSON.stringify(r.university)],
        [
          'campus:' + r.university.slug + ':' + r.campus.name,
          JSON.stringify(r.campus),
        ],
      ]) {
        if (shared.has(key) && shared.get(key) !== value)
          throw new BadRequestException(
            'Conflicting shared institution/campus metadata in batch',
          );
        shared.set(key, value);
      }
    }
    return this.db.transaction(async (m) => {
      const ids: string[] = [];
      for (const r of parsed) {
        await m.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))', [
          'catalogue-university:' + r.university.slug,
        ]);
        await m.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))', [
          'catalogue:' + r.slug,
        ]);
        const [old] = await m.query(
          'SELECT id,revision FROM discovery_programmes WHERE slug=$1 FOR UPDATE',
          [r.slug],
        );
        const [sameProgramme] = await m.query(
          `SELECT p.id FROM discovery_programmes p JOIN discovery_campuses c ON c.id=p.campus_id JOIN discovery_universities u ON u.id=c.university_id WHERE u.slug=$1 AND c.name=$2 AND lower(regexp_replace(trim(p.title),'\\s+',' ','g'))=lower(regexp_replace(trim($3::text),'\\s+',' ','g')) AND p.level=$4 AND p.slug<>$5 LIMIT 1`,
          [
            r.university.slug,
            r.campus.name,
            r.facts.title,
            r.facts.level,
            r.slug,
          ],
        );
        if (sameProgramme)
          throw new ConflictException(
            'Programme already exists under another slug; edit its current revision',
          );
        if (old && r.revision !== old.revision)
          throw new ConflictException(
            'Existing record needs its current revision to update',
          );
        await m.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))', [
          'catalogue-university:' + r.university.slug,
        ]);
        const [priorUniversity] = await m.query(
          'SELECT * FROM discovery_universities WHERE slug=$1 FOR UPDATE',
          [r.university.slug],
        );
        const universityChanged =
          priorUniversity &&
          (priorUniversity.name !== r.university.name ||
            priorUniversity.country.trim() !== r.university.country ||
            priorUniversity.website !== r.university.website ||
            priorUniversity.institution_type !== (r.university.type || null));
        const [priorCampus] = priorUniversity
          ? await m.query(
              'SELECT * FROM discovery_campuses WHERE university_id=$1 AND name=$2 FOR UPDATE',
              [priorUniversity.id, r.campus.name],
            )
          : [];
        const campusChanged =
          priorCampus &&
          (priorCampus.city !== r.campus.city ||
            priorCampus.region !== (r.campus.region || null));
        if (universityChanged || campusChanged) {
          const impacted: Row[] = await m.query(
            `UPDATE discovery_programmes p SET state='draft',revision=revision+1,updated_at=now() FROM discovery_campuses c WHERE c.id=p.campus_id AND c.university_id=$1 AND ($2::boolean OR c.id=$3::uuid) AND p.slug<>$4 RETURNING p.id,p.revision,p.facts`,
            [
              priorUniversity.id,
              !!universityChanged,
              priorCampus?.id || null,
              r.slug,
            ],
          );
          for (const item of impacted) {
            await m.query(
              "INSERT INTO discovery_revisions(programme_id,revision,facts,state,actor_id)VALUES($1,$2,$3,'draft',$4)",
              [item.id, item.revision, JSON.stringify(item.facts), user.id],
            );
            await this.audit(
              m,
              user,
              'catalogue.shared_metadata_changed',
              item.id,
              { revision: item.revision },
            );
          }
        }
        const [u] = await m.query(
          `INSERT INTO discovery_universities(slug,name,country,website,institution_type)VALUES($1,$2,$3,$4,$5)ON CONFLICT(slug)DO UPDATE SET name=$2,country=$3,website=$4,institution_type=$5,updated_at=now() RETURNING id`,
          [
            r.university.slug,
            r.university.name,
            r.university.country,
            r.university.website,
            r.university.type || null,
          ],
        );
        const [c] = await m.query(
          `INSERT INTO discovery_campuses(university_id,name,city,region)VALUES($1,$2,$3,$4)ON CONFLICT(university_id,name)DO UPDATE SET city=$3,region=$4 RETURNING id`,
          [u.id, r.campus.name, r.campus.city, r.campus.region || null],
        );
        const [p] = await m.query(
          `INSERT INTO discovery_programmes(slug,campus_id,title,level,subject,facts)VALUES($1,$2,$3,$4,$5,$6)ON CONFLICT(slug)DO UPDATE SET campus_id=$2,title=$3,level=$4,subject=$5,facts=$6,state='draft',revision=discovery_programmes.revision+1,updated_at=now()RETURNING id,revision`,
          [
            r.slug,
            c.id,
            r.facts.title,
            r.facts.level,
            r.facts.subject,
            JSON.stringify(r.facts),
          ],
        );
        await m.query(
          "INSERT INTO discovery_revisions(programme_id,revision,facts,state,actor_id)VALUES($1,$2,$3,'draft',$4)",
          [p.id, p.revision, JSON.stringify(r.facts), user.id],
        );
        await this.audit(m, user, 'catalogue.draft', p.id, {
          revision: p.revision,
        });
        ids.push(p.id);
      }
      const [batch] = await m.query(
        'INSERT INTO discovery_imports(actor_id,format,record_count,digest,programme_ids)VALUES($1,$2,$3,$4,$5) RETURNING id',
        [
          user.id,
          format,
          parsed.length,
          createHash('sha256').update(JSON.stringify(parsed)).digest('hex'),
          JSON.stringify(ids),
        ],
      );
      return {
        batchId: batch.id,
        ids,
        state: 'draft',
        message: 'Review official sources and publish each verified record.',
      };
    });
  }
  async state(
    user: User,
    id: string,
    revision: number,
    state: 'published' | 'archived',
    verified: boolean,
  ) {
    this.admin(user);
    if (state === 'published' && !verified)
      throw new BadRequestException(
        'Official sources must be reviewed before publication',
      );
    return this.db.transaction(async (m) => {
      const [p] = await m.query(
        'SELECT * FROM discovery_programmes WHERE id=$1 FOR UPDATE',
        [id],
      );
      if (!p) throw new NotFoundException();
      if (p.revision !== revision)
        throw new ConflictException('Catalogue revision changed');
      if (state === 'published') validateFacts(p.facts);
      const next = p.revision + 1;
      await m.query(
        'UPDATE discovery_programmes SET state=$2,revision=$3,updated_at=now() WHERE id=$1',
        [id, state, next],
      );
      await m.query(
        'INSERT INTO discovery_revisions(programme_id,revision,facts,state,actor_id)VALUES($1,$2,$3,$4,$5)',
        [id, next, JSON.stringify(p.facts), state, user.id],
      );
      await this.audit(m, user, 'catalogue.' + state, id, { revision: next });
      return { id, revision: next, state };
    });
  }
  async revisions(user: User, id: string) {
    this.admin(user);
    return this.db.query(
      'SELECT revision,facts,state,created_at FROM discovery_revisions WHERE programme_id=$1 ORDER BY revision DESC LIMIT 50',
      [id],
    );
  }
  async configuration(user: User, weights: Record<string, number>) {
    this.admin(user);
    if (
      !weights ||
      Object.keys(weights).sort().join() !==
        Object.keys(DEFAULT_WEIGHTS).sort().join() ||
      Object.values(weights).some(
        (v) => !Number.isInteger(v) || v < 0 || v > 100,
      ) ||
      Object.values(weights).reduce((a, b) => a + b, 0) !== 100
    )
      throw new BadRequestException(
        'Weights must be integer percentages summing to 100',
      );
    return this.db.transaction(async (m) => {
      const [row] = await m.query(
        'UPDATE discovery_configuration SET weights=$1,revision=revision+1,updated_at=now() WHERE id=1 RETURNING revision,weights',
        [JSON.stringify(weights)],
      );
      await this.audit(m, user, 'catalogue.weights', '1', {
        revision: row.revision,
      });
      return row;
    });
  }
  async getConfiguration(user: User) {
    this.admin(user);
    const [row] = await this.db.query(
      'SELECT revision,weights FROM discovery_configuration WHERE id=1',
    );
    return row;
  }
  async metrics(user: User) {
    this.admin(user);
    // One consistent MVCC snapshot, bounded response; no student records or token data.
    return this.db.transaction('REPEATABLE READ', async (m) => {
      const rows =
        await m.query(`SELECT u.country,p.state,count(DISTINCT u.id)::int AS institutions,count(*)::int AS programmes,
        count(*) FILTER(WHERE NOT (p.facts->>'requirementsComplete')::boolean)::int AS incomplete_requirements,
        count(*) FILTER(WHERE COALESCE(p.facts->'tuition'->>'international','false')<>'true' AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(COALESCE(p.facts->'tuitionOptions','[]'::jsonb)) o WHERE o->'fee'->>'international'='true'))::int AS missing_international_tuition,
        count(*) FILTER(WHERE NOT EXISTS(SELECT 1 FROM jsonb_array_elements(p.facts->'requirements') r WHERE r->>'label' NOT LIKE 'Programme is listed by the institution.%'))::int AS missing_academic_information,
        count(*) FILTER(WHERE NOT EXISTS(SELECT 1 FROM jsonb_array_elements(p.facts->'intakes') i WHERE i->>'deadline' IS NOT NULL))::int AS missing_deadlines,
        count(*) FILTER(WHERE ((p.facts->>'verifiedOn')::date::timestamp AT TIME ZONE 'UTC') + (p.facts->>'staleAfterDays')::int * interval '1 day' < now())::int AS stale,
        count(*) FILTER(WHERE jsonb_array_length(p.facts->'english')=0)::int AS missing_english,
        count(*) FILTER(WHERE jsonb_array_length(p.facts->'intakes')=0)::int AS missing_intakes
        FROM discovery_programmes p JOIN discovery_campuses c ON c.id=p.campus_id JOIN discovery_universities u ON u.id=c.university_id GROUP BY u.country,p.state ORDER BY u.country,p.state`);
      const categories = await m.query(
        'SELECT subject,level,state,count(*)::int AS programmes FROM discovery_programmes GROUP BY subject,level,state ORDER BY subject,level,state',
      );
      const imports = await m.query(
        'SELECT id,format,record_count,digest,created_at FROM discovery_imports ORDER BY created_at DESC,id LIMIT 30',
      );
      const [verification] =
        await m.query(`SELECT count(*)::int AS programmes,count(*) FILTER(WHERE (facts->>'requirementsComplete')::boolean)::int AS complete_requirements,
        count(*) FILTER(WHERE jsonb_array_length(facts->'sources')>0)::int AS with_sources,
        min(facts->>'verifiedOn') AS oldest_verification,max(facts->>'verifiedOn') AS newest_verification FROM discovery_programmes`);
      return {
        destinations: rows,
        categories,
        imports,
        verification,
        note: 'Programme-source coverage does not establish complete admission rules. Missing values remain unknown. Import history contains successful atomic batches; rejected requests make no catalogue changes.',
      };
    });
  }
  async editTemplate(user: User, id: string) {
    this.admin(user);
    const [r] = await this.db.query(
      `SELECT p.slug,p.revision,p.facts,u.slug AS university_slug,u.name,u.country,u.website,u.institution_type,c.name AS campus,c.city,c.region FROM discovery_programmes p JOIN discovery_campuses c ON c.id=p.campus_id JOIN discovery_universities u ON u.id=c.university_id WHERE p.id=$1`,
      [id],
    );
    if (!r) throw new NotFoundException();
    return {
      slug: r.slug,
      revision: r.revision,
      university: {
        slug: r.university_slug,
        name: r.name,
        country: r.country.trim(),
        website: r.website,
        ...(r.institution_type ? { type: r.institution_type } : {}),
      },
      campus: {
        name: r.campus,
        city: r.city,
        ...(r.region ? { region: r.region } : {}),
      },
      facts: r.facts,
    };
  }
}
