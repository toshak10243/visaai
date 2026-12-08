import { Injectable, NotFoundException } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { StudentProfile } from './entities/profile.entity'
import { User } from '../users/entities/user.entity'
import { UpdateProfileDto } from './dto/update-profile.dto'

@Injectable()
export class ProfilesService {
  constructor(
    @InjectRepository(StudentProfile)
    private readonly profileRepo: Repository<StudentProfile>,
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
  ) {}

  async getProfileByUserId(userId: string): Promise<StudentProfile> {
    let profile = await this.profileRepo.findOne({ where: { userId } })
    if (!profile) {
      // Auto-create initial profile for the student
      profile = this.profileRepo.create({
        userId,
        targetCountry: 'Canada',
        profileCompletionPercentage: 20,
      })
      await this.profileRepo.save(profile)
    }
    return profile
  }

  async updateAvatar(userId: string, avatarUrl: string): Promise<{ avatarUrl: string }> {
    await this.userRepo.update(userId, { avatarUrl })
    let profile = await this.profileRepo.findOne({ where: { userId } })
    if (!profile) {
      profile = this.profileRepo.create({ userId, avatarUrl, targetCountry: 'Canada' })
    } else {
      profile.avatarUrl = avatarUrl
    }
    profile.profileCompletionPercentage = this.calculateCompletionScore(profile)
    await this.profileRepo.save(profile)
    return { avatarUrl }
  }

  async updateProfile(userId: string, dto: UpdateProfileDto): Promise<StudentProfile> {
    let profile = await this.profileRepo.findOne({ where: { userId } })
    if (!profile) {
      profile = this.profileRepo.create({ userId, ...dto })
    } else {
      Object.assign(profile, dto)
    }

    // Auto-calculate profile completion score (FR-PROF-10)
    profile.profileCompletionPercentage = this.calculateCompletionScore(profile)

    return this.profileRepo.save(profile)
  }

  private calculateCompletionScore(profile: StudentProfile): number {
    let score = 0

    // Photo / Avatar (10%)
    if (profile.avatarUrl) score += 10

    // Target Country (15%)
    if (profile.targetCountry) score += 15

    // Academic Background (25%)
    if (profile.degreeName && profile.institutionName) score += 15
    if (profile.gpaOrPercentage) score += 10

    // English Proficiency (20%)
    if (profile.englishTestType && (profile.englishScore || profile.testDate)) score += 20

    // Financial Profile (15%)
    if (profile.annualBudgetInr && profile.annualBudgetInr > 0) score += 8
    if (profile.sourceOfFunds) score += 7

    // Career & Travel History (15%)
    if (profile.careerGoals) score += 8
    if (profile.travelHistoryCount !== undefined || profile.hasPriorRefusal !== undefined) score += 7

    return Math.min(Math.max(score, 10), 100)
  }
}
