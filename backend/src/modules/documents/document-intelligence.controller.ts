import {
  Body,
  Controller,
  Get,
  Post,
  Param,
  ParseUUIDPipe,
  UseGuards,
  UseFilters,
  Header,
  Query,
} from '@nestjs/common';
import {
  IsInt,
  Min,
  IsIn,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
  IsUUID,
  Max,
} from 'class-validator';
import { Type } from 'class-transformer';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { User } from '../users/entities/user.entity';
import { DocumentIntelligenceService } from './document-intelligence.service';
import { DocumentFailureFilter } from './document-failure.filter';
export class IntelligenceHistoryDto {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(1000) page?: number;
}
export class IntelligenceReviewDto {
  @IsInt() @Min(0) revision: number;
  @IsIn([
    'DRAFT',
    'STUDENT_CONFIRMED',
    'REQUESTED',
    'HUMAN_REVIEWED',
    'CORRECTION_REQUIRED',
  ])
  action: string;
  @IsObject() corrections: Record<string, string | null>;
  @IsOptional() @IsObject() tableCorrections?: Record<string, string | null>;
  @IsOptional() @IsString() @MaxLength(3000) note?: string;
}
export class IntelligenceReconcileDto {
  @IsInt() @Min(0) profileRevision: number;
  @IsInt() @Min(0) reviewRevision: number;
  @IsIn(['education', 'language', 'experience']) section: string;
  @IsUUID('4') recordId: string;
  @IsString() @MaxLength(80) fieldKey: string;
}
@UseFilters(DocumentFailureFilter)
@UseGuards(JwtAuthGuard)
@Controller('documents')
export class DocumentIntelligenceController {
  constructor(private readonly intelligence: DocumentIntelligenceService) {}
  @Get('processing-capabilities')
  @Header('Cache-Control', 'no-store')
  capabilities() {
    return this.intelligence.capabilities();
  }
  @Get(':id/processing') @Header('Cache-Control', 'no-store') jobs(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.intelligence.jobs(user.id, id);
  }
  @Get(':id/extractions') @Header('Cache-Control', 'no-store') history(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() q: IntelligenceHistoryDto,
  ) {
    return this.intelligence.history(user, id, q.page);
  }
  @Post(':id/reprocess') @Header('Cache-Control', 'no-store') reprocess(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.intelligence.enqueue(user.id, id, true);
  }
  @Post(':id/processing/:job/cancel')
  @Header('Cache-Control', 'no-store')
  cancel(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('job', ParseUUIDPipe) job: string,
  ) {
    return this.intelligence.cancel(user.id, id, job);
  }
  @Get(':id/extractions/:result') @Header('Cache-Control', 'no-store') result(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('result', ParseUUIDPipe) result: string,
  ) {
    return this.intelligence.result(user, id, result);
  }
  @Get(':id/extractions/:result/reviews')
  @Header('Cache-Control', 'no-store')
  reviewHistory(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('result', ParseUUIDPipe) result: string,
    @Query() q: IntelligenceHistoryDto,
  ) {
    return this.intelligence.reviewHistory(user, id, result, q.page);
  }
  @Post(':id/extractions/:result/review')
  @Header('Cache-Control', 'no-store')
  review(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('result', ParseUUIDPipe) result: string,
    @Body() body: IntelligenceReviewDto,
  ) {
    return this.intelligence.review(user, id, result, body);
  }
  @Post(':id/extractions/:result/reconcile')
  @Header('Cache-Control', 'no-store')
  reconcile(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('result', ParseUUIDPipe) result: string,
    @Body() body: IntelligenceReconcileDto,
  ) {
    return this.intelligence.reconcile(user, id, result, body);
  }
}
