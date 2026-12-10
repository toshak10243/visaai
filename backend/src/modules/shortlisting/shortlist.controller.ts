import {
  Controller,
  Get,
  Post,
  Delete,
  Query,
  Body,
  Param,
  ParseUUIDPipe,
  UseGuards,
  Header,
} from '@nestjs/common';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { User } from '../users/entities/user.entity';
import { ShortlistService } from './shortlist.service';
import {
  CatalogueQuery,
  SaveProgrammeDto,
  CompareProgrammesDto,
} from './shortlist.dto';
@Controller('shortlisting')
@UseGuards(JwtAuthGuard)
export class ShortlistController {
  constructor(private readonly service: ShortlistService) {}
  @Get('catalogue') @Header('Cache-Control', 'no-store') catalogue(
    @CurrentUser() user: User,
    @Query() query: CatalogueQuery,
  ) {
    return this.service.catalogue(user.id, query);
  }
  @Get('saved') @Header('Cache-Control', 'no-store') list(
    @CurrentUser() user: User,
  ) {
    return this.service.list(user.id);
  }
  @Post('saved') @Header('Cache-Control', 'no-store') save(
    @CurrentUser() user: User,
    @Body() body: SaveProgrammeDto,
  ) {
    return this.service.save(user.id, body.ruleSetId);
  }
  @Delete('saved/:id') @Header('Cache-Control', 'no-store') remove(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.remove(user.id, id);
  }
  @Post('compare') @Header('Cache-Control', 'no-store') compare(
    @CurrentUser() user: User,
    @Body() body: CompareProgrammesDto,
  ) {
    return this.service.list(user.id, body.ids);
  }
}
