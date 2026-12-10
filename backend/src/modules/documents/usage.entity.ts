import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { User } from '../users/entities/user.entity';
export const usageMetrics = [
  'documents',
  'ocrAttempts',
  'ocrPages',
  'correctionRounds',
] as const;
export type UsageMetric = (typeof usageMetrics)[number];
export type UsageLimits = Record<UsageMetric, number>;
@Entity('document_usage_policies')
@Index(['version'], { unique: true })
export class DocumentUsagePolicy {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ type: 'varchar', length: 80 }) version: string;
  @Column({ type: 'varchar', length: 20 }) plan: string;
  @Column('jsonb') limits: UsageLimits;
  @Column('uuid') approvedBy: string;
  @Column({ type: 'varchar', length: 500 }) policyUrl: string;
  @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
}
@Entity('document_usage_entitlements')
@Index(['userId', 'period'], { unique: true })
export class DocumentUsageEntitlement {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column('uuid') userId: string;
  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user: User;
  @Column({ type: 'varchar', length: 80 }) period: string;
  @Column({ type: 'varchar', length: 80 }) policyVersion: string;
  @Column('jsonb') limits: UsageLimits;
  @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
}
@Entity('document_usage_events')
@Index(['userId', 'period', 'metric', 'reference'], { unique: true })
export class DocumentUsageEvent {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column('uuid') userId: string;
  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user: User;
  @Column({ type: 'varchar', length: 80 }) period: string;
  @Column({ type: 'varchar', length: 30 }) metric: UsageMetric;
  @Column({ type: 'varchar', length: 150 }) reference: string;
  @Column('int') delta: number;
  @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
}
