import {
  Controller,
  UseGuards,
  Get,
  Post,
  Patch,
  Param,
  Body,
  Query,
  Header,
  ParseUUIDPipe,
} from '@nestjs/common';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { User } from '../users/entities/user.entity';
import { ProgrammeApplicationService } from './programme-application.service';
import {
  CreateProgrammeApplicationDto,
  ManualApplicationDto,
  ChangeProgrammeStatusDto,
  AddApplicationTaskDto,
  CompleteApplicationTaskDto,
  AddCommunicationDto,
  RecordOfferDto,
  EventPageDto,
} from './programme-application.dto';
@Controller('programme-applications')
@UseGuards(JwtAuthGuard)
export class ProgrammeApplicationController {
  constructor(private readonly service: ProgrammeApplicationService) {}
  @Get() @Header('Cache-Control', 'no-store') list(@CurrentUser() user: User) {
    return this.service.list(user.id);
  }
  @Post() @Header('Cache-Control', 'no-store') create(
    @CurrentUser() user: User,
    @Body() body: CreateProgrammeApplicationDto,
  ) {
    return this.service.create(user.id, body.shortlistId);
  }
  @Post('manual') @Header('Cache-Control', 'no-store') manual(
    @CurrentUser() user: User,
    @Body() body: ManualApplicationDto,
  ) {
    return this.service.createManual(user, body);
  }
  @Get(':id') @Header('Cache-Control', 'no-store') detail(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.detail(user.id, id);
  }
  @Get(':id/events') @Header('Cache-Control', 'no-store') events(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: EventPageDto,
  ) {
    return this.service.events(user.id, id, query.page);
  }
  @Patch(':id/status') @Header('Cache-Control', 'no-store') status(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: ChangeProgrammeStatusDto,
  ) {
    return this.service.status(user.id, id, body);
  }
  @Post(':id/tasks') @Header('Cache-Control', 'no-store') task(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: AddApplicationTaskDto,
  ) {
    return this.service.task(user.id, id, body);
  }
  @Patch(':id/tasks/:taskId') @Header('Cache-Control', 'no-store') complete(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('taskId', ParseUUIDPipe) taskId: string,
    @Body() body: CompleteApplicationTaskDto,
  ) {
    return this.service.complete(user.id, id, taskId, body);
  }
  @Post(':id/communications')
  @Header('Cache-Control', 'no-store')
  communication(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: AddCommunicationDto,
  ) {
    return this.service.communication(user.id, id, body);
  }
  @Post(':id/offer') @Header('Cache-Control', 'no-store') offer(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: RecordOfferDto,
  ) {
    return this.service.offer(user.id, id, body);
  }
}
