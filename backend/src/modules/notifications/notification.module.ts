import {
  EmailNotificationOutbox,
  EmailNotificationAttempt,
} from './email-outbox.entity';
import { BusinessEmailService } from './business-email.service';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { InAppNotification } from './notification.entity';
import { NotificationService } from './notification.service';
import { NotificationController } from './notification.controller';
@Module({
  imports: [
    TypeOrmModule.forFeature([
      InAppNotification,
      EmailNotificationOutbox,
      EmailNotificationAttempt,
    ]),
  ],
  controllers: [NotificationController],
  providers: [NotificationService, BusinessEmailService],
})
export class NotificationModule {}
