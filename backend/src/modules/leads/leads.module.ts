import { Body, Controller, Delete, Get, Header, Module, Param, ParseUUIDPipe, Patch, Post, UseGuards } from '@nestjs/common'
import { Throttle } from '@nestjs/throttler'
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard'
import { Public } from '../../common/decorators/public.decorator'
import { CurrentUser } from '../../common/decorators/current-user.decorator'
import { User } from '../users/entities/user.entity'
import { AddNoteDto, EnquiryDto, StaffLeadDto, UpdateLeadDto } from './leads.dto'
import { LeadsService } from './leads.service'

// The only endpoint without login, so it has a much tighter rate limit.
// Every route needs login by default, so the public form must say it is public.
@Public()
@Controller('enquiries')
export class EnquiryController {
  constructor(private readonly service: LeadsService) {}
  @Post() @Throttle({ default: { limit: 5, ttl: 60000 } }) enquire(@Body() body: EnquiryDto) {
    return this.service.enquire(body)
  }
}

@Controller('leads')
@UseGuards(JwtAuthGuard)
export class LeadsController {
  constructor(private readonly service: LeadsService) {}
  @Get() @Header('Cache-Control', 'no-store') list(@CurrentUser() user: User) {
    return this.service.list(user)
  }
  @Post() @Header('Cache-Control', 'no-store') add(@CurrentUser() user: User, @Body() body: StaffLeadDto) {
    return this.service.addByStaff(user, body)
  }
  @Patch(':id') @Header('Cache-Control', 'no-store') update(
    @CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string, @Body() body: UpdateLeadDto,
  ) {
    return this.service.update(user, id, body)
  }
  @Post(':id/notes') @Header('Cache-Control', 'no-store') note(
    @CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string, @Body() body: AddNoteDto,
  ) {
    return this.service.addNote(user, id, body)
  }
  @Delete(':id') @Header('Cache-Control', 'no-store') remove(
    @CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.remove(user, id)
  }
}

@Module({ controllers: [EnquiryController, LeadsController], providers: [LeadsService] })
export class LeadsModule {}
