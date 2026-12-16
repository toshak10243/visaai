import {
  Body,
  Controller,
  Get,
  Header,
  Module,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
} from 'class-validator';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { User } from '../users/entities/user.entity';
import { DocumentsModule } from '../documents/documents.module';
import { PrivateFileSecurity } from '../documents/private-file-security';
import { VisaService } from './visa.service';
import type { RuleBundle, VisaDraft } from './visa.model';
class DraftBody {
  @IsObject() draft: VisaDraft;
}
class UpdateBody extends DraftBody {
  @IsInt() @Min(1) revision: number;
}
class RunBody {
  @IsInt() @Min(1) revision: number;
}
class RulesBody {
  @IsObject() definition: RuleBundle;
}
class PreviewBody extends RulesBody {
  @IsObject() draft: VisaDraft;
}
class RuleStateBody {
  @IsIn(['published', 'archived']) state: string;
  @IsBoolean() sourcesReviewed: boolean;
  @IsString() @MaxLength(1500) note: string;
}
class ReviewBody {
  @IsString() @MaxLength(3000) note: string;
}
class ContextQuery {
  @IsOptional() @IsUUID() programmeId?: string;
}
class StudentQuery {
  @IsOptional() @IsUUID() studentId?: string;
}
@Controller('visa-preparation')
@UseGuards(JwtAuthGuard)
class VisaController {
  constructor(private readonly service: VisaService) {}
  @Get('context') @Header('Cache-Control', 'private, no-store') context(
    @CurrentUser() u: User,
    @Query() q: ContextQuery,
  ) {
    return this.service.context(u, q.programmeId);
  }
  @Get('rules') @Header('Cache-Control', 'private, no-store') rules(
    @CurrentUser() u: User,
  ) {
    return this.service.rules(u);
  }
  @Get('management/rules')
  @Header('Cache-Control', 'private, no-store')
  management(@CurrentUser() u: User) {
    return this.service.rules(u, true);
  }
  @Post('management/rules')
  @Header('Cache-Control', 'private, no-store')
  draftRule(@CurrentUser() u: User, @Body() b: RulesBody) {
    return this.service.ruleDraft(u, b.definition);
  }
  @Post('management/preview')
  @Header('Cache-Control', 'private, no-store')
  preview(@CurrentUser() u: User, @Body() b: PreviewBody) {
    return this.service.preview(u, b.definition, b.draft);
  }
  @Put('management/rules/:id/state')
  @Header('Cache-Control', 'private, no-store')
  ruleState(
    @CurrentUser() u: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() b: RuleStateBody,
  ) {
    return this.service.ruleState(u, id, b.state, b.sourcesReviewed, b.note);
  }
  @Get('cases') @Header('Cache-Control', 'private, no-store') list(
    @CurrentUser() u: User,
    @Query() q: StudentQuery,
  ) {
    return this.service.list(u, q.studentId);
  }
  @Post('cases') @Header('Cache-Control', 'private, no-store') create(
    @CurrentUser() u: User,
    @Body() b: DraftBody,
  ) {
    return this.service.create(u, b.draft);
  }
  @Get('cases/:id') @Header('Cache-Control', 'private, no-store') get(
    @CurrentUser() u: User,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.case(u, id);
  }
  @Put('cases/:id') @Header('Cache-Control', 'private, no-store') update(
    @CurrentUser() u: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() b: UpdateBody,
  ) {
    return this.service.update(u, id, b.revision, b.draft);
  }
  @Post('cases/:id/assess') @Header('Cache-Control', 'private, no-store') run(
    @CurrentUser() u: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() b: RunBody,
  ) {
    return this.service.run(u, id, b.revision);
  }
  @Get('cases/:id/history')
  @Header('Cache-Control', 'private, no-store')
  history(@CurrentUser() u: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.history(u, id);
  }
  @Get('snapshots/:id') @Header('Cache-Control', 'private, no-store') snapshot(
    @CurrentUser() u: User,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.snapshot(u, id);
  }
  @Get('snapshots/:id/report')
  @Header('Cache-Control', 'private, no-store')
  report(@CurrentUser() u: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.report(u, id);
  }
  @Post('snapshots/:id/reviews')
  @Header('Cache-Control', 'private, no-store')
  review(
    @CurrentUser() u: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() b: ReviewBody,
  ) {
    return this.service.review(u, id, b.note);
  }
}
@Module({
  imports: [DocumentsModule],
  controllers: [VisaController],
  providers: [VisaService, PrivateFileSecurity],
})
export class VisaModule {}
