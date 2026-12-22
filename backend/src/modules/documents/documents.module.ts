import { DocumentIntelligenceService } from './document-intelligence.service';
import { DocumentIntelligenceController } from './document-intelligence.controller';
import { DocumentVaultService } from './document-vault.service';
import { DocumentStorage } from './document-storage';
import { DocumentSecurityWorker } from './document-security-worker';
import {
  DocumentVaultController,
  DocumentUploadGate,
} from './document-vault.controller';
import { Module } from '@nestjs/common';
import { PrivateFileSecurity } from './private-file-security';
import { DocumentUsagePolicy } from './usage.entity';
import { DocumentUsageController } from './usage.controller';
import { DocumentExtractionJob } from './extraction-job.entity';
import { ExtractionQueueService } from './extraction-queue.service';
import { TypeOrmModule } from '@nestjs/typeorm';
import { VisaDocument } from './entities/document.entity';
import { DocumentsService } from './documents.service';
import { DocumentsController } from './documents.controller';
import { DocumentReviewEvent } from './entities/document-review-event.entity';
import { DocumentReviewService } from './document-review.service';
import { DocumentReviewController } from './document-review.controller';
import { DocumentReviewGuard } from './document-review.guard';
import { KnowledgeController, KnowledgeContextController } from './knowledge.controller';
import { KnowledgeService } from './knowledge.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      VisaDocument,
      DocumentReviewEvent,
      DocumentExtractionJob,
      DocumentUsagePolicy,
    ]),
  ],
  controllers: [
    KnowledgeController,
    KnowledgeContextController,
    DocumentIntelligenceController,
    DocumentVaultController,
    DocumentsController,
    DocumentReviewController,
    DocumentUsageController,
  ],
  providers: [
    KnowledgeService,
    DocumentIntelligenceService,
    DocumentVaultService,
    DocumentStorage,
    DocumentSecurityWorker,
    DocumentUploadGate,
    PrivateFileSecurity,
    DocumentsService,
    DocumentReviewService,
    DocumentReviewGuard,
    ExtractionQueueService,
  ],
  exports: [DocumentsService, DocumentIntelligenceService, DocumentVaultService, PrivateFileSecurity, DocumentUploadGate],
})
export class DocumentsModule {}
