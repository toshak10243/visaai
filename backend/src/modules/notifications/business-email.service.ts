import {
  Injectable,
  OnModuleInit,
  OnModuleDestroy,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as nodemailer from 'nodemailer';
import { randomUUID } from 'crypto';
import { User } from '../users/entities/user.entity';
import {
  EmailNotificationOutbox,
  EmailNotificationAttempt,
} from './email-outbox.entity';
export function retryDelay(attempt: number) {
  return Math.min(60, 2 ** Math.max(0, attempt - 1)) * 60000;
}
export function emailErrorCode(error: unknown) {
  const value = error as { code?: string; responseCode?: number };
  if (value.code === 'EAUTH') return 'SMTP_AUTH';
  if (value.responseCode && value.responseCode >= 500) return 'SMTP_REJECTED';
  return 'SMTP_TEMPORARY';
}
@Injectable()
export class BusinessEmailService implements OnModuleInit, OnModuleDestroy {
  private timer: ReturnType<typeof setInterval> | undefined;
  private running = false;
  private readonly logger = new Logger(BusinessEmailService.name);
  constructor(
    @InjectRepository(EmailNotificationOutbox)
    private readonly outbox: Repository<EmailNotificationOutbox>,
    private readonly config: ConfigService,
  ) {}
  enabled() {
    return (
      String(this.config.get('BUSINESS_EMAIL_ENABLED', 'false')) === 'true'
    );
  }
  configured() {
    return ['MAIL_HOST', 'MAIL_USER', 'MAIL_PASS'].every((k) => {
      const v = this.config.get<string>(k);
      return !!v && !/your_|placeholder/.test(v);
    });
  }
  onModuleInit() {
    this.timer = setInterval(() => {
      void this.process().catch(() =>
        this.logger.error(
          'Business email worker failed; queued records remain available for retry.',
        ),
      );
    }, 15000);
    this.timer.unref();
  }
  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }
  async send(job: EmailNotificationOutbox, email: string) {
    if (!this.configured())
      throw new ServiceUnavailableException(
        'Business email SMTP configuration is incomplete',
      );
    const origin = new URL(
      this.config.get<string>('FRONTEND_URL', 'http://localhost:3000'),
    );
    if (
      !['https:', 'http:'].includes(origin.protocol) ||
      origin.username ||
      origin.password
    )
      throw new Error('Invalid frontend URL');
    if (
      this.config.get('NODE_ENV') === 'production' &&
      origin.protocol !== 'https:'
    )
      throw new Error('HTTPS frontend required for production emails');
    const link = new URL(job.href, origin);
    if (
      link.origin !== origin.origin ||
      !job.href.startsWith('/') ||
      job.href.startsWith('//')
    )
      throw new Error('Invalid workspace link');
    const secure = String(this.config.get('MAIL_SECURE', 'false')) === 'true';
    const transport = nodemailer.createTransport({
      host: this.config.get<string>('MAIL_HOST'),
      port: Number(this.config.get('MAIL_PORT', 587)),
      secure,
      requireTLS: !secure,
      connectionTimeout: 15000,
      greetingTimeout: 15000,
      socketTimeout: 20000,
      auth: {
        user: this.config.get<string>('MAIL_USER'),
        pass: this.config.get<string>('MAIL_PASS'),
      },
    });
    try {
      const result = await transport.sendMail({
        from: {
          name: this.config.get<string>('MAIL_FROM_NAME', 'DigiAbroad'),
          address:
            this.config.get<string>('MAIL_FROM_EMAIL') ||
            this.config.get<string>('MAIL_USER')!,
        },
        to: email,
        subject: job.title,
        text:
          job.body +
          '\n\nOpen your secure workspace: ' +
          link.href +
          '\n\nManage business email preferences in account settings.\nDigiAbroad - https://digiabroad.com/',
        messageId: '<' + job.id + '@notifications.abroados.local>',
      });
      if (!result.accepted?.length || result.rejected?.length)
        throw Object.assign(new Error('SMTP recipient not accepted'), {
          responseCode: 550,
        });
    } finally {
      transport.close();
    }
  }
  async process() {
    if (!this.enabled() || !this.configured() || this.running) return;
    this.running = true;
    try {
      await this.outbox.manager.query(
        'UPDATE email_notification_outbox SET status=\'failed\',"lastErrorCode"=\'LEASE_EXHAUSTED\',"claimToken"=NULL,"lockedAt"=NULL WHERE status=\'processing\' AND attempts>=5 AND "lockedAt"<now()-interval \'5 minutes\'',
      );
      for (let batch = 0; batch < 10; batch++) {
        const token = randomUUID();
        const result = await this.outbox.manager.query(
          `UPDATE email_notification_outbox SET status='processing',"lockedAt"=now(),"claimToken"=$1,attempts=attempts+1 WHERE id IN (SELECT id FROM email_notification_outbox WHERE attempts<5 AND ((status='pending' AND "nextAttemptAt"<=now()) OR (status='processing' AND "lockedAt"<now()-interval '5 minutes')) ORDER BY "createdAt" FOR UPDATE SKIP LOCKED LIMIT 1) RETURNING *`,
          [token],
        );
        const jobs: EmailNotificationOutbox[] = Array.isArray(result[0])
          ? result[0]
          : result;
        if (!jobs.length) break;
        const job = jobs[0];
        let outcome: 'accepted' | 'pending' | 'failed' | 'cancelled' =
            'accepted',
          code: string | null = null;
        try {
          const user = await this.outbox.manager.getRepository(User).findOne({
            where: { id: job.userId, isActive: true, isEmailVerified: true },
            select: { email: true, notificationPreferences: true },
          });
          if (!user || user.notificationPreferences?.email === false) {
            outcome = 'cancelled';
            code = 'RECIPIENT_DISABLED';
          } else if (
            /@(?:.*\.)?(?:invalid|test|local)$|@example\.(?:com|org|net)$/i.test(
              user.email,
            )
          ) {
            outcome = 'cancelled';
            code = 'TEST_RECIPIENT';
          } else await this.send(job, user.email);
        } catch (error) {
          code = emailErrorCode(error);
          outcome = job.attempts >= 5 ? 'failed' : 'pending';
        }
        await this.outbox.manager.transaction(async (manager) => {
          const changed = await manager
            .getRepository(EmailNotificationOutbox)
            .update(
              { id: job.id, claimToken: token },
              {
                status: outcome,
                claimToken: null,
                lockedAt: null,
                lastErrorCode: code,
                acceptedAt: outcome === 'accepted' ? new Date() : null,
                nextAttemptAt: new Date(Date.now() + retryDelay(job.attempts)),
              },
            );
          if (changed.affected)
            await manager.getRepository(EmailNotificationAttempt).save({
              outboxId: job.id,
              attempt: job.attempts,
              outcome: outcome === 'pending' ? 'retry' : outcome,
              errorCode: code,
            });
        });
      }
    } finally {
      this.running = false;
    }
  }
  async history(userId: string, page = 1) {
    const [items, total] = await this.outbox.findAndCount({
      where: { userId },
      select: {
        id: true,
        type: true,
        title: true,
        status: true,
        attempts: true,
        lastErrorCode: true,
        acceptedAt: true,
        createdAt: true,
        nextAttemptAt: true,
      },
      order: { createdAt: 'DESC', id: 'DESC' },
      skip: (page - 1) * 20,
      take: 20,
    });
    return {
      items,
      total,
      page,
      pageSize: 20,
      enabled: this.enabled(),
      configured: this.configured(),
      notice:
        'Accepted means the SMTP server accepted the email; inbox delivery is not confirmed.',
    };
  }
}
