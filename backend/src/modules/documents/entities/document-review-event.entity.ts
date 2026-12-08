import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
  ManyToOne,
  JoinColumn,
} from 'typeorm'
import { User } from '../../users/entities/user.entity'

// Append-only through the application. No edit/delete API is exposed.
@Entity('document_review_events')
@Index('document_review_event_document_time', ['documentId', 'createdAt'])
@Index('document_review_event_revision', ['documentId', 'revision'], {
  unique: true,
})
export class DocumentReviewEvent {
  @PrimaryGeneratedColumn('uuid') id: string
  @Column({ type: 'uuid' }) documentId: string
  @Column({ type: 'uuid' }) ownerId: string
  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'ownerId' })
  owner: User
  @Column({ type: 'uuid' }) actorId: string
  @Column({ type: 'varchar', length: 201 }) actorName: string
  @Column({ type: 'varchar', length: 30 }) actorRole: string
  @Column({ type: 'varchar', length: 40 }) action: string
  @Column({ type: 'text', nullable: true }) reason: string | null
  @Column({ type: 'int' }) revision: number
  @Column({ type: 'jsonb' }) snapshot: Record<string, unknown>
  @CreateDateColumn({ type: 'timestamptz', default: () => 'clock_timestamp()' })
  createdAt: Date
}
