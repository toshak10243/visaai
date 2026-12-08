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

export enum PaymentStatus {
  PENDING = 'pending',
  SUCCESS = 'success',
  FAILED = 'failed',
  REFUNDED = 'refunded',
}

@Entity('payments')
@Index(['userId', 'status'])
export class Payment {
  @PrimaryGeneratedColumn('uuid')
  id: string

  @Index()
  @Column({ type: 'uuid' })
  userId: string

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user: User

  @Column({ type: 'varchar', length: 50 })
  plan: string // Standard, Premium, Extra Human Session, etc.

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  amount: number

  @Column({ type: 'varchar', length: 10, default: 'INR' })
  currency: string

  @Column({
    type: 'enum',
    enum: PaymentStatus,
    default: PaymentStatus.PENDING,
  })
  status: PaymentStatus

  @Index({ unique: true })
  @Column({ type: 'varchar', length: 100, nullable: true })
  razorpayOrderId: string | null

  @Column({ type: 'varchar', length: 100, nullable: true })
  razorpayPaymentId: string | null

  @Column({ type: 'varchar', length: 100, nullable: true })
  stripeSessionId: string | null

  @Column({ type: 'varchar', length: 100, nullable: true })
  invoiceNumber: string | null

  @Column({ type: 'decimal', precision: 8, scale: 2, default: 0 })
  cgst: number

  @Column({ type: 'decimal', precision: 8, scale: 2, default: 0 })
  sgst: number

  @Column({ type: 'decimal', precision: 8, scale: 2, default: 0 })
  igst: number

  @CreateDateColumn()
  createdAt: Date

  @UpdateDateColumn()
  updatedAt: Date
}

