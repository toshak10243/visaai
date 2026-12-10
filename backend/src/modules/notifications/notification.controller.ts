import {
  Controller,
  Get,
  Patch,
  Param,
  Query,
  UseGuards,
  Header,
  ParseUUIDPipe,
} from '@nestjs/common';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { User } from '../users/entities/user.entity';
import { ConsultantPageDto } from '../consultants/consultant.dto';
import { NotificationService } from './notification.service';
@Controller('notifications')
@UseGuards(JwtAuthGuard)
export class NotificationController {
  constructor(private readonly service: NotificationService) {}
  @Get() @Header('Cache-Control', 'no-store') list(
    @CurrentUser() user: User,
    @Query() q: ConsultantPageDto,
  ) {
    return this.service.list(user.id, q.page);
  }
  @Patch('read-all') @Header('Cache-Control', 'no-store') all(
    @CurrentUser() user: User,
  ) {
    return this.service.readAll(user.id);
  }
  @Patch(':id/read') @Header('Cache-Control', 'no-store') read(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.read(user.id, id);
  }
}
