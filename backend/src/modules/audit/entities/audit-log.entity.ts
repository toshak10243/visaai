import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
} from 'typeorm'

@Entity('audit_logs')
@Index(['userId', 'createdAt'])
export class AuditLog {
  @PrimaryGeneratedColumn('uuid')
  id: string

  @Index()
  @Column({ type: 'uuid', nullable: true })
  userId: string | null

  @Column({ type: 'varchar', length: 100 })
  action: string

  @Column({ type: 'varchar', length: 100, nullable: true })
  resourceType: string | null

  @Column({ type: 'varchar', length: 100, nullable: true })
  resourceId: string | null

  @Column({ type: 'varchar', length: 45, nullable: true })
  ipAddress: string | null

  @Column({ type: 'text', nullable: true })
  userAgent: string | null

  @Column({ type: 'jsonb', nullable: true })
  details: Record<string, any> | null

  @CreateDateColumn()
  createdAt: Date
}

