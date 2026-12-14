import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  OneToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';

@Entity('student_profiles')
export class StudentProfile {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index()
  @Column({ type: 'uuid' })
  userId: string;

  @OneToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user: User;

  // Academic Background (FR-PROF-03)
  @Column({ type: 'varchar', length: 150, nullable: true })
  degreeName: string | null;

  @Column({ type: 'varchar', length: 150, nullable: true })
  major: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  institutionName: string | null;

  @Column({ type: 'int', nullable: true })
  graduationYear: number | null;

  @Column({ type: 'decimal', precision: 5, scale: 2, nullable: true })
  gpaOrPercentage: number | null;

  @Column({ type: 'varchar', length: 50, default: '10_point' })
  gradingScale: string; // 10_point, percentage, 4_point

  // English Proficiency (FR-PROF-04 & FR-ENG)
  @Column({ type: 'varchar', length: 50, nullable: true })
  englishTestType: string | null; // IELTS, TOEFL, PTE, Duolingo

  @Column({ type: 'decimal', precision: 4, scale: 1, nullable: true })
  englishScore: number | null;

  @Column({ type: 'jsonb', nullable: true })
  englishSectionScores: {
    reading?: number;
    writing?: number;
    listening?: number;
    speaking?: number;
  } | null;

  @Column({ type: 'date', nullable: true })
  testDate: Date | null;

  @Column({ type: 'date', nullable: true })
  testExpiryDate: Date | null;

  // Financial Profile (FR-PROF-05)
  @Column({ type: 'decimal', precision: 12, scale: 2, default: 0 })
  annualBudgetInr: number;

  @Column({ type: 'varchar', length: 50, default: '' })
  sourceOfFunds: string; // self_funded, parents, loan, scholarship

  // Career Goals & Work Experience (FR-PROF-07 & 08)
  @Column({ type: 'text', nullable: true })
  careerGoals: string | null;

  @Column({ type: 'jsonb', nullable: true })
  workExperience: Array<{
    company: string;
    role: string;
    durationMonths: number;
    description: string;
  }> | null;

  // Travel and Visa History (FR-PROF-09)
  @Column({ type: 'boolean', default: false })
  hasPriorRefusal: boolean;

  @Column({ type: 'text', nullable: true })
  priorRefusalDetails: string | null;

  @Column({ type: 'int', default: 0 })
  travelHistoryCount: number;

  @Column({ type: 'boolean', default: false })
  hasAcademicGap: boolean;

  @Column({ type: 'int', default: 0 })
  academicGapMonths: number;

  @Column({ type: 'varchar', length: 500, nullable: true })
  avatarUrl: string | null;

  // Target Country & Progress (FR-PROF-02 & 10)
  @Column({ type: 'varchar', length: 50, default: '' })
  targetCountry: string;

  @Column({ type: 'int', default: 0 })
  profileCompletionPercentage: number;

  @Column({ type: 'varchar', length: 255, nullable: true })
  targetUniversity: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  targetCourse: string | null;

  @Column({ type: 'date', nullable: true })
  courseStartDate: string | null;

  @Column({ type: 'date', nullable: true })
  courseEndDate: string | null;

  @Column({ type: 'int', default: 1 })
  onboardingStep: number;

  @Column({ type: 'boolean', default: false })
  historyReviewed: boolean;

  @Column({ type: 'timestamptz', nullable: true })
  onboardingCompletedAt: Date | null;

  @Column({ type: 'jsonb', nullable: true })
  portfolioSummary: {
    percentage: number;
    sections: Array<{
      key: string;
      label: string;
      complete: boolean;
      missing: string[];
    }>;
  } | null;

  @Column({ type: 'int', default: 0 })
  portfolioRevision: number;

  @Column({ type: 'timestamptz', nullable: true })
  portfolioCompletedAt: Date | null;

  @Column({ type: 'int', default: 1 })
  portfolioStep: number;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
