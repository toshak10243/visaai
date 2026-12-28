import { EmailNotificationOutbox } from './email-outbox.entity';
import { EntityManager } from 'typeorm';
import { User, UserRole } from '../users/entities/user.entity';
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
  if (!user) return;
  if (user.notificationPreferences?.email !== false)
    await manager
      .getRepository(EmailNotificationOutbox)
      .createQueryBuilder()
      .insert()
      .values({
        userId,
        dedupeKey,
        type,
        title,
        body,
        href,
        status: 'pending',
        attempts: 0,
        nextAttemptAt: new Date(),
        lockedAt: null,
        claimToken: null,
        lastErrorCode: null,
        acceptedAt: null,
      })
      .orIgnore()
      .execute();
  if (user.notificationPreferences?.inApp === false) return;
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

/** New enquiries and requests have no assignee yet, so every active admin is told. */
export async function notifyAdmins(
  manager: EntityManager,
  key: string,
  title: string,
  href: string,
) {
  const admins = await manager
    .getRepository(User)
    .find({ where: { role: UserRole.ADMIN, isActive: true }, select: { id: true } });
  for (const admin of admins)
    await emitNotification(
      manager,
      admin.id,
      key,
      'application',
      title,
      'Open the DigiAbroad workspace to view it.',
      href,
    );
}
