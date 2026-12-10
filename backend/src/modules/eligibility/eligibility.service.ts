import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { createHash } from 'crypto';
import { Repository } from 'typeorm';
import { StudentProfile } from '../profiles/entities/profile.entity';
import { User, UserRole } from '../users/entities/user.entity';
import {
  EligibilityRuleSet,
  EligibilityAssessment,
} from './eligibility.entity';
import {
  AssessmentDto,
  CreateRuleSetDto,
  RuleQueryDto,
} from './eligibility.dto';
import {
  assessProfile,
  ELIGIBILITY_DISCLAIMER,
  profileForAssessment,
} from './eligibility.engine';

const today = () => new Date().toISOString().slice(0, 10);
export function validateCriteria(input: CreateRuleSetDto) {
  const c = input.criteria;
  if (!c) throw new BadRequestException('Criteria are required');
  const max = { percentage: 100, '10_point': 10, '4_point': 4 }[c.gradingScale];
  if (c.minimumAcademicScore > max)
    throw new BadRequestException(
      'Minimum score exceeds the chosen grading scale',
    );
  if (
    c.acceptedQualifications.some((q) => !q.trim()) ||
    new Set(c.acceptedQualifications.map((q) => q.trim().toLowerCase()))
      .size !== c.acceptedQualifications.length
  )
    throw new BadRequestException(
      'Qualification labels must be nonempty and distinct',
    );
  if (new Set(c.englishTests.map((t) => t.type)).size !== c.englishTests.length)
    throw new BadRequestException('Each English test may appear only once');
  for (const test of c.englishTests) {
    const limit = { IELTS: 9, TOEFL: 120, PTE: 90, Duolingo: 160 }[test.type];
    if (
      test.minimumScore > limit ||
      Object.values(test.sections || {}).some(
        (value) => value > (test.type === 'TOEFL' ? 30 : limit),
      )
    )
      throw new BadRequestException(
        'English score exceeds the selected test scale',
      );
  }
  if (c.annualTuitionInr + c.annualLivingInr + c.otherAnnualCostsInr <= 0)
    throw new BadRequestException(
      'A nonzero sourced annual cost estimate is required',
    );
  if (input.verifiedOn > today() || input.validUntil < input.verifiedOn)
    throw new BadRequestException(
      'Source verification date cannot be future-dated and validity cannot precede it',
    );
  if (
    input.sources.some((source) => {
      const url = new URL(source.url);
      return url.protocol !== 'https:' || !!url.username || !!url.password;
    })
  )
    throw new BadRequestException(
      'Sources must use HTTPS without embedded credentials',
    );
}

@Injectable()
export class EligibilityService {
  constructor(
    @InjectRepository(EligibilityRuleSet)
    private readonly rules: Repository<EligibilityRuleSet>,
    @InjectRepository(EligibilityAssessment)
    private readonly assessments: Repository<EligibilityAssessment>,
  ) {}

  async list(query: RuleQueryDto, staff = false) {
    const page = query.page || 1,
      pageSize = 20;
    const builder = this.rules
      .createQueryBuilder('rule')
      .where('rule.country = :country', { country: query.country });
    if (!staff)
      builder
        .andWhere('rule.state = :state', { state: 'published' })
        .andWhere('rule.validUntil >= :day AND rule.intakeDate >= :day', {
          day: today(),
        });
    const [items, total] = await builder
      .orderBy('rule.createdAt', 'DESC')
      .addOrderBy('rule.id', 'DESC')
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getManyAndCount();
    return { items, total, page, pageSize };
  }

  async create(user: User, input: CreateRuleSetDto) {
    validateCriteria(input);
    const normalized = [
      input.country,
      input.institution,
      input.programme,
      input.intakeDate,
    ]
      .map((s) => s.trim().toLowerCase().replace(/\s+/g, ' '))
      .join('|');
    const scopeKey = createHash('sha256').update(normalized).digest('hex');
    return this.rules.manager.transaction(async (manager) => {
      await manager.query(
        'SELECT pg_advisory_xact_lock(hashtextextended($1,0))',
        [scopeKey],
      );
      const repo = manager.getRepository(EligibilityRuleSet);
      const last = await repo.findOne({
        where: { scopeKey },
        order: { version: 'DESC' },
      });
      return repo.save(
        repo.create({
          ...input,
          scopeKey,
          version: (last?.version || 0) + 1,
          state: 'draft',
          createdBy: user.id,
          publishedAt: null,
          publishedBy: null,
          retiredAt: null,
          retiredBy: null,
        }),
      );
    });
  }

  private admin(user: User) {
    if (user.role !== UserRole.ADMIN)
      throw new ForbiddenException(
        'Administrator approval is required to publish or retire rules',
      );
  }
  async publish(user: User, id: string, sourcesVerified: boolean) {
    this.admin(user);
    if (!sourcesVerified)
      throw new BadRequestException(
        'Explicitly verify the sources and conversion assumptions before publication',
      );
    return this.rules.manager.transaction(async (manager) => {
      const repo = manager.getRepository(EligibilityRuleSet);
      const candidate = await repo.findOne({ where: { id } });
      if (!candidate) throw new NotFoundException('Rule set not found');
      await manager.query(
        'SELECT pg_advisory_xact_lock(hashtextextended($1,0))',
        [candidate.scopeKey],
      );
      const rule = await repo.findOneOrFail({
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (rule.state !== 'draft')
        throw new ConflictException(
          'Only an immutable draft version can be published',
        );
      if (rule.validUntil < today() || rule.intakeDate < today())
        throw new BadRequestException(
          'Rule validity and intake must not be in the past',
        );
      validateCriteria(rule as CreateRuleSetDto);
      const current = await repo.findOne({
        where: { scopeKey: rule.scopeKey, state: 'published' },
      });
      if (current && current.version >= rule.version)
        throw new ConflictException(
          'A newer version is already published. Create a new draft.',
        );
      if (current) {
        current.state = 'retired';
        current.retiredAt = new Date();
        current.retiredBy = user.id;
        await repo.save(current);
      }
      rule.state = 'published';
      rule.publishedAt = new Date();
      rule.publishedBy = user.id;
      return repo.save(rule);
    });
  }

  async retire(user: User, id: string) {
    this.admin(user);
    return this.rules.manager.transaction(async (manager) => {
      const repo = manager.getRepository(EligibilityRuleSet);
      const candidate = await repo.findOne({ where: { id } });
      if (!candidate) throw new NotFoundException('Rule set not found');
      await manager.query(
        'SELECT pg_advisory_xact_lock(hashtextextended($1,0))',
        [candidate.scopeKey],
      );
      const rule = await repo.findOneOrFail({
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (rule.state !== 'published')
        throw new ConflictException('Only a published version can be retired');
      rule.state = 'retired';
      rule.retiredAt = new Date();
      rule.retiredBy = user.id;
      return repo.save(rule);
    });
  }

  async assess(userId: string, input: AssessmentDto) {
    return this.assessments.manager.transaction(async (manager) => {
      const profile = await manager
        .getRepository(StudentProfile)
        .findOne({ where: { userId } });
      const snapshot = profileForAssessment(
        (profile || {}) as unknown as Record<string, unknown>,
      );
      let rule: EligibilityRuleSet | null = null;
      if (input.ruleSetId) {
        rule = await manager
          .getRepository(EligibilityRuleSet)
          .findOne({
            where: { id: input.ruleSetId, state: 'published' },
            lock: { mode: 'pessimistic_read' },
          });
        if (!rule)
          throw new NotFoundException(
            'Published rule set not found. Refresh the programme list.',
          );
        if (rule.country !== input.country)
          throw new BadRequestException(
            'Selected rule does not belong to this country',
          );
      }
      const usable =
        rule && rule.validUntil >= today() && rule.intakeDate >= today();
      const result =
        usable && rule
          ? assessProfile(snapshot, rule.criteria)
          : {
              outcome: 'rules_pending',
              checks: [],
              annualCostInr: null,
              reason: rule
                ? 'The selected rule validity or intake has expired. Ask for an updated verified version.'
                : 'Choose a published verified programme rule. If none are listed, verified client data is still pending.',
              disclaimer: ELIGIBILITY_DISCLAIMER,
              assessedAt: new Date().toISOString(),
            };
      return manager
        .getRepository(EligibilityAssessment)
        .save({
          userId,
          country: input.country,
          ruleSetId: rule?.id || null,
          ruleSnapshot: rule
            ? {
                id: rule.id,
                version: rule.version,
                state: rule.state,
                country: rule.country,
                institution: rule.institution,
                programme: rule.programme,
                intakeDate: rule.intakeDate,
                criteria: rule.criteria,
                sources: rule.sources,
                verifiedOn: rule.verifiedOn,
                validUntil: rule.validUntil,
                publishedAt: rule.publishedAt,
              }
            : null,
          profileSnapshot: snapshot,
          result,
        });
    });
  }

  async history(userId: string) {
    return this.assessments.find({
      where: { userId },
      order: { createdAt: 'DESC', id: 'DESC' },
      take: 20,
    });
  }
}
