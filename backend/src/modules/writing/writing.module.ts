import { Body, Controller, Get, Header, Module, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common'
import { CurrentUser } from '../../common/decorators/current-user.decorator'
import { User } from '../users/entities/user.entity'
import { CreateWritingDto, ReviewWritingDto, SaveWritingDto, SubmitWritingDto } from './writing.dto'
import { WritingService } from './writing.service'

// Login is required by the application-wide guard.
@Controller('writing')
export class WritingController {
  constructor(private readonly service: WritingService) {}
  @Get() @Header('Cache-Control', 'no-store') list(@CurrentUser() user: User) {
    return this.service.list(user)
  }
  @Post() @Header('Cache-Control', 'no-store') create(@CurrentUser() user: User, @Body() body: CreateWritingDto) {
    return this.service.create(user, body)
  }
  @Put(':id') @Header('Cache-Control', 'no-store') save(
    @CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string, @Body() body: SaveWritingDto,
  ) {
    return this.service.save(user, id, body)
  }
  @Post(':id/submit') @Header('Cache-Control', 'no-store') submit(
    @CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string, @Body() body: SubmitWritingDto,
  ) {
    return this.service.submit(user, id, body.revision)
  }
  @Post(':id/review') @Header('Cache-Control', 'no-store') review(
    @CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string, @Body() body: ReviewWritingDto,
  ) {
    return this.service.review(user, id, body)
  }
}

@Module({ controllers: [WritingController], providers: [WritingService] })
export class WritingModule {}
