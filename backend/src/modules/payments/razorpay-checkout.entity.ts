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
@Entity('razorpay_checkouts')
@Index('razorpay_checkout_request', ['userId', 'requestKey'], { unique: true })
export class RazorpayCheckout {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ type: 'uuid' }) userId: string;
  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user: User;
  @Column({ type: 'uuid' }) requestKey: string;
  @Column({ type: 'varchar', length: 20 }) plan: 'starter' | 'pro';
  @Column({ type: 'int' }) amountPaise: number;
  @Column({type:'varchar',length:80,nullable:true}) policyVersion:string|null;
  @Index({ unique: true })
  @Column({ type: 'varchar', length: 100 })
  orderId: string;
  @Index({ unique: true })
  @Column({ type: 'varchar', length: 100, nullable: true })
  paymentId: string | null;
  @Column({ type: 'varchar', length: 30, default: 'created' }) status:
    'created' | 'succeeded' | 'needs_review';
  @Column({ type: 'timestamptz', nullable: true }) appliedAt: Date | null;
  @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
}
