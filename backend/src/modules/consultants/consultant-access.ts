import { NotFoundException } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { User, UserRole } from '../users/entities/user.entity';
import { StudentConsultantAssignment } from './consultant.entity';
export async function assertConsultantAccess(
  manager: EntityManager,
  actor: User,
  studentId: string,
  lock = false,
) {
  if (actor.id === studentId)
    throw new NotFoundException('Assigned student record not found');
  if (actor.role === UserRole.ADMIN) return;
  if (actor.role !== UserRole.CONSULTANT)
    throw new NotFoundException('Assigned student record not found');
  const student = await manager.getRepository(User).findOne({
    where: { id: studentId, role: UserRole.STUDENT, isActive: true },
    select: { id: true },
  });
  if (!student)
    throw new NotFoundException('Assigned student record not found');
  const assignment = await manager
    .getRepository(StudentConsultantAssignment)
    .findOne({
      where: { studentId, consultantId: actor.id },
      ...(lock ? { lock: { mode: 'pessimistic_read' as const } } : {}),
    });
  if (!assignment)
    throw new NotFoundException('Assigned student record not found');
}
