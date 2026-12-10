import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm'

export enum UserRole {
  STUDENT = 'student',
  ADMIN = 'admin',
  CONSULTANT = 'consultant',
}

export enum AuthProvider {
  LOCAL = 'local',
  GOOGLE = 'google',
}

export enum SubscriptionPlan {
  FREE = 'free',
  STARTER = 'starter',
  PRO = 'pro',
  PREMIUM = 'premium',
}

@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid')
  id: string

  @Column({ type: 'varchar', length: 100 })
  firstName: string

  @Column({ type: 'varchar', length: 100 })
  lastName: string

  @Index({ unique: true })
  @Column({ type: 'varchar', unique: true, length: 255 })
  email: string

  @Column({ type: 'varchar', nullable: true, select: false })
  passwordHash: string | null

  @Column({ type: 'varchar', nullable: true, length: 20 })
  phone: string | null

  @Column({ type: 'enum', enum: UserRole, default: UserRole.STUDENT })
  role: UserRole

  @Column({ type: 'enum', enum: AuthProvider, default: AuthProvider.LOCAL })
  provider: AuthProvider

  @Column({ type: 'varchar', nullable: true, unique: true })
  googleId: string | null

  @Column({ type: 'varchar', nullable: true })
  avatarUrl: string | null

  @Column({ type: 'boolean', default: false })
  isEmailVerified: boolean

  @Column({ type: 'boolean', default: false })
  isPhoneVerified: boolean

  @Column({ type: 'boolean', default: true })
  isActive: boolean

  @Column({
    type: 'enum',
    enum: SubscriptionPlan,
    default: SubscriptionPlan.FREE,
  })
  plan: SubscriptionPlan

  @Column({ type: 'varchar', nullable: true, select: false })
  refreshTokenHash: string | null

  @Column({ type: 'varchar', nullable: true, length: 5 })
  targetCountry: string | null

  @Column({ type: 'jsonb', default: () => `'{"email":true,"whatsapp":false,"inApp":true}'::jsonb` })
  notificationPreferences: { email: boolean; whatsapp: boolean; inApp: boolean }

  @Column({ type: 'varchar', length: 100, default: 'Asia/Kolkata' })
  timezone: string

  @Column({type:'timestamptz',nullable:true}) planStartedAt:Date|null
  @Column({type:'timestamptz',nullable:true}) planExpiresAt:Date|null

  // ── OTP for email verification ──────────────────────────────
  @Column({ type: 'varchar', length: 10, nullable: true, select: false })
  emailOtp: string | null

  @Column({ type: 'timestamptz', nullable: true })
  emailOtpExpiry: Date | null
  // ────────────────────────────────────────────────────────────

  // ── Password reset ──────────────────────────────────────────
  @Column({ type: 'varchar', nullable: true, select: false })
  passwordResetToken: string | null

  @Column({ type: 'timestamptz', nullable: true, select: false })
  passwordResetExpiry: Date | null
  // ────────────────────────────────────────────────────────────

  @CreateDateColumn()
  createdAt: Date

  @UpdateDateColumn()
  updatedAt: Date

  get fullName(): string {
    return `${this.firstName} ${this.lastName}`
  }
}
