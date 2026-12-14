import { assertConsultantAccess } from '../consultants/consultant-access';
import { emitNotification } from '../notifications/notification-events';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { VisaDocument, DocumentStatus } from './entities/document.entity';
import { DocumentReviewEvent } from './entities/document-review-event.entity';
import { ReviewDecisionDto, ReviewQueueDto } from './document-review.dto';
import { recordDocumentEvent } from './document-review-event';
import { User, UserRole } from '../users/entities/user.entity';
import { PrivateFileSecurity } from './private-file-security';
import { LegacyOcrMigration } from './legacy-ocr-migration';

const REVIEW_STAGES = [
  'review_requested',
  'accepted',
  'correction_required',
  'unreadable',
];

@Injectable()
export class DocumentReviewService {
  constructor(
    @InjectRepository(VisaDocument)
    private readonly documents: Repository<VisaDocument>,
    @InjectRepository(DocumentReviewEvent)
    private readonly events: Repository<DocumentReviewEvent>,
    @Optional() private readonly security?: PrivateFileSecurity,
  ) {}

  async queue(reviewer: User, query: ReviewQueueDto) {
    const reviewerId = reviewer.id;
    const page = query.page || 1,
      pageSize = 20,
      stage = query.stage || 'review_requested';
    const builder = this.documents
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
      .take(pageSize);

    if (reviewer.role !== UserRole.ADMIN)
      builder
        .andWhere('student."isActive" = true AND student.role = :role', {
          role: UserRole.STUDENT,
        })
        .andWhere(
          'EXISTS (SELECT 1 FROM student_consultant_assignments a WHERE a."studentId" = doc."userId" AND a."consultantId" = :reviewerId)',
          { reviewerId },
        );
    const [docs, total] = await builder.getManyAndCount();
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
    };
  }

  async reviewable(id: string, reviewer: User) {
    const doc = await this.documents.findOne({
      where: { id },
      relations: { user: true },
    });
    if (
      !doc ||
      doc.userId === reviewer.id ||
      !REVIEW_STAGES.includes(doc.verificationReport?.stage)
    ) {
      throw new NotFoundException('Submitted document not found');
    }
    await assertConsultantAccess(this.documents.manager, reviewer, doc.userId);
    return doc;
  }

  async detail(id: string, reviewer: User) {
    const doc = await this.reviewable(id, reviewer);
    if (doc.verificationReport?.legacyEncrypted) {
      if (!this.security)
        throw new NotFoundException('Encrypted history unavailable');
      doc.verificationReport = await new LegacyOcrMigration(
        this.documents.manager.connection,
        this.security,
      ).read(doc.userId, id, doc.verificationReport);
    }
    const { s3Key: _storageKey, user, ...safe } = doc;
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
    };
  }

  async decide(id: string, reviewer: User, input: ReviewDecisionDto) {
    return this.documents.manager.transaction(async (manager) => {
      const doc = await manager
        .getRepository(VisaDocument)
        .findOne({ where: { id }, lock: { mode: 'pessimistic_write' } });
      if (!doc || doc.userId === reviewer.id)
        throw new NotFoundException('Submitted document not found');
      await assertConsultantAccess(manager, reviewer, doc.userId, true);
      if (
        doc?.verificationReport?.intelligenceSchema === 'ocr-v2' ||
        doc?.verificationReport?.legacyEncrypted
      )
        throw new ConflictException(
          'Use the encrypted structured review endpoint for this extraction',
        );

      if (doc.reviewRevision !== input.expectedRevision)
        throw new ConflictException(
          'Document changed. Reload and review the latest details before deciding.',
        );
      if (doc.verificationReport?.stage !== 'review_requested')
        throw new ConflictException(
          'Only pending review requests can receive a decision',
        );
      if (!doc.verificationReport?.confirmedFields?.name || !doc.s3Key)
        throw new BadRequestException(
          'A stored document and confirmed details are required',
        );
      doc.reviewRevision++;
      const at = new Date();
      doc.status =
        input.decision === 'accepted'
          ? DocumentStatus.PASSED
          : DocumentStatus.WARNING;
      doc.verifiedAt = input.decision === 'accepted' ? at : null;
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
      };
      await manager.getRepository(VisaDocument).save(doc);
      if (doc.currentVersionId)
        await manager.query(
          "UPDATE document_file_versions SET review_status='HUMAN_REVIEWED' WHERE id=$1",
          [doc.currentVersionId],
        );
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
      );
      await emitNotification(
        manager,
        doc.userId,
        'doc-review:' + doc.id + ':' + doc.reviewRevision,
        'document',
        'Document review updated',
        'Your document review status has changed. Open documents to see the decision and next steps.',
        '/documents',
      );
      const student = await manager.getRepository(User).findOneOrFail({
        where: { id: doc.userId },
        select: { id: true, firstName: true, lastName: true, email: true },
      });
      const { s3Key: _storageKey, ...safe } = doc;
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
      };
    });
  }
}
