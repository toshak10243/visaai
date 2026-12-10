import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
@Entity('private_file_access_events')
@Index(['documentId', 'createdAt'])
export class PrivateFileAccessEvent {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column('uuid') documentId: string;
  @Column('uuid') actorId: string;
  @Column({ type: 'varchar', length: 30 }) action: string;
  @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
}
