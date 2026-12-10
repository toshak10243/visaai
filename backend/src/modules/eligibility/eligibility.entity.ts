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

export interface EligibilityCriteria {
  acceptedQualifications: string[];
  gradingScale: 'percentage' | '10_point' | '4_point';
  minimumAcademicScore: number;
  englishTests: {
    type: 'IELTS' | 'TOEFL' | 'PTE' | 'Duolingo';
    minimumScore: number;
    maximumAgeMonths: number;
    sections?: {
      reading?: number;
      writing?: number;
      listening?: number;
      speaking?: number;
    };
  }[];
  annualTuitionInr: number;
  annualLivingInr: number;
  otherAnnualCostsInr: number;
  budgetExplanation: string;
  additionalRequirements: string[];
}

@Entity('eligibility_rule_sets')
@Index('eligibility_rule_scope_version', ['scopeKey', 'version'], {
  unique: true,
})
@Index('eligibility_rule_active_scope', { synchronize: false })
export class EligibilityRuleSet {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ type: 'varchar', length: 64 }) scopeKey: string;
  @Column({ type: 'int' }) version: number;
  @Column({ type: 'varchar', length: 2 }) country: string;
  @Column({ type: 'varchar', length: 200 }) institution: string;
  @Column({ type: 'varchar', length: 200 }) programme: string;
  @Column({ type: 'date' }) intakeDate: string;
  @Column({ type: 'varchar', length: 20, default: 'draft' }) state:
    'draft' | 'published' | 'retired';
  @Column({ type: 'jsonb' }) criteria: EligibilityCriteria;
  @Column({ type: 'jsonb' }) sources: { url: string; description: string }[];
  @Column({ type: 'date' }) verifiedOn: string;
  @Column({ type: 'date' }) validUntil: string;
  @Column({ type: 'uuid' }) createdBy: string;
  @Column({ type: 'uuid', nullable: true }) publishedBy: string | null;
  @Column({ type: 'timestamptz', nullable: true }) publishedAt: Date | null;
  @Column({ type: 'uuid', nullable: true }) retiredBy: string | null;
  @Column({ type: 'timestamptz', nullable: true }) retiredAt: Date | null;
  @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
}

@Entity('eligibility_assessments')
@Index('eligibility_assessment_owner_time', ['userId', 'createdAt'])
export class EligibilityAssessment {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ type: 'uuid' }) userId: string;
  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user: User;
  @Column({ type: 'varchar', length: 2 }) country: string;
  @Column({ type: 'uuid', nullable: true }) ruleSetId: string | null;
  @Column({ type: 'jsonb', nullable: true }) ruleSnapshot: Record<
    string,
    unknown
  > | null;
  @Column({ type: 'jsonb' }) profileSnapshot: Record<string, unknown>;
  @Column({ type: 'jsonb' }) result: Record<string, unknown>;
  @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
}
