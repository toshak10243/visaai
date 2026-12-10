import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { ProgrammeShortlist } from './shortlist.entity';
import { EligibilityRuleSet } from '../eligibility/eligibility.entity';
import { StudentProfile } from '../profiles/entities/profile.entity';
import {
  assessProfile,
  profileForAssessment,
  ELIGIBILITY_DISCLAIMER,
} from '../eligibility/eligibility.engine';
import { CatalogueQuery } from './shortlist.dto';
export const currentRule = (
  rule: EligibilityRuleSet | undefined,
  day = new Date().toISOString().slice(0, 10),
) =>
  !!rule &&
  rule.state === 'published' &&
  rule.validUntil >= day &&
  rule.intakeDate >= day;
export const publicProgramme = (r: EligibilityRuleSet) => ({
  id: r.id,
  country: r.country,
  institution: r.institution,
  programme: r.programme,
  intakeDate: r.intakeDate,
  version: r.version,
  state: r.state,
  criteria: r.criteria,
  sources: r.sources,
  verifiedOn: r.verifiedOn,
  validUntil: r.validUntil,
  publishedAt: r.publishedAt,
  createdAt: r.createdAt,
});
@Injectable()
export class ShortlistService {
  constructor(
    @InjectRepository(ProgrammeShortlist)
    private readonly saved: Repository<ProgrammeShortlist>,
    @InjectRepository(EligibilityRuleSet)
    private readonly rules: Repository<EligibilityRuleSet>,
    @InjectRepository(StudentProfile)
    private readonly profiles: Repository<StudentProfile>,
  ) {}
  private async profile(userId: string) {
    return profileForAssessment(
      ((await this.profiles.findOne({ where: { userId } })) ||
        {}) as unknown as Record<string, unknown>,
    );
  }
  private result(
    rule: EligibilityRuleSet | undefined,
    profile: Record<string, unknown>,
  ) {
    return currentRule(rule)
      ? assessProfile(profile, rule!.criteria)
      : {
          outcome: 'rules_pending',
          checks: [],
          annualCostInr: null,
          reason:
            'This saved programme has no current published rules. Ask a consultant for updated verified data.',
          disclaimer: ELIGIBILITY_DISCLAIMER,
          assessedAt: new Date().toISOString(),
        };
  }
  async catalogue(userId: string, q: CatalogueQuery) {
    const page = q.page || 1,
      pageSize = 12,
      day = new Date().toISOString().slice(0, 10);
    const query = this.rules
      .createQueryBuilder('r')
      .where('r.country=:country', { country: q.country })
      .andWhere('r.state=:state', { state: 'published' })
      .andWhere('r."validUntil" >= :day AND r."intakeDate" >= :day', { day });
    if (q.search)
      query.andWhere(
        "(r.institution ILIKE :search ESCAPE '!' OR r.programme ILIKE :search ESCAPE '!')",
        { search: '%' + q.search.replace(/[!%_]/g, '!$&') + '%' },
      );
    const [items, total] = await query
      .orderBy('r.institution', 'ASC')
      .addOrderBy('r.programme', 'ASC')
      .addOrderBy('r.id', 'ASC')
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getManyAndCount();
    const profile = await this.profile(userId);
    const saved = items.length
      ? await this.saved.find({
          where: { userId, scopeKey: In(items.map((r) => r.scopeKey)) },
        })
      : [];
    return {
      items: items.map((r) => ({
        programme: publicProgramme(r),
        assessment: this.result(r, profile),
        shortlistId: saved.find((s) => s.scopeKey === r.scopeKey)?.id || null,
      })),
      page,
      pageSize,
      total,
    };
  }
  async save(userId: string, ruleSetId: string) {
    return this.saved.manager.transaction(async (manager) => {
      await manager.query(
        'SELECT pg_advisory_xact_lock(hashtextextended($1,0))',
        ['shortlist:' + userId],
      );
      const rule = await manager
        .getRepository(EligibilityRuleSet)
        .findOne({
          where: { id: ruleSetId },
          lock: { mode: 'pessimistic_read' },
        });
      if (!rule || !currentRule(rule))
        throw new NotFoundException(
          'Choose a current published programme. Refresh the catalogue.',
        );
      const repo = manager.getRepository(ProgrammeShortlist),
        existing = await repo.findOne({
          where: { userId, scopeKey: rule.scopeKey },
        });
      if (existing) return existing;
      if ((await repo.count({ where: { userId } })) >= 50)
        throw new BadRequestException(
          'Your shortlist is limited to 50 programmes. Remove an item first.',
        );
      return repo.save(
        repo.create({
          userId,
          scopeKey: rule.scopeKey,
          savedRuleId: rule.id,
          savedRule: publicProgramme(rule),
        }),
      );
    });
  }
  async list(userId: string, ids?: string[]) {
    const entries = await this.saved.find({
      where: { userId, ...(ids ? { id: In(ids) } : {}) },
      order: { createdAt: 'DESC', id: 'DESC' },
      take: 50,
    });
    if (ids && entries.length !== ids.length)
      throw new NotFoundException(
        'One or more saved programmes were not found in your shortlist',
      );
    const rules = entries.length
      ? await this.rules.find({
          where: {
            scopeKey: In(entries.map((e) => e.scopeKey)),
            state: 'published',
          },
        })
      : [];
    const profile = await this.profile(userId);
    const items = entries.map((e) => {
      const rule = rules.find((r) => r.scopeKey === e.scopeKey),
        available = currentRule(rule);
      return {
        id: e.id,
        savedAt: e.createdAt,
        savedVersion: (e.savedRule as { version?: number }).version,
        availability: available ? 'current' : 'unavailable',
        versionChanged: available && rule!.id !== e.savedRuleId,
        programme: available ? publicProgramme(rule!) : e.savedRule,
        assessment: this.result(available ? rule : undefined, profile),
      };
    });
    return ids ? ids.map((id) => items.find((i) => i.id === id)!) : items;
  }
  async remove(userId: string, id: string) {
    const result = await this.saved.delete({ id, userId });
    if (!result.affected)
      throw new NotFoundException('Saved programme not found');
    return { removed: true };
  }
}
