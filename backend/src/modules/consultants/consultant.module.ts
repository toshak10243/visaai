import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  StudentConsultantAssignment,
  ConsultantAssignmentEvent,
} from './consultant.entity';
import { ConsultantService } from './consultant.service';
import {
  ConsultantController,
  MyConsultantController,
} from './consultant.controller';
import { DocumentReviewGuard } from '../documents/document-review.guard';
import { ProgrammeApplicationModule } from '../programme-applications/programme-application.module';
@Module({
  imports: [
    TypeOrmModule.forFeature([
      StudentConsultantAssignment,
      ConsultantAssignmentEvent,
    ]),
    ProgrammeApplicationModule,
  ],
  controllers: [ConsultantController, MyConsultantController],
  providers: [ConsultantService, DocumentReviewGuard],
})
export class ConsultantModule {}
