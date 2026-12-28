import { Body, Controller, Get, Header, Module, Param, ParseUUIDPipe, Patch, Post, Put, UseGuards } from '@nestjs/common'
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard'
import { CurrentUser } from '../../common/decorators/current-user.decorator'
import { User } from '../users/entities/user.entity'
import { AddPartnerDto, ChooseRouteDto, SetPartnerActiveDto } from './study-route.dto'
import { StudyRouteService } from './study-route.service'

// Role checks live in the service so they are covered by the same unit tests.
@Controller('study-route')
@UseGuards(JwtAuthGuard)
export class StudyRouteController {
  constructor(private readonly service: StudyRouteService) {}
  @Get() @Header('Cache-Control', 'no-store') overview(@CurrentUser() user: User) {
    return this.service.overview(user)
  }
  @Put() @Header('Cache-Control', 'no-store') choose(@CurrentUser() user: User, @Body() body: ChooseRouteDto) {
    return this.service.choose(user, body)
  }
  @Post('partners') @Header('Cache-Control', 'no-store') add(@CurrentUser() user: User, @Body() body: AddPartnerDto) {
    return this.service.addPartner(user, body)
  }
  @Patch('partners/:id') @Header('Cache-Control', 'no-store') active(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: SetPartnerActiveDto,
  ) {
    return this.service.setActive(user, id, body.active)
  }
}

@Module({ controllers: [StudyRouteController], providers: [StudyRouteService] })
export class StudyRouteModule {}
