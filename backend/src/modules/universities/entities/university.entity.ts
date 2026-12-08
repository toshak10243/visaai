import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm'

@Entity('universities')
@Index(['country', 'qsRanking'])
export class University {
  @PrimaryGeneratedColumn('uuid')
  id: string

  @Index()
  @Column({ type: 'varchar', length: 255 })
  name: string

  @Column({ type: 'varchar', length: 50 })
  country: string

  @Column({ type: 'int', default: 999 })
  qsRanking: number

  @Column({ type: 'decimal', precision: 12, scale: 2, default: 0 })
  annualTuitionFeeInr: number

  @Column({ type: 'decimal', precision: 12, scale: 2, default: 0 })
  estimatedLivingCostInr: number

  @Column({ type: 'varchar', length: 100, default: 'Authorised' })
  visaSponsorshipStatus: string // UKVI HTS, CRICOS, SEVIS, DLI

  @Column({ type: 'decimal', precision: 3, scale: 1, default: 8.0 })
  roiScore: number

  @Column({ type: 'jsonb', nullable: true })
  highlights: string[] | null

  @CreateDateColumn()
  createdAt: Date

  @UpdateDateColumn()
  updatedAt: Date
}

