import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { User } from '../users/entities/user.entity';
export type ProgrammeStatus =
  | 'preparing'
  | 'submitted'
  | 'additional_documents_required'
  | 'offer_received'
  | 'rejected'
  | 'withdrawn';
export interface RecordedOffer {
  type: 'conditional' | 'unconditional';
  conditions: string[];
  acceptanceDeadline: string | null;
  reference: string;
  notes: string;
}
@Entity('programme_applications')
@Index('programme_application_owner_scope', ['userId', 'scopeKey'], {
  unique: true,
})
export class ProgrammeApplication {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ type: 'uuid' }) userId: string;
  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user: User;
  @Column({ type: 'varchar', length: 64 }) scopeKey: string;
  // Empty when the student typed the programme in themselves.
  @Column({ type: 'uuid', nullable: true }) sourceRuleId: string | null;
  @Column({ type: 'jsonb' }) programme: Record<string, unknown>;
  @Column({ type: 'varchar', length: 40, default: 'preparing' })
  status: ProgrammeStatus;
  @Column({ type: 'int', default: 1 }) revision: number;
  @Column({ type: 'jsonb', nullable: true }) offer: RecordedOffer | null;
  @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
  @UpdateDateColumn({ type: 'timestamptz' }) updatedAt: Date;
}
@Entity('programme_application_events')
@Index('programme_application_event_revision', ['applicationId', 'revision'], {
  unique: true,
})
export class ProgrammeApplicationEvent {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ type: 'uuid' }) applicationId: string;
  @ManyToOne(() => ProgrammeApplication, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'applicationId' })
  application: ProgrammeApplication;
  @Column({ type: 'uuid' }) actorId: string;
  @Column({ type: 'int' }) revision: number;
  @Column({ type: 'varchar', length: 30 }) type: string;
  @Column({ type: 'varchar', length: 1500 }) reason: string;
  @Column({ type: 'jsonb' }) payload: Record<string, unknown>;
  @CreateDateColumn({ type: 'timestamptz', default: () => 'clock_timestamp()' })
  createdAt: Date;
}
@Entity('programme_application_tasks')
@Index('programme_application_tasks_owner', ['applicationId'])
export class ProgrammeApplicationTask {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ type: 'uuid' }) applicationId: string;
  @ManyToOne(() => ProgrammeApplication, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'applicationId' })
  application: ProgrammeApplication;
  @Column({ type: 'varchar', length: 200 }) title: string;
  @Column({ type: 'varchar', length: 20 }) kind: 'deadline' | 'checklist';
  @Column({ type: 'date', nullable: true }) dueDate: string | null;
  @Column({ type: 'boolean', default: false }) completed: boolean;
  @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
}
