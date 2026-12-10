import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { User } from '../users/entities/user.entity';
import type { ReadinessDto } from './readiness.dto';
import type { calculateReadiness } from './readiness.engine';
import type { CountryFinancialDto } from './country.dto';
import type { assessCountryFunds } from './country.engine';
@Entity('financial_readiness_snapshots')
@Index(['userId', 'createdAt'])
export class FinancialReadinessSnapshot {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column('uuid') userId: string;
  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user: User;
  @Column('jsonb') inputs: ReadinessDto;
  @Column('jsonb') result: ReturnType<typeof calculateReadiness>;
  @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
}

@Entity('country_financial_snapshots')
@Index(['userId', 'createdAt'])
export class CountryFinancialSnapshot {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column('uuid') userId: string;
  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user: User;
  @Column('jsonb') inputs: CountryFinancialDto;
  @Column('jsonb') result: ReturnType<typeof assessCountryFunds>;
  @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
}
