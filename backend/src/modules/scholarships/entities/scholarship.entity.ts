import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm'

@Entity('scholarships')
@Index(['targetCountry', 'deadline'])
export class Scholarship {
  @PrimaryGeneratedColumn('uuid')
  id: string

  @Index()
  @Column({ type: 'varchar', length: 255 })
  name: string

  @Column({ type: 'varchar', length: 255 })
  awardingBody: string

  @Column({ type: 'varchar', length: 50 })
  targetCountry: string

  @Column({ type: 'decimal', precision: 12, scale: 2, default: 0 })
  awardAmountInr: number

  @Column({ type: 'varchar', length: 50, default: 'Partial' })
  coverageType: string // Full, Tuition Only, Partial, Living Expenses

  @Column({ type: 'text', nullable: true })
  eligibilityCriteria: string | null

  @Column({ type: 'jsonb', nullable: true })
  eligibilityTags: string[] | null

  @Column({ type: 'date', nullable: true })
  deadline: Date | null

  @Column({ type: 'varchar', length: 500, nullable: true })
  officialUrl: string | null

  @CreateDateColumn()
  createdAt: Date

  @UpdateDateColumn()
  updatedAt: Date
}

