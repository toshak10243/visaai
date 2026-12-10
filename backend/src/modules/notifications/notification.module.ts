import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { InAppNotification } from './notification.entity';
import { NotificationService } from './notification.service';
import { NotificationController } from './notification.controller';
@Module({
  imports: [TypeOrmModule.forFeature([InAppNotification])],
  controllers: [NotificationController],
  providers: [NotificationService],
})
export class NotificationModule {}
