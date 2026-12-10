import {
  Injectable,
  NotFoundException,
  OnModuleInit,
  OnModuleDestroy,
  Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { InAppNotification } from './notification.entity';
import {
  ProgrammeApplication,
  ProgrammeApplicationTask,
} from '../programme-applications/programme-application.entity';
import { emitNotification } from './notification-events';
@Injectable()
export class NotificationService implements OnModuleInit, OnModuleDestroy {
  private timer: ReturnType<typeof setInterval> | undefined;
  private scanning = false;
  private readonly logger = new Logger(NotificationService.name);
  constructor(
    @InjectRepository(InAppNotification)
    private readonly notifications: Repository<InAppNotification>,
  ) {}
  onModuleInit() {
    this.timer = setInterval(() => {
      void this.scan().catch(() =>
        this.logger.error(
          'Deadline notification scan failed; it will retry on the next interval.',
        ),
      );
    }, 60000);
    this.timer.unref();
    void this.scan().catch(() =>
      this.logger.error('Initial deadline notification scan failed.'),
    );
  }
  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }
  async list(userId: string, page = 1) {
    const [items, total] = await this.notifications.findAndCount({
      where: { userId },
      order: { createdAt: 'DESC', id: 'DESC' },
      skip: (page - 1) * 20,
      take: 20,
    });
    const unread = await this.notifications.count({
      where: { userId, readAt: IsNull() },
    });
    return {
      items: items.map(({ dedupeKey: _key, user: _user, ...item }) => item),
      total,
      unread,
      page,
      pageSize: 20,
    };
  }
  async read(userId: string, id: string) {
    const result = await this.notifications
      .createQueryBuilder()
      .update()
      .set({ readAt: () => 'COALESCE("readAt",now())' })
      .where('id = :id AND "userId" = :userId', { id, userId })
      .execute();
    if (!result.affected) throw new NotFoundException('Notification not found');
    return { read: true };
  }
  async readAll(userId: string) {
    await this.notifications.update(
      { userId, readAt: IsNull() },
      { readAt: new Date() },
    );
    return { read: true };
  }
  async scan() {
    if (this.scanning) return;
    this.scanning = true;
    try {
      const day = new Date().toISOString().slice(0, 10),
        until = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10);
      let cursor = '';
      for (;;) {
        const q = this.notifications.manager
          .getRepository(ProgrammeApplicationTask)
          .createQueryBuilder('t')
          .innerJoinAndSelect('t.application', 'a')
          .where('t.completed = false')
          .andWhere('t."dueDate" >= :day AND t."dueDate" <= :until', {
            day,
            until,
          })
          .andWhere("a.status NOT IN ('rejected','withdrawn')");
        if (cursor) q.andWhere('t.id > :cursor', { cursor });
        const batch = await q.orderBy('t.id', 'ASC').take(200).getMany();
        for (const task of batch)
          await emitNotification(
            this.notifications.manager,
            task.application.userId,
            'deadline:' + task.id + ':' + task.dueDate,
            'deadline',
            'Application deadline approaching',
            'A pending application item is due within three days. Check the recorded date and next steps.',
            '/applications',
          );
        if (batch.length < 200) break;
        cursor = batch[batch.length - 1].id;
      }
      cursor = '';
      for (;;) {
        const q = this.notifications.manager
          .getRepository(ProgrammeApplication)
          .createQueryBuilder('a')
          .where("a.status = 'offer_received'")
          .andWhere(
            "a.offer ->> 'acceptanceDeadline' >= :day AND a.offer ->> 'acceptanceDeadline' <= :until",
            { day, until },
          );
        if (cursor) q.andWhere('a.id > :cursor', { cursor });
        const batch = await q.orderBy('a.id', 'ASC').take(200).getMany();
        for (const app of batch)
          await emitNotification(
            this.notifications.manager,
            app.userId,
            'offer-deadline:' + app.id + ':' + app.offer!.acceptanceDeadline,
            'deadline',
            'Recorded offer deadline approaching',
            'The acceptance deadline recorded for an offer is within three days. Confirm the actual deadline with the university.',
            '/applications',
          );
        if (batch.length < 200) break;
        cursor = batch[batch.length - 1].id;
      }
    } finally {
      this.scanning = false;
    }
  }
}
