import { WorkflowModule } from './modules/workflow/workflow.module';
import { DiscoveryModule } from './modules/discovery/discovery.module';
import { VisaModule } from './modules/visa/visa.module';
import { ReadinessModule } from './modules/financial/readiness.module';
import { InterviewModule } from './modules/interviews/interview.module';
import { ConsultantModule } from './modules/consultants/consultant.module';
import { NotificationModule } from './modules/notifications/notification.module';
import { ProgrammeApplicationModule } from './modules/programme-applications/programme-application.module';
import { ShortlistModule } from './modules/shortlisting/shortlist.module';
import { ServiceRequestModule } from './modules/service-requests/service-requests';
import { ScholarshipListingModule } from './modules/scholarship-listings/scholarship-listings';
import { WritingModule } from './modules/writing/writing.module';
import { LeadsModule } from './modules/leads/leads.module';
import { StudyRouteModule } from './modules/study-route/study-route.module';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { APP_GUARD } from '@nestjs/core';
import { DatabaseModule } from './database/database.module';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './modules/users/users.module';
import { ProfilesModule } from './modules/profiles/profiles.module';
import { ChecklistModule } from './modules/checklist/checklist.module';
import { DocumentsModule } from './modules/documents/documents.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { EligibilityModule } from './modules/eligibility/eligibility.module';

@Module({
  imports: [
    // Config — load .env, available globally
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),

    // Rate limiting — 100 requests per minute per IP
    ThrottlerModule.forRoot([
      {
        name: 'default',
        ttl: 60000,
        limit: 100,
      },
    ]),

    DatabaseModule,
    DiscoveryModule,
    VisaModule,
    ReadinessModule,
    InterviewModule,
    AuthModule,
    UsersModule,
    ProfilesModule,
    ChecklistModule,
    DocumentsModule,
    PaymentsModule,
    EligibilityModule,
    ShortlistModule,
    ProgrammeApplicationModule,
    ConsultantModule,
    NotificationModule,
    WorkflowModule,
    StudyRouteModule,
    LeadsModule,
    WritingModule,
    ScholarshipListingModule,
    ServiceRequestModule,
  ],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
