import {
  Body,
  Controller,
  Get,
  Post,
  Param,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
  Header,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { User } from '../users/entities/user.entity';
import {
  DocumentUploadGate,
  vaultUploadInterceptor,
} from '../documents/document-vault.controller';
import { WorkflowService } from './workflow.service';
class OwnerQuery {
  @IsOptional() @IsUUID('4') ownerId?: string;
}
class CreateRequest extends OwnerQuery {
  @IsString() @MaxLength(100) type: string;
  @IsOptional() @IsString() @MaxLength(1500) instructions?: string;
  @IsIn(['clean', 'confirmed']) condition: 'clean' | 'confirmed';
}
class LinkInput {
  @Matches(/^[a-f0-9]{64}$/) token: string;
}
class UploadInput extends LinkInput {
  @IsOptional() @IsIn(['true', 'false']) autoExtract?: string;
}
class CallbackInput {
  @Matches(/^\+[1-9]\d{7,14}$/) phone: string;
  @IsString() @Matches(/\S/) @MaxLength(120) preferredTime: string;
  @IsIn(['documents', 'eligibility', 'universities', 'financial', 'other'])
  category: string;
  @IsOptional() @IsString() @MaxLength(1000) message?: string;
  @IsBoolean() consent: boolean;
}
class CallbackStatus {
  @IsIn(['pending', 'contacted', 'resolved']) status: string;
  @IsInt() @Min(1) revision: number;
}
class ContextInput {
  @IsOptional() @IsUUID('4') programmeId?: string;
}
class PageQuery {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(1000) page?: number;
}
@Controller('document-workflow')
@UseGuards(JwtAuthGuard)
@Throttle({ default: { limit: 60, ttl: 60000 } })
export class WorkflowController {
  constructor(private readonly service: WorkflowService) {}
  @Header('Cache-Control', 'private, no-store') @Post('context') context(
    @CurrentUser() u: User,
    @Body() b: ContextInput,
  ) {
    return this.service.context(u, b.programmeId);
  }
  @Header('Cache-Control', 'private, no-store') @Get('contacts') contacts() {
    return this.service.contacts();
  }
  @Header('Cache-Control', 'private, no-store') @Get('requests') list(
    @CurrentUser() u: User,
    @Query() q: OwnerQuery,
  ) {
    return this.service.list(u, q.ownerId || u.id);
  }
  @Header('Cache-Control', 'private, no-store') @Post('requests') create(
    @CurrentUser() u: User,
    @Body() b: CreateRequest,
  ) {
    return this.service.create(
      u,
      b.ownerId || u.id,
      b.type,
      b.instructions,
      b.condition,
      u.role === 'student' ? 'student' : 'staff',
    );
  }
  @Header('Cache-Control', 'private, no-store')
  @Post('requests/:id/remind')
  remind(
    @CurrentUser() u: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() q: OwnerQuery,
  ) {
    return this.service.remind(u, q.ownerId || u.id, id);
  }
  @Header('Cache-Control', 'private, no-store')
  @Post('requests/:id/revoke')
  revoke(
    @CurrentUser() u: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() q: OwnerQuery,
  ) {
    return this.service.revoke(u, q.ownerId || u.id, id);
  }
  @Header('Cache-Control', 'private, no-store') @Post('links/inspect') inspect(
    @CurrentUser() u: User,
    @Body() b: LinkInput,
  ) {
    return this.service.inspect(u, b.token);
  }
  @Header('Cache-Control', 'private, no-store')
  @Post('links/upload')
  @UseInterceptors(DocumentUploadGate, vaultUploadInterceptor())
  upload(
    @CurrentUser() u: User,
    @Body() b: UploadInput,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return this.service.upload(u, b.token, file, b.autoExtract === 'true');
  }
  @Header('Cache-Control', 'private, no-store') @Get('history/:id') history(
    @CurrentUser() u: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() q: OwnerQuery,
  ) {
    return this.service.history(u, q.ownerId || u.id, id);
  }
  @Header('Cache-Control', 'private, no-store') @Post('callbacks') callback(
    @CurrentUser() u: User,
    @Body() b: CallbackInput,
  ) {
    return this.service.callback(u, b);
  }
  @Header('Cache-Control', 'private, no-store') @Get('callbacks') callbacks(
    @CurrentUser() u: User,
    @Query() q: PageQuery,
  ) {
    return this.service.callbacks(u, q.page);
  }
  @Header('Cache-Control', 'private, no-store')
  @Post('callbacks/:id/status')
  status(
    @CurrentUser() u: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() b: CallbackStatus,
  ) {
    return this.service.callbackStatus(u, id, b.status, b.revision);
  }
}
