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

@Entity('sop_records')
@Index(['userId', 'applicationId'])
export class SopRecord {
  @PrimaryGeneratedColumn('uuid')
  id: string

  @Index()
  @Column({ type: 'uuid' })
  userId: string

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user: User

  @Index()
  @Column({ type: 'uuid', nullable: true })
  applicationId: string | null

  @ManyToOne(() => VisaApplication, { onDelete: 'CASCADE', nullable: true })
  @JoinColumn({ name: 'applicationId' })
  application: VisaApplication | null

  @Column({ type: 'varchar', length: 150, default: 'Statement of Purpose' })
  title: string

  @Column({ type: 'varchar', length: 50, default: 'UK' })
  targetCountry: string

  @Column({ type: 'text' })
  content: string

  @Column({ type: 'int', default: 1 })
  versionNumber: number

  @Column({ type: 'int', default: 0 })
  overallScore: number

  @Column({ type: 'int', default: 0 })
  academicIntentScore: number

  @Column({ type: 'int', default: 0 })
  financialClarityScore: number

  @Column({ type: 'int', default: 0 })
  returnIntentScore: number

  @Column({ type: 'int', default: 0 })
  careerPlanScore: number

  @Column({ type: 'int', default: 0 })
  readinessScore: number

  @Column({ type: 'jsonb', nullable: true })
  inlineFeedback: Array<{
    originalText: string
    issue: string
    suggestion: string
  }> | null

  @CreateDateColumn()
  createdAt: Date

  @UpdateDateColumn()
  updatedAt: Date
}

