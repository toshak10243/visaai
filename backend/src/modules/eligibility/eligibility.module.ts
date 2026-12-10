import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  EligibilityRuleSet,
  EligibilityAssessment,
} from './eligibility.entity';
import { StudentProfile } from '../profiles/entities/profile.entity';
import { EligibilityController } from './eligibility.controller';
import { EligibilityService } from './eligibility.service';
import { DocumentReviewGuard } from '../documents/document-review.guard';
@Module({
  imports: [
    TypeOrmModule.forFeature([
      EligibilityRuleSet,
      EligibilityAssessment,
      StudentProfile,
    ]),
  ],
  controllers: [EligibilityController],
  providers: [EligibilityService, DocumentReviewGuard],
})
export class EligibilityModule {}
