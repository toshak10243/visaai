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
export class DocumentExtractionJob {
  @Column({type:'uuid',nullable:true}) versionId:string|null;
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
