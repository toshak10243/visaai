import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { User } from '../users/entities/user.entity';
@Entity('email_notification_outbox')
@Index('email_notification_dedupe', ['userId', 'dedupeKey'], { unique: true })
@Index('email_notification_due', ['status', 'nextAttemptAt'])
export class EmailNotificationOutbox {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ type: 'uuid' }) userId: string;
  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user: User;
  @Column({ type: 'varchar', length: 200 }) dedupeKey: string;
  @Column({ type: 'varchar', length: 30 }) type: string;
  @Column({ type: 'varchar', length: 150 }) title: string;
  @Column({ type: 'varchar', length: 500 }) body: string;
  @Column({ type: 'varchar', length: 200 }) href: string;
  @Column({ type: 'varchar', length: 20, default: 'pending' }) status:
    'pending' | 'processing' | 'accepted' | 'failed' | 'cancelled';
  @Column({ type: 'int', default: 0 }) attempts: number;
  @Column({ type: 'timestamptz', default: () => 'now()' }) nextAttemptAt: Date;
  @Column({ type: 'timestamptz', nullable: true }) lockedAt: Date | null;
  @Column({ type: 'uuid', nullable: true }) claimToken: string | null;
  @Column({ type: 'varchar', length: 50, nullable: true }) lastErrorCode:
    string | null;
  @Column({ type: 'timestamptz', nullable: true }) acceptedAt: Date | null;
  @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
}
@Entity('email_notification_attempts')
@Index('email_notification_attempt_number', ['outboxId', 'attempt'], {
  unique: true,
})
export class EmailNotificationAttempt {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ type: 'uuid' }) outboxId: string;
  @ManyToOne(() => EmailNotificationOutbox, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'outboxId' })
  outbox: EmailNotificationOutbox;
  @Column({ type: 'int' }) attempt: number;
  @Column({ type: 'varchar', length: 20 }) outcome: string;
  @Column({ type: 'varchar', length: 50, nullable: true }) errorCode:
    string | null;
  @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
}
