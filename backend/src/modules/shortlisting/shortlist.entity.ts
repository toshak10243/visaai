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
@Entity('programme_shortlists')
@Index('programme_shortlist_owner_scope', ['userId', 'scopeKey'], {
  unique: true,
})
export class ProgrammeShortlist {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ type: 'uuid' }) userId: string;
  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user: User;
  @Column({ type: 'varchar', length: 64 }) scopeKey: string;
  @Column({ type: 'uuid' }) savedRuleId: string;
  @Column({ type: 'jsonb' }) savedRule: Record<string, unknown>;
  @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
}
