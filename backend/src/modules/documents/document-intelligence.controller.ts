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
  Res,
  ParseIntPipe,
  ConflictException,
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
  IsBoolean,
  Equals,
} from 'class-validator';
import { Type } from 'class-transformer';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { User } from '../users/entities/user.entity';
import { DocumentIntelligenceService } from './document-intelligence.service';
import { DocumentFailureFilter } from './document-failure.filter';
import type { Response } from 'express';
export class IntelligenceHistoryDto {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(1000) page?: number;
}
export class AiConsentDto {
  @IsBoolean() @Equals(true) acknowledgeExternalProcessing: boolean;
}
export class AiSuggestionDto {
  @IsUUID('4') consentReference: string;
  @IsUUID('4') requestId: string;
}
export class IntelligenceLanguageDto {
  @IsOptional() @IsIn(['auto', 'en', 'hi']) language?: 'auto' | 'en' | 'hi';
}
export class IntelligenceReviewDto {
  @IsInt() @Min(0) revision: number;
  @IsIn([
    'DRAFT',
    'WITHDRAWN',
    'STUDENT_CONFIRMED',
    'REQUESTED',
    'HUMAN_REVIEWED',
    'CORRECTION_REQUIRED',
  ])
  action: string;
  @IsOptional()
  @IsIn([
    'passport',
    'academic',
    'degree',
    'english',
    'resume',
    'employment',
    'financial',
    'university',
    'immigration',
    'UNKNOWN',
  ])
  documentClassification?: string;
  @IsObject() corrections: Record<string, string | null>;
  @IsOptional() @IsObject() tableCorrections?: Record<string, string | null>;
  @IsOptional() @IsObject() resumeCorrections?: Record<string, unknown>;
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
  @Get(':id/extractions/:result/canonical')
  @Header('Cache-Control', 'no-store')
  async canonical(@CurrentUser() user:User,@Param('id',ParseUUIDPipe) id:string,@Param('result',ParseUUIDPipe) result:string) {
    const extraction=await this.intelligence.result(user,id,result);
    return {canonical:extraction.canonical,data:extraction.data,effective:extraction.effective};
  }
  @Get(':id/extractions/:result/confirmed')
  @Header('Cache-Control', 'no-store')
  async confirmed(@CurrentUser() user:User,@Param('id',ParseUUIDPipe) id:string,@Param('result',ParseUUIDPipe) result:string) {
    const extraction=await this.intelligence.result(user,id,result);
    if(!extraction.confirmedData) throw new ConflictException('Current confirmed extraction required');
    return {resultId:extraction.id,versionId:extraction.versionId,reviewRevision:extraction.revision,data:extraction.confirmedData};
  }
  @Get(':id/extractions/:result/page/:page')
  @Header('Cache-Control', 'no-store')
  async previewResultPage(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('result', ParseUUIDPipe) result: string,
    @Param('page', ParseIntPipe) page: number,
    @Res() response: Response,
  ) {
    const bytes = await this.intelligence.previewResultPage(
      user,
      id,
      result,
      page,
    );
    response
      .set({
        'Content-Type': 'image/png',
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
        'Content-Disposition': 'inline; filename="preview.png"',
      })
      .send(bytes);
  }
  @Get(':id/versions/:version/page/:page')
  @Header('Cache-Control', 'no-store')
  async previewPage(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('version', ParseUUIDPipe) version: string,
    @Param('page', ParseIntPipe) page: number,
    @Res() response: Response,
  ) {
    const bytes = await this.intelligence.previewPage(user, id, version, page);
    response
      .set({
        'Content-Type': 'image/png',
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
        'Content-Disposition': 'inline; filename="preview.png"',
      })
      .send(bytes);
  }
  @Post(':id/extract-with-language')
  @Header('Cache-Control', 'no-store')
  extractLanguage(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: IntelligenceLanguageDto,
  ) {
    return this.intelligence.enqueue(user.id, id, false, body?.language);
  }
  @Get(':id/ai-status') @Header('Cache-Control', 'no-store') aiStatus(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.intelligence.aiStatus(user, id);
  }
  @Post(':id/ai-consent') @Header('Cache-Control', 'no-store') aiConsent(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() _body: AiConsentDto,
  ) {
    return this.intelligence.aiConsent(user, id);
  }
  @Post(':id/ai-consent/revoke') @Header('Cache-Control', 'no-store') aiRevoke(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.intelligence.aiConsent(user, id, true);
  }
  @Get(':id/extractions/:result/ai-suggestions')
  @Header('Cache-Control', 'no-store')
  aiSuggestions(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('result', ParseUUIDPipe) result: string,
  ) {
    return this.intelligence.aiSuggestions(user, id, result);
  }
  @Post(':id/extractions/:result/ai-suggestions')
  @Header('Cache-Control', 'no-store')
  aiSuggest(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('result', ParseUUIDPipe) result: string,
    @Body() body: AiSuggestionDto,
  ) {
    return this.intelligence.aiSuggest(
      user,
      id,
      result,
      body.consentReference,
      body.requestId,
    );
  }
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
    @Body() body: IntelligenceLanguageDto,
  ) {
    return this.intelligence.enqueue(user.id, id, true, body?.language);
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
