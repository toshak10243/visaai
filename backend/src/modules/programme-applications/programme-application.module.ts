import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  ProgrammeApplication,
  ProgrammeApplicationEvent,
  ProgrammeApplicationTask,
} from './programme-application.entity';
import { ProgrammeShortlist } from '../shortlisting/shortlist.entity';
import { EligibilityRuleSet } from '../eligibility/eligibility.entity';
import { ProgrammeApplicationController } from './programme-application.controller';
import { ProgrammeApplicationService } from './programme-application.service';
@Module({
  imports: [
    TypeOrmModule.forFeature([
      ProgrammeApplication,
      ProgrammeApplicationEvent,
      ProgrammeApplicationTask,
      ProgrammeShortlist,
      EligibilityRuleSet,
    ]),
  ],
  controllers: [ProgrammeApplicationController],
  providers: [ProgrammeApplicationService],
  exports: [ProgrammeApplicationService],
})
export class ProgrammeApplicationModule {}
