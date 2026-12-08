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

export enum ApplicationStatus {
  DRAFT = 'draft',
  IN_PROGRESS = 'in_progress',
  SUBMITTED = 'submitted',
  APPROVED = 'approved',
  REJECTED = 'rejected',
}

@Entity('visa_applications')
@Index(['userId', 'targetCountry', 'status'])
export class VisaApplication {
  @PrimaryGeneratedColumn('uuid')
  id: string

  @Index()
  @Column({ type: 'uuid' })
  userId: string

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user: User

  @Column({ type: 'varchar', length: 50 })
  targetCountry: string // UK, Australia, USA, Canada, New Zealand

  @Column({ type: 'varchar', length: 100 })
  visaType: string // UK Student Visa, Subclass 500, F-1, Study Permit, Student Visa

  @Column({ type: 'varchar', length: 255, nullable: true })
  targetUniversity: string | null

  @Column({ type: 'varchar', length: 255, nullable: true })
  targetCourse: string | null

  @Column({ type: 'date', nullable: true })
  courseStartDate: Date | null

  @Column({ type: 'date', nullable: true })
  courseEndDate: Date | null

  @Column({
    type: 'enum',
    enum: ApplicationStatus,
    default: ApplicationStatus.DRAFT,
  })
  status: ApplicationStatus

  @Column({ type: 'int', default: 0 })
  documentReadinessPercentage: number

  @Column({ type: 'varchar', length: 20, default: 'Low' })
  riskScore: string // Low, Medium, High

  @CreateDateColumn()
  createdAt: Date

  @UpdateDateColumn()
  updatedAt: Date
}

