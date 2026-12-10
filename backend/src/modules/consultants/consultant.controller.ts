import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
  Header,
  ParseUUIDPipe,
} from '@nestjs/common';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { User } from '../users/entities/user.entity';
import { DocumentReviewGuard } from '../documents/document-review.guard';
import { ConsultantService } from './consultant.service';
import {
  AssignConsultantDto,
  DirectoryQuery,
  ConsultantPageDto,
} from './consultant.dto';
import { ProgrammeApplicationService } from '../programme-applications/programme-application.service';
import {
  ChangeProgrammeStatusDto,
  AddApplicationTaskDto,
  CompleteApplicationTaskDto,
  AddCommunicationDto,
  RecordOfferDto,
} from '../programme-applications/programme-application.dto';
@Controller('consultants')
@UseGuards(JwtAuthGuard, DocumentReviewGuard)
export class ConsultantController {
  constructor(
    private readonly service: ConsultantService,
    private readonly applications: ProgrammeApplicationService,
  ) {}
  @Get('directory') @Header('Cache-Control', 'no-store') directory(
    @CurrentUser() user: User,
    @Query() q: DirectoryQuery,
  ) {
    return this.service.directory(user, q);
  }
  @Get('assignments') @Header('Cache-Control', 'no-store') list(
    @CurrentUser() user: User,
    @Query() q: ConsultantPageDto,
  ) {
    return this.service.list(user, q.page);
  }
  @Post('assignments') @Header('Cache-Control', 'no-store') assign(
    @CurrentUser() user: User,
    @Body() input: AssignConsultantDto,
  ) {
    return this.service.set(user, input);
  }
  @Get('assignments/:id') @Header('Cache-Control', 'no-store') current(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.current(user, id);
  }
  @Get('assignments/:id/history') @Header('Cache-Control', 'no-store') history(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() q: ConsultantPageDto,
  ) {
    return this.service.history(user, id, q.page);
  }
  @Get('students/:id') @Header('Cache-Control', 'no-store') workspace(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.workspace(user, id);
  }
  @Get('applications/:id') @Header('Cache-Control', 'no-store') detail(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.applications.detail(user.id, id, user);
  }
  @Get('applications/:id/events') @Header('Cache-Control', 'no-store') events(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() q: ConsultantPageDto,
  ) {
    return this.applications.events(user.id, id, q.page, user);
  }
  @Patch('applications/:id/status') @Header('Cache-Control', 'no-store') status(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() b: ChangeProgrammeStatusDto,
  ) {
    return this.applications.status(user.id, id, b, user);
  }
  @Post('applications/:id/tasks') @Header('Cache-Control', 'no-store') task(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() b: AddApplicationTaskDto,
  ) {
    return this.applications.task(user.id, id, b, user);
  }
  @Patch('applications/:id/tasks/:taskId')
  @Header('Cache-Control', 'no-store')
  complete(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('taskId', ParseUUIDPipe) taskId: string,
    @Body() b: CompleteApplicationTaskDto,
  ) {
    return this.applications.complete(user.id, id, taskId, b, user);
  }
  @Post('applications/:id/communications')
  @Header('Cache-Control', 'no-store')
  communication(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() b: AddCommunicationDto,
  ) {
    return this.applications.communication(user.id, id, b, user);
  }
  @Post('applications/:id/offer') @Header('Cache-Control', 'no-store') offer(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() b: RecordOfferDto,
  ) {
    return this.applications.offer(user.id, id, b, user);
  }
}

@Controller('my-consultant')
@UseGuards(JwtAuthGuard)
export class MyConsultantController {
  constructor(private readonly service: ConsultantService) {}
  @Get() @Header('Cache-Control', 'no-store') mine(@CurrentUser() user: User) {
    return this.service.mine(user);
  }
}
