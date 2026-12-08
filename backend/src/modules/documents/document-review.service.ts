import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { VisaDocument, DocumentStatus } from './entities/document.entity'
import { DocumentReviewEvent } from './entities/document-review-event.entity'
import { ReviewDecisionDto, ReviewQueueDto } from './document-review.dto'
import { recordDocumentEvent } from './document-review-event'
import { User } from '../users/entities/user.entity'

const REVIEW_STAGES = [
  'review_requested',
  'accepted',
  'correction_required',
  'unreadable',
]

@Injectable()
export class DocumentReviewService {
  constructor(
    @InjectRepository(VisaDocument)
    private readonly documents: Repository<VisaDocument>,
    @InjectRepository(DocumentReviewEvent)
    private readonly events: Repository<DocumentReviewEvent>,
  ) {}

  async queue(reviewerId: string, query: ReviewQueueDto) {
    const page = query.page || 1,
      pageSize = 20,
      stage = query.stage || 'review_requested'
    const [docs, total] = await this.documents
      .createQueryBuilder('doc')
      .leftJoin('doc.user', 'student')
      .select([
        'doc.id',
        'doc.title',
        'doc.documentType',
        'doc.status',
        'doc.updatedAt',
        'doc.reviewRevision',
        'student.id',
        'student.firstName',
        'student.lastName',
        'student.email',
      ])
      .where("doc.verificationReport ->> 'stage' = :stage", { stage })
      .andWhere('doc.userId != :reviewerId', { reviewerId })
      .orderBy('doc.updatedAt', 'ASC')
      .addOrderBy('doc.id', 'ASC')
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getManyAndCount()
    return {
      items: docs.map((doc) => ({
        id: doc.id,
        title: doc.title,
        documentType: doc.documentType,
        stage,
        updatedAt: doc.updatedAt,
        reviewRevision: doc.reviewRevision,
        student: {
          id: doc.user.id,
          name: `${doc.user.firstName} ${doc.user.lastName}`,
          email: doc.user.email,
        },
      })),
      total,
      page,
      pageSize,
    }
  }

  async reviewable(id: string, reviewerId: string) {
    const doc = await this.documents.findOne({
      where: { id },
      relations: { user: true },
    })
    if (
      !doc ||
      doc.userId === reviewerId ||
      !REVIEW_STAGES.includes(doc.verificationReport?.stage)
    ) {
      throw new NotFoundException('Submitted document not found')
    }
    return doc
  }

  async detail(id: string, reviewerId: string) {
    const doc = await this.reviewable(id, reviewerId)
    const { s3Key: _storageKey, user, ...safe } = doc
    return {
      ...safe,
      fileUrl: `/document-reviews/${id}/file`,
      student: {
        id: user.id,
        name: `${user.firstName} ${user.lastName}`,
        email: user.email,
      },
      history: await this.events.find({
        where: { documentId: id },
        order: { revision: 'DESC' },
        take: 100,
      }),
    }
  }

  async decide(id: string, reviewer: User, input: ReviewDecisionDto) {
    return this.documents.manager.transaction(async (manager) => {
      const doc = await manager
        .getRepository(VisaDocument)
        .findOne({ where: { id }, lock: { mode: 'pessimistic_write' } })
      if (!doc || doc.userId === reviewer.id)
        throw new NotFoundException('Submitted document not found')
      if (doc.reviewRevision !== input.expectedRevision)
        throw new ConflictException(
          'Document changed. Reload and review the latest details before deciding.',
        )
      if (doc.verificationReport?.stage !== 'review_requested')
        throw new ConflictException(
          'Only pending review requests can receive a decision',
        )
      if (!doc.verificationReport?.confirmedFields?.name || !doc.s3Key)
        throw new BadRequestException(
          'A stored document and confirmed details are required',
        )
      doc.reviewRevision++
      const at = new Date()
      doc.status =
        input.decision === 'accepted'
          ? DocumentStatus.PASSED
          : DocumentStatus.WARNING
      doc.verifiedAt = input.decision === 'accepted' ? at : null
      doc.verificationReport = {
        ...doc.verificationReport,
        stage: input.decision,
        authenticityVerified: false,
        requiresHumanReview: input.decision !== 'accepted',
        latestDecision: {
          decision: input.decision,
          reason: input.reason,
          reviewerName: `${reviewer.firstName} ${reviewer.lastName}`,
          reviewedAt: at.toISOString(),
          scope:
            'Document preparation review; no issuer authenticity or visa approval guarantee.',
        },
      }
      await manager.getRepository(VisaDocument).save(doc)
      await recordDocumentEvent(
        manager,
        doc,
        {
          id: reviewer.id,
          name: `${reviewer.firstName} ${reviewer.lastName}`,
          role: reviewer.role,
        },
        input.decision,
        input.reason,
      )
      const student = await manager.getRepository(User).findOneOrFail({
        where: { id: doc.userId },
        select: { id: true, firstName: true, lastName: true, email: true },
      })
      const { s3Key: _storageKey, ...safe } = doc
      return {
        ...safe,
        fileUrl: `/document-reviews/${id}/file`,
        student: {
          id: student.id,
          name: `${student.firstName} ${student.lastName}`,
          email: student.email,
        },
        history: await manager.getRepository(DocumentReviewEvent).find({
          where: { documentId: id },
          order: { revision: 'DESC' },
          take: 100,
        }),
      }
    })
  }
}
