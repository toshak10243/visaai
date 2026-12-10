import {
  Entity,
  PrimaryColumn,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { User } from '../users/entities/user.entity';
@Entity('student_consultant_assignments')
@Index('student_consultant_lookup', ['consultantId', 'updatedAt'])
export class StudentConsultantAssignment {
  @PrimaryColumn({ type: 'uuid' }) studentId: string;
  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'studentId' })
  student: User;
  @Column({ type: 'uuid', nullable: true }) consultantId: string | null;
  @ManyToOne(() => User, { onDelete: 'RESTRICT', nullable: true })
  @JoinColumn({ name: 'consultantId' })
  consultant: User | null;
  @Column({ type: 'int' }) revision: number;
  @Column({ type: 'uuid' }) assignedBy: string;
  @Column({ type: 'timestamptz' }) updatedAt: Date;
}
@Entity('consultant_assignment_events')
@Index('consultant_assignment_event_revision', ['studentId', 'revision'], {
  unique: true,
})
export class ConsultantAssignmentEvent {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ type: 'uuid' }) studentId: string;
  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'studentId' })
  student: User;
  @Column({ type: 'uuid', nullable: true }) previousConsultantId: string | null;
  @Column({ type: 'uuid', nullable: true }) consultantId: string | null;
  @Column({ type: 'uuid' }) actorId: string;
  @Column({ type: 'int' }) revision: number;
  @Column({ type: 'varchar', length: 1500 }) reason: string;
  @CreateDateColumn({ type: 'timestamptz', default: () => 'clock_timestamp()' })
  createdAt: Date;
}
