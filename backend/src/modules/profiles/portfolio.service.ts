import {
  Injectable,
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { ProfilesService } from './profiles.service';
import {
  PROFILE_SECTIONS,
  normalizeRecords,
  portfolioCompletion,
  ProfileRecord,
} from './portfolio-schema';

@Injectable()
export class PortfolioService {
  constructor(
    private readonly db: DataSource,
    private readonly profiles: ProfilesService,
  ) {}
  private async identity(manager: EntityManager, userId: string) {
    const [user] = await manager.query(
      'SELECT id,"firstName","lastName",email,phone,"isEmailVerified",role FROM users WHERE id=$1 AND "isActive"=true',
      [userId],
    );
    if (!user || user.role !== 'student')
      throw new ForbiddenException('Student profile access required');
    return user;
  }
  private async read(manager: EntityManager, userId: string) {
    const account = await this.identity(manager, userId);
    const [state] = await manager.query(
      `SELECT "portfolioRevision" AS revision,"portfolioStep" AS step,"portfolioCompletedAt" AS "completedAt","updatedAt", jsonb_build_object('annualBudgetInr',"annualBudgetInr",'sourceOfFunds',"sourceOfFunds",'workExperience',"workExperience",'careerGoals',"careerGoals",'priorRefusalDetails',"priorRefusalDetails",'academicGapMonths',"academicGapMonths") AS legacy FROM student_profiles WHERE "userId"=$1`,
      [userId],
    );
    const records: Record<string, ProfileRecord[]> = {};
    for (const section of PROFILE_SECTIONS) {
      const columns = ['id', ...section.fields.map((f) => f.key)]
        .map((key) => {
          const field = section.fields.find((f) => f.key === key);
          return (
            '"' +
            key +
            '"' +
            (field?.type === 'date' ? '::text AS "' + key + '"' : '')
          );
        })
        .join(',');
      const rows = await manager.query(
        `SELECT ${columns} FROM student_profile_${section.key} WHERE "userId"=$1 ORDER BY position,id LIMIT 50`,
        [userId],
      );
      for (const row of rows)
        for (const field of section.fields)
          if (field.type === 'number' && row[field.key] != null)
            row[field.key] = Number(row[field.key]);
      records[section.key] = rows;
    }
    const completion = portfolioCompletion(records);
    return { ...state, account, schema: PROFILE_SECTIONS, records, completion };
  }
  async get(userId: string) {
    await this.db.transaction((manager) => this.identity(manager, userId));
    await this.profiles.getProfileByUserId(userId);
    return this.db.transaction('REPEATABLE READ', (manager) =>
      this.read(manager, userId),
    );
  }
  async save(
    userId: string,
    key: string,
    body: { revision: number; step: number; records: unknown },
  ) {
    const section = PROFILE_SECTIONS.find((s) => s.key === key);
    if (!section) throw new BadRequestException('Unknown profile section');
    const records = normalizeRecords(section, body.records);
    if (new Set(records.map((r) => r.id)).size !== records.length)
      throw new BadRequestException('Duplicate record identifiers');
    await this.db.transaction((manager) => this.identity(manager, userId));
    await this.profiles.getProfileByUserId(userId);
    try {
      return await this.db.transaction(async (manager) => {
        await this.identity(manager, userId);
        const [state] = await manager.query(
          'SELECT "portfolioRevision" AS revision FROM student_profiles WHERE "userId"=$1 FOR UPDATE',
          [userId],
        );
        if (state.revision !== body.revision)
          throw new ConflictException(
            'Your profile changed on another tab or device. Reload the saved profile before applying your edits.',
          );
        await manager.query(
          `DELETE FROM student_profile_${section.key} WHERE "userId"=$1`,
          [userId],
        );
        const keys = section.fields.map((f) => f.key);
        for (const [index, record] of records.entries()) {
          const values = [
            record.id,
            userId,
            index,
            ...keys.map((k) => record[k] ?? null),
          ];
          const columns = ['id', 'userId', 'position', ...keys]
            .map((k) => '"' + k + '"')
            .join(',');
          await manager.query(
            `INSERT INTO student_profile_${section.key} (${columns}) VALUES (${values.map((_, i) => '$' + (i + 1)).join(',')})`,
            values,
          );
        }
        await manager.query(
          'UPDATE student_profiles SET "portfolioRevision"="portfolioRevision"+1,"portfolioStep"=$2,"updatedAt"=now() WHERE "userId"=$1',
          [userId, body.step],
        );
        if (section.key === 'destinations') {
          const country = String(records[0]?.primaryCountry || '');
          const code = ({Canada:'CA',Ireland:'IE',UAE:'AE',Australia:'AU','United Kingdom':'GB'} as Record<string,string>)[country] || null;
          await manager.query('UPDATE users SET "targetCountry"=$2 WHERE id=$1',[userId,code]);
          await manager.query('UPDATE student_profiles SET "targetCountry"=$2 WHERE "userId"=$1',[userId,code ? country : '']);
        }
        const result = await this.read(manager, userId);
        if (result.completion.percentage < 100) {
          await manager.query(
            'UPDATE student_profiles SET "portfolioCompletedAt"=NULL WHERE "userId"=$1',
            [userId],
          );
          result.completedAt = null;
        }
        await manager.query(
          'UPDATE student_profiles SET "portfolioSummary"=$2 WHERE "userId"=$1',
          [userId, JSON.stringify(result.completion)],
        );
        await manager.query(
          'INSERT INTO audit_logs ("userId",action,"resourceType","resourceId",details) VALUES ($1,$2,$3,$5,$4)',
          [
            userId,
            'profile.section.updated',
            'student_profile',
            JSON.stringify({
              section: key,
              revision: result.revision,
              recordCount: records.length,
            }),
            userId,
          ],
        );
        return result;
      });
    } catch (error) {
      if (
        error &&
        typeof error === 'object' &&
        'code' in error &&
        error.code === '23505'
      )
        throw new ConflictException(
          'A profile record identifier is already in use. Reload and retry.',
        );
      throw error;
    }
  }
  async complete(userId: string, revision: number) {
    return this.db.transaction(async (manager) => {
      await this.identity(manager, userId);
      const [state] = await manager.query(
        'SELECT "portfolioRevision" AS revision FROM student_profiles WHERE "userId"=$1 FOR UPDATE',
        [userId],
      );
      if (!state || state.revision !== revision)
        throw new ConflictException(
          'Reload your profile before completing onboarding',
        );
      const result = await this.read(manager, userId);
      if (result.completion.percentage < 100)
        throw new BadRequestException(
          'Complete the missing sections before finishing onboarding',
        );
      await manager.query(
        'UPDATE student_profiles SET "portfolioCompletedAt"=COALESCE("portfolioCompletedAt",now()),"portfolioRevision"="portfolioRevision"+1 WHERE "userId"=$1',
        [userId],
      );
      return this.read(manager, userId);
    });
  }
}
