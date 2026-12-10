import { EntityManager } from 'typeorm';
import { User } from '../users/entities/user.entity';
import { StudentConsultantAssignment } from '../consultants/consultant.entity';
import { InAppNotification } from './notification.entity';
export async function emitNotification(
  manager: EntityManager,
  userId: string,
  dedupeKey: string,
  type: string,
  title: string,
  body: string,
  href: string,
) {
  const user = await manager.getRepository(User).findOne({
    where: { id: userId, isActive: true },
    select: { id: true, notificationPreferences: true },
  });
  if (!user || user.notificationPreferences?.inApp === false) return;
  await manager
    .getRepository(InAppNotification)
    .createQueryBuilder()
    .insert()
    .values({ userId, dedupeKey, type, title, body, href, readAt: null })
    .orIgnore()
    .execute();
}
export async function notifyAssignedConsultant(
  manager: EntityManager,
  studentId: string,
  key: string,
  type: string,
  title: string,
  href: string,
) {
  const assigned = await manager
    .getRepository(StudentConsultantAssignment)
    .findOne({ where: { studentId } });
  if (assigned?.consultantId)
    await emitNotification(
      manager,
      assigned.consultantId,
      key,
      type,
      title,
      'An assigned student record has an update. Open the authorized workspace to view it.',
      href,
    );
}
