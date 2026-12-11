import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { User } from '../users/entities/user.entity';
import type {
  InterviewCountry,
  Question,
  Turn,
  summary,
} from './interview.engine';
@Entity('interview_sessions')
@Index(['userId', 'createdAt'])
export class InterviewSession {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column('uuid') userId: string;
  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user: User;
  @Column({ type: 'varchar', length: 2 }) country: InterviewCountry;
  @Column({ type: 'varchar', length: 16 }) mode: 'ai' | 'practice';
  @Column({ type: 'varchar', length: 16, default: 'active' }) status:
    'active' | 'completed' | 'abandoned' | 'deleted';
  @Column({ type: 'int', default: 0 }) revision: number;
  @Column('jsonb') profileSnapshot: Record<string, string>;
  @Column('jsonb') turns: Turn[];
  @Column({ type: 'jsonb', nullable: true }) currentQuestion: Question | null;
  @Column({ type: 'jsonb', nullable: true }) report: ReturnType<
    typeof summary
  > | null;
  @Column({ type: 'timestamptz', nullable: true }) consentedAt: Date | null;
  @Column({ type: 'varchar', length: 50 }) questionVersion: string;
  @Column({ type: 'uuid', nullable: true }) pendingToken: string | null;
  @Column({ type: 'timestamptz', nullable: true }) pendingAt: Date | null;
  @Column({ type: 'int', default: 0 }) turnAttempts: number;
  @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
  @UpdateDateColumn({ type: 'timestamptz' }) updatedAt: Date;
}
