import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { User } from '../users/entities/user.entity';
import { VisaDocument } from './entities/document.entity';
@Entity('document_extraction_jobs')
@Index(['status', 'nextAttemptAt'])
@Index('ocr_terminal_usage_pending', { synchronize: false })
@Index('ocr_jobs_owner_created', { synchronize: false })
export class DocumentExtractionJob {
  @Column({ type: 'text', default: 'auto' }) language_hint: string;
  @Column({ type: 'boolean', default: false }) usage_settled: boolean;
  @Column({ type: 'text', default: 'legacy-v1' }) pipeline: string;
  @Column({ type: 'text', default: 'QUEUED' }) stage: string;
  @Column({ type: 'int', default: 0 }) progress_page: number;
  @Column({ type: 'int', nullable: true }) total_pages: number | null;
  @Column({ type: 'boolean', default: false }) cancel_requested: boolean;
  @Column({ type: 'timestamptz', nullable: true }) completed_at: Date | null;
  @Column({ type: 'uuid', nullable: true }) versionId: string | null;
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column('uuid') documentId: string;
  @ManyToOne(() => VisaDocument, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'documentId' })
  document: VisaDocument;
  @Column('uuid') userId: string;
  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user: User;
  @Column({ type: 'varchar', length: 20, default: 'pending' }) status: string;
  @Column({ type: 'int', default: 0 }) attempts: number;
  @Column({ type: 'timestamptz', default: () => 'now()' }) nextAttemptAt: Date;
  @Column({ type: 'timestamptz', nullable: true }) lockedAt: Date | null;
  @Column({ type: 'uuid', nullable: true }) claimToken: string | null;
  @Column({ type: 'varchar', length: 40, nullable: true }) errorCode:
    string | null;
  @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
}
