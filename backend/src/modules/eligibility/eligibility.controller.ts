import {
  Controller,
  Get,
  Post,
  Param,
  Query,
  Body,
  UseGuards,
  ParseUUIDPipe,
  Header,
} from '@nestjs/common';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { User } from '../users/entities/user.entity';
import { DocumentReviewGuard } from '../documents/document-review.guard';
import { EligibilityService } from './eligibility.service';
import {
  AssessmentDto,
  CreateRuleSetDto,
  PublishRuleDto,
  RuleQueryDto,
} from './eligibility.dto';

@Controller('eligibility')
@UseGuards(JwtAuthGuard)
export class EligibilityController {
  constructor(private readonly service: EligibilityService) {}
  @Get('rules') @Header('Cache-Control', 'no-store') rules(
    @Query() query: RuleQueryDto,
  ) {
    return this.service.list(query);
  }
  @Get('rule-management')
  @UseGuards(DocumentReviewGuard)
  @Header('Cache-Control', 'no-store')
  manage(@Query() query: RuleQueryDto) {
    return this.service.list(query, true);
  }
  @Post('rules')
  @UseGuards(DocumentReviewGuard)
  @Header('Cache-Control', 'no-store')
  create(@CurrentUser() user: User, @Body() input: CreateRuleSetDto) {
    return this.service.create(user, input);
  }
  @Post('rules/:id/publish')
  @UseGuards(DocumentReviewGuard)
  @Header('Cache-Control', 'no-store')
  publish(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: PublishRuleDto,
  ) {
    return this.service.publish(user, id, input.sourcesVerified);
  }
  @Post('rules/:id/retire')
  @UseGuards(DocumentReviewGuard)
  @Header('Cache-Control', 'no-store')
  retire(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.retire(user, id);
  }
  @Post('assessments') @Header('Cache-Control', 'no-store') assess(
    @CurrentUser() user: User,
    @Body() input: AssessmentDto,
  ) {
    return this.service.assess(user.id, input);
  }
  @Get('assessments') @Header('Cache-Control', 'no-store') history(
    @CurrentUser() user: User,
  ) {
    return this.service.history(user.id);
  }
}
