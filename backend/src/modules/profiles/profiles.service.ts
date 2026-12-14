import { Injectable, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { StudentProfile } from './entities/profile.entity';
import { User } from '../users/entities/user.entity';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { COUNTRY_NAMES, profileCompletion } from './profile-completion';

@Injectable()
export class ProfilesService {
  constructor(
    @InjectRepository(StudentProfile)
    private readonly profileRepo: Repository<StudentProfile>,
    @InjectRepository(User) private readonly userRepo: Repository<User>,
  ) {}

  private response(profile: StudentProfile) {
    const completion =
      profile.portfolioRevision > 0 && profile.portfolioSummary
        ? {
            ...profile.portfolioSummary,
            canUsePreparationTools: profile.portfolioSummary.percentage >= 80,
            sections: profile.portfolioSummary.sections.map((s) => ({
              ...s,
              score: s.complete ? 12.5 : 0,
            })),
          }
        : profileCompletion(profile);
    return {
      ...profile,
      ...(profile.portfolioRevision > 0
        ? { onboardingCompletedAt: profile.portfolioCompletedAt }
        : {}),
      annualBudgetInr: Number(profile.annualBudgetInr),
      gpaOrPercentage:
        profile.gpaOrPercentage == null
          ? null
          : Number(profile.gpaOrPercentage),
      englishScore:
        profile.englishScore == null ? null : Number(profile.englishScore),
      profileCompletionPercentage: completion.percentage,
      completion,
    };
  }

  async getProfileByUserId(userId: string) {
    let profile = await this.profileRepo.findOne({ where: { userId } });
    if (!profile) {
      const user = await this.userRepo.findOneOrFail({ where: { id: userId } });
      const initial = this.profileRepo.create({
        userId,
        targetCountry: COUNTRY_NAMES[user.targetCountry || ''] || '',
        annualBudgetInr: 0,
        sourceOfFunds: '',
        gradingScale: '10_point',
        onboardingStep: 1,
        historyReviewed: false,
        hasAcademicGap: false,
        hasPriorRefusal: false,
        travelHistoryCount: 0,
        academicGapMonths: 0,
        profileCompletionPercentage: 0,
      });
      // A unique userId is supplied by the existing one-to-one relation.
      await this.profileRepo
        .createQueryBuilder()
        .insert()
        .values(initial)
        .orIgnore()
        .execute();
      profile = await this.profileRepo.findOneOrFail({ where: { userId } });
    }
    return this.response(profile);
  }

  async updateAvatar(userId: string, avatarUrl: string | null) {
    await this.getProfileByUserId(userId);
    return this.profileRepo.manager.transaction(async (manager) => {
      const [previous] = await manager.query(
        'SELECT "avatarUrl" FROM users WHERE id=$1 FOR UPDATE',
        [userId],
      );
      await manager.update(User, userId, { avatarUrl });
      await manager.update(StudentProfile, { userId }, { avatarUrl });
      return { avatarUrl, previousAvatarUrl: previous?.avatarUrl || null };
    });
  }

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    const current = await this.getProfileByUserId(userId);
    const update: Record<string, unknown> = { ...dto };
    for (const key of [
      'targetCountry',
      'gradingScale',
      'sourceOfFunds',
      'annualBudgetInr',
      'onboardingStep',
      'historyReviewed',
      'hasPriorRefusal',
      'hasAcademicGap',
      'academicGapMonths',
      'travelHistoryCount',
    ]) {
      if (Object.hasOwn(update, key) && update[key] === null)
        throw new BadRequestException(key + ' cannot be null');
    }
    for (const [key, value] of Object.entries(update)) {
      if (typeof value === 'string') update[key] = value.trim();
    }
    if (typeof update.targetCountry === 'string')
      update.targetCountry = COUNTRY_NAMES[update.targetCountry] || '';
    // A different test cannot inherit scores from the previous test.
    if (
      dto.englishTestType !== undefined &&
      dto.englishTestType !== current.englishTestType
    ) {
      update.englishScore = dto.englishScore ?? null;
      update.englishSectionScores = dto.englishSectionScores ?? null;
    }
    const merged = { ...current, ...update } as StudentProfile;
    const scaleMax: Record<string, number> = {
      '10_point': 10,
      '4_point': 4,
      percentage: 100,
    };
    if (
      merged.gpaOrPercentage !== null &&
      Number(merged.gpaOrPercentage) > scaleMax[merged.gradingScale]
    ) {
      throw new BadRequestException(
        'Academic score exceeds the selected grading scale',
      );
    }
    const maxScore: Record<string, number> = {
      IELTS: 9,
      PTE: 90,
      TOEFL: 120,
      Duolingo: 160,
    };
    const testMax = maxScore[merged.englishTestType || ''];
    if (
      testMax &&
      merged.englishScore != null &&
      Number(merged.englishScore) > testMax
    ) {
      throw new BadRequestException(
        'English score exceeds the selected test scale',
      );
    }
    if (
      testMax &&
      merged.englishSectionScores &&
      Object.values(merged.englishSectionScores).some(
        (value) => value != null && value > testMax,
      )
    ) {
      throw new BadRequestException(
        'Section score exceeds the selected test scale',
      );
    }
    if (
      merged.courseStartDate &&
      merged.courseEndDate &&
      merged.courseEndDate < merged.courseStartDate
    ) {
      throw new BadRequestException(
        'Course end date must be on or after the start date',
      );
    }
    if (merged.englishTestType === 'Not_Taken') {
      update.englishScore = null;
      update.englishSectionScores = null;
    }
    if (!merged.hasAcademicGap) update.academicGapMonths = 0;
    if (!merged.hasPriorRefusal) update.priorRefusalDetails = null;
    const completion = profileCompletion({ ...merged, ...update });
    await this.profileRepo.update(
      { userId },
      {
        ...update,
        profileCompletionPercentage: completion.percentage,
        ...(completion.percentage < 100 ? { onboardingCompletedAt: null } : {}),
      },
    );
    if (dto.targetCountry !== undefined) {
      const code =
        {
          Canada: 'CA',
          Germany: 'DE',
          Ireland: 'IE',
          UK: 'GB',
          'United Kingdom': 'GB',
          UAE: 'AE',
          USA: 'USA',
          Australia: 'AU',
          'New Zealand': 'NZ',
        }[String(update.targetCountry)] || null;
      await this.userRepo.update(userId, { targetCountry: code });
    }
    return this.getProfileByUserId(userId);
  }

  async completeOnboarding(userId: string) {
    const profile = await this.getProfileByUserId(userId);
    if (profile.completion.percentage < 100) {
      throw new BadRequestException(
        'Complete the missing profile fields before finishing onboarding',
      );
    }
    if (!profile.onboardingCompletedAt) {
      await this.profileRepo.update(
        { userId },
        {
          onboardingStep: 5,
          onboardingCompletedAt: new Date(),
          profileCompletionPercentage: 100,
        },
      );
    }
    return this.getProfileByUserId(userId);
  }
}
