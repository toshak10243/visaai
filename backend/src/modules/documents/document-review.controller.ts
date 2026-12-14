import { DocumentFailureFilter } from './document-failure.filter'
import { UseFilters } from '@nestjs/common'
import { fileResponseHeaders } from './document-vault.controller';
import {
  Controller,
  Get,
  Post,
  UseGuards,
  Header,
  Param,
  Query,
  Body,
  ParseUUIDPipe,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { User } from '../users/entities/user.entity';
import { DocumentReviewGuard } from './document-review.guard';
import { DocumentReviewService } from './document-review.service';
import { DocumentsService } from './documents.service';
import { ReviewDecisionDto, ReviewQueueDto } from './document-review.dto';

@UseFilters(DocumentFailureFilter)
@Controller('document-reviews')
@UseGuards(JwtAuthGuard, DocumentReviewGuard)
export class DocumentReviewController {
  constructor(
    private readonly reviews: DocumentReviewService,
    private readonly documents: DocumentsService,
  ) {}
  @Get()
  @Header('Cache-Control', 'no-store')
  queue(@CurrentUser() user: User, @Query() query: ReviewQueueDto) {
    return this.reviews.queue(user, query);
  }
  @Get(':id')
  @Header('Cache-Control', 'no-store')
  detail(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.reviews.detail(id, user);
  }
  @Get(':id/file') async file(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Res() response: Response,
  ) {
    const doc = await this.reviews.reviewable(id, user);
    const file = await this.documents.download(
      doc.userId,
      id,
      user.id,
      'consultant_download',
    );
    response.set(fileResponseHeaders(file.mime)).send(file.buffer);
  }
  @Post(':id/decision')
  @Header('Cache-Control', 'no-store')
  decide(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: ReviewDecisionDto,
  ) {
    return this.reviews.decide(id, user, input);
  }
}
