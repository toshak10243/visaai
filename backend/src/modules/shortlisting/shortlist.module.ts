import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProgrammeShortlist } from './shortlist.entity';
import { EligibilityRuleSet } from '../eligibility/eligibility.entity';
import { StudentProfile } from '../profiles/entities/profile.entity';
import { ShortlistController } from './shortlist.controller';
import { ShortlistService } from './shortlist.service';
@Module({
  imports: [
    TypeOrmModule.forFeature([
      ProgrammeShortlist,
      EligibilityRuleSet,
      StudentProfile,
    ]),
  ],
  controllers: [ShortlistController],
  providers: [ShortlistService],
})
export class ShortlistModule {}
