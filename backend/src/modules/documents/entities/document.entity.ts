import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
  DeleteDateColumn,
} from 'typeorm'
import { User } from '../../users/entities/user.entity'
import { VisaApplication } from '../../applications/entities/application.entity'

export enum DocumentStatus {
  NOT_STARTED = 'not_started',
  IN_PROGRESS = 'in_progress',
  COLLECTED = 'collected',
  UPLOADED = 'uploaded',
  VERIFYING = 'verifying',
  PASSED = 'passed',
  WARNING = 'warning',
  FAILED = 'failed',
}

@Entity('documents')
@Index('vault_documents_owner_updated', { synchronize: false })
@Index('vault_documents_owner_type', { synchronize: false })
@Index('document_review_queue_stage_updated', { synchronize: false })
export class VisaDocument {
  @PrimaryGeneratedColumn('uuid')
  id: string

  @Index()
  @Column({ type: 'uuid', nullable: true })
  applicationId: string | null

  @ManyToOne(() => VisaApplication, { onDelete: 'CASCADE', nullable: true })
  @JoinColumn({ name: 'applicationId' })
  application: VisaApplication | null

  @Index()
  @Column({ type: 'uuid' })
  userId: string

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user: User

  @Column({ type: 'varchar', length: 100 })
  documentType: string // passport, transcript, degree, ielts_trf, bank_statement, loan_letter, resume, gap_letter, pcc

  @Column({ type: 'varchar', length: 255 })
  title: string

  @Column({ type: 'text', nullable: true })
  description: string | null

  @Column({ type: 'varchar', length: 500, nullable: true })
  fileUrl: string | null

  @Column({ type: 'varchar', length: 255, nullable: true })
  s3Key: string | null

  @Column({ type: 'varchar', length: 255, nullable: true })
  originalFileName: string | null

  @Column({ type: 'int', nullable: true })
  fileSize: number | null

  @Column({ type: 'varchar', length: 100, nullable: true })
  mimeType: string | null

  @Column({
    type: 'enum',
    enum: DocumentStatus,
    default: DocumentStatus.UPLOADED,
  })
  status: DocumentStatus

  @Column({ type: 'date', nullable: true })
  expiryDate: Date | null

  @Column({ type: 'jsonb', nullable: true })
  verificationReport: Record<string, any> | null

  @Column({ type: 'timestamptz', nullable: true })
  verifiedAt: Date | null

  @Column({ type: 'uuid', nullable: true })
  currentVersionId: string | null

  @Column({ type: 'uuid', nullable: true })
  pendingVersionId: string | null

  @Column({ type: 'int', default: 0 })
  fileRevision: number

  @CreateDateColumn()
  createdAt: Date

  @UpdateDateColumn()
  updatedAt: Date

  @Column({ type: 'int', default: 0 })
  reviewRevision: number

  @DeleteDateColumn({ type: 'timestamptz', nullable: true })
  deletedAt: Date | null
}
