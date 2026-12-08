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

@Entity('visa_deadlines')
@Index(['userId', 'deadlineDate'])
export class VisaDeadline {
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

  @Column({ type: 'varchar', length: 255 })
  title: string

  @Column({ type: 'varchar', length: 100 })
  category: string // VFS, Biometrics, CAS, I20, GIC, Application

  @Column({ type: 'date' })
  deadlineDate: Date

  @Column({ type: 'boolean', default: false })
  isCompleted: boolean

  @Column({ type: 'varchar', length: 500, nullable: true })
  officialPortalUrl: string | null

  @Column({ type: 'jsonb', nullable: true })
  remindersSent: number[] | null // e.g. [30, 14, 7, 3, 1]

  @CreateDateColumn()
  createdAt: Date

  @UpdateDateColumn()
  updatedAt: Date
}

