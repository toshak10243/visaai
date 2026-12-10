import { Module } from '@nestjs/common'
import { DocumentExtractionJob } from './extraction-job.entity'
import { ExtractionQueueService } from './extraction-queue.service'
import { TypeOrmModule } from '@nestjs/typeorm'
import { VisaDocument } from './entities/document.entity'
import { DocumentsService } from './documents.service'
import { DocumentsController } from './documents.controller'
import { DocumentReviewEvent } from './entities/document-review-event.entity'
import { DocumentReviewService } from './document-review.service'
import { DocumentReviewController } from './document-review.controller'
import { DocumentReviewGuard } from './document-review.guard'

@Module({
  imports: [TypeOrmModule.forFeature([VisaDocument, DocumentReviewEvent, DocumentExtractionJob])],
  controllers: [DocumentsController, DocumentReviewController],
  providers: [DocumentsService, DocumentReviewService, DocumentReviewGuard, ExtractionQueueService],
  exports: [DocumentsService],
})
export class DocumentsModule {}
