import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  Post,
  Put,
  UseGuards,
  HttpCode,
} from '@nestjs/common';
import { IsArray, IsInt, Max, Min, ArrayMaxSize } from 'class-validator';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { User } from '../users/entities/user.entity';
import { PortfolioService } from './portfolio.service';
export class PortfolioSaveDto {
  @IsInt() @Min(0) revision: number;
  @IsInt() @Min(1) @Max(8) step: number;
  @IsArray() @ArrayMaxSize(50) records: unknown[];
}
export class PortfolioCompleteDto {
  @IsInt() @Min(0) revision: number;
}
@Controller('profiles/portfolio')
@UseGuards(JwtAuthGuard)
export class PortfolioController {
  constructor(private readonly portfolio: PortfolioService) {}
  @Get() @Header('Cache-Control', 'no-store') get(@CurrentUser() user: User) {
    return this.portfolio.get(user.id);
  }
  @Put(':section') @Header('Cache-Control', 'no-store') save(
    @CurrentUser() user: User,
    @Param('section') section: string,
    @Body() body: PortfolioSaveDto,
  ) {
    return this.portfolio.save(user.id, section, body);
  }
  @Post('complete') @HttpCode(200) complete(
    @CurrentUser() user: User,
    @Body() body: PortfolioCompleteDto,
  ) {
    return this.portfolio.complete(user.id, body.revision);
  }
}
