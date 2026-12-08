import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm'
import { User } from '../../users/entities/user.entity'
import { VisaApplication } from '../../applications/entities/application.entity'

@Entity('financial_assessments')
@Index(['userId', 'applicationId'])
export class FinancialAssessment {
  @PrimaryGeneratedColumn('uuid')
  id: string

  @Index()
  @Column({ type: 'uuid' })
  userId: string

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user: User

  @Column({ type: 'uuid', nullable: true })
  applicationId: string | null

  @ManyToOne(() => VisaApplication, { onDelete: 'CASCADE', nullable: true })
  @JoinColumn({ name: 'applicationId' })
  application: VisaApplication | null

  @Column({ type: 'varchar', length: 50 })
  targetCountry: string

  @Column({ type: 'decimal', precision: 12, scale: 2, default: 0 })
  tuitionFeeInr: number

  @Column({ type: 'decimal', precision: 12, scale: 2, default: 0 })
  monthlyLivingCostInr: number

  @Column({ type: 'decimal', precision: 12, scale: 2, default: 0 })
  nhsSurchargeInr: number

  @Column({ type: 'decimal', precision: 12, scale: 2, default: 0 })
  requiredTotalInr: number

  @Column({ type: 'decimal', precision: 12, scale: 2, default: 0 })
  studentPersonalSavingsInr: number

  @Column({ type: 'decimal', precision: 12, scale: 2, default: 0 })
  parentsSavingsInr: number

  @Column({ type: 'decimal', precision: 12, scale: 2, default: 0 })
  educationLoanInr: number

  @Column({ type: 'decimal', precision: 12, scale: 2, default: 0 })
  scholarshipInr: number

  @Column({ type: 'decimal', precision: 12, scale: 2, default: 0 })
  totalAvailableInr: number

  @Column({ type: 'varchar', length: 20, default: 'Sufficient' })
  verdict: string // Sufficient, Borderline, Insufficient

  @Column({ type: 'decimal', precision: 12, scale: 2, default: 0 })
  shortfallAmountInr: number

  @CreateDateColumn()
  createdAt: Date

  @UpdateDateColumn()
  updatedAt: Date
}

