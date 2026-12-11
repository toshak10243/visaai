import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  Module,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { User } from '../users/entities/user.entity';
import { StudentProfile } from '../profiles/entities/profile.entity';
import { InterviewSession } from './interview.entity';
import { InterviewService } from './interview.service';
import { AnswerInterviewDto, StartInterviewDto } from './interview.dto';
@Controller('interviews')
@UseGuards(JwtAuthGuard)
class InterviewController {
  constructor(private readonly service: InterviewService) {}
  @Get('capabilities') @Header('Cache-Control', 'no-store') capabilities() {
    return this.service.capabilities();
  }
  @Get() @Header('Cache-Control', 'no-store') list(@CurrentUser() user: User) {
    return this.service.list(user.id);
  }
  @Post()
  @Header('Cache-Control', 'no-store')
  @Throttle({ default: { limit: 6, ttl: 60000 } })
  start(@CurrentUser() user: User, @Body() body: StartInterviewDto) {
    return this.service.start(user, body);
  }
  @Get(':id') @Header('Cache-Control', 'no-store') get(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.get(user.id, id);
  }
  @Post(':id/answers')
  @Header('Cache-Control', 'no-store')
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  answer(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: AnswerInterviewDto,
  ) {
    return this.service.answer(user.id, id, body);
  }
  @Post(':id/end') @Header('Cache-Control', 'no-store') end(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.end(user.id, id);
  }
  @Delete(':id') @Header('Cache-Control', 'no-store') remove(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.remove(user.id, id);
  }
}
@Module({
  imports: [TypeOrmModule.forFeature([InterviewSession, StudentProfile])],
  controllers: [InterviewController],
  providers: [InterviewService],
})
export class InterviewModule {}
