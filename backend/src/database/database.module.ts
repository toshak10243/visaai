import { databasePoolPolicy } from './pool-policy'
import { FinancialReadinessSnapshot, CountryFinancialSnapshot } from '../modules/financial/readiness.entity'
import { InterviewSession } from '../modules/interviews/interview.entity'
import { PrivateFileAccessEvent } from '../modules/documents/file-access.entity'
import {DocumentUsagePolicy,DocumentUsageEntitlement,DocumentUsageEvent} from '../modules/documents/usage.entity'
import { DocumentExtractionJob } from '../modules/documents/extraction-job.entity'
import {RazorpayCheckout} from '../modules/payments/razorpay-checkout.entity'
import {EmailNotificationOutbox,EmailNotificationAttempt} from '../modules/notifications/email-outbox.entity'
import { StudentConsultantAssignment, ConsultantAssignmentEvent } from '../modules/consultants/consultant.entity'
import { InAppNotification } from '../modules/notifications/notification.entity'
import { ProgrammeApplication, ProgrammeApplicationEvent, ProgrammeApplicationTask } from '../modules/programme-applications/programme-application.entity'
import { ProgrammeShortlist } from '../modules/shortlisting/shortlist.entity'
import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { ConfigModule, ConfigService } from '@nestjs/config'
import { User } from '../modules/users/entities/user.entity'
import { StudentProfile } from '../modules/profiles/entities/profile.entity'
import { VisaApplication } from '../modules/applications/entities/application.entity'
import { VisaDocument } from '../modules/documents/entities/document.entity'
import { SopRecord } from '../modules/sop/entities/sop.entity'
import { FinancialAssessment } from '../modules/financial/entities/financial.entity'
import { University } from '../modules/universities/entities/university.entity'
import { Scholarship } from '../modules/scholarships/entities/scholarship.entity'
import { VisaDeadline } from '../modules/deadlines/entities/deadline.entity'
import { Payment } from '../modules/payments/entities/payment.entity'
import { AuditLog } from '../modules/audit/entities/audit-log.entity'
import { DocumentReviewEvent } from '../modules/documents/entities/document-review-event.entity'
import { EligibilityRuleSet, EligibilityAssessment } from '../modules/eligibility/eligibility.entity'

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres',
        extra: databasePoolPolicy(config),
        host: config.get<string>('DB_HOST', 'localhost'),
        port: config.get<number>('DB_PORT', 5432),
        username: config.get<string>('DB_USERNAME', 'postgres'),
        password: config.get<string>('DB_PASSWORD', 'postgres'),
        database: config.get<string>('DB_NAME', 'visaai_db'),
        entities: [
          User,
          StudentProfile,
          VisaApplication,
          VisaDocument,
          SopRecord,
          FinancialAssessment,
          FinancialReadinessSnapshot,
          CountryFinancialSnapshot,
          InterviewSession,
          PrivateFileAccessEvent,
          DocumentUsagePolicy,DocumentUsageEntitlement,DocumentUsageEvent,
          DocumentExtractionJob,
          University,
          Scholarship,
          VisaDeadline,
          Payment,
          AuditLog,
          DocumentReviewEvent,
          EligibilityRuleSet,
          EligibilityAssessment,
          ProgrammeShortlist,
          RazorpayCheckout,
          EmailNotificationOutbox,EmailNotificationAttempt,
          StudentConsultantAssignment, ConsultantAssignmentEvent, InAppNotification,
          ProgrammeApplication, ProgrammeApplicationEvent, ProgrammeApplicationTask,
        ],
        synchronize: config.get('NODE_ENV') === 'development',
        // Queries can contain private answers, OCR and financial data.
        logging: false,
        // DB_SSL=false is only for a database reachable solely on a private container network.
        ssl:
          config.get('NODE_ENV') === 'production' && config.get('DB_SSL') !== 'false'
            ? { rejectUnauthorized: true }
            : false,
      }),
    }),
  ],
})
export class DatabaseModule {}
