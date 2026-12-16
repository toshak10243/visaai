import { DocumentFailureFilter } from './document-failure.filter';
import { UseFilters } from '@nestjs/common';
import {
  Body,
  Controller,
  Get,
  Post,
  Delete,
  Param,
  Query,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  Res,
  Header,
  ParseUUIDPipe,
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  HttpException,
  ForbiddenException,
} from '@nestjs/common';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';
import { finalize } from 'rxjs';
import { DataSource } from 'typeorm';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import type { Response } from 'express';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { User } from '../users/entities/user.entity';
import { DocumentVaultService } from './document-vault.service';
export class VaultUploadDto {
  @IsString() @MaxLength(100) documentType: string;
  @IsOptional() @IsString() @MaxLength(150) title?: string;
  @IsOptional() @IsUUID('4') uploadId?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) expectedRevision?: number;
  @IsOptional()
  @IsIn(['education', 'language', 'experience'])
  associationKind?: string;
  @IsOptional() @IsUUID('4') associationId?: string;
  @IsOptional() @IsIn(['true', 'false']) autoExtract?: string;
}
export class VaultQueryDto {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(10000) page?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(50) limit?: number;
  @IsOptional() @IsString() @MaxLength(100) search?: string;
  @IsOptional() @IsString() @MaxLength(100) type?: string;
  @IsOptional()
  @IsIn([
    'QUARANTINED',
    'SCANNING',
    'READY',
    'REJECTED',
    'SCAN_FAILED',
    'LEGACY',
  ])
  state?: string;
  @IsOptional() @IsIn(['newest', 'oldest']) sort?: string;
}
export class VaultDeleteDto {
  @IsInt() @Min(0) revision: number;
}
export class ChecklistPreferenceDto {
  @IsIn(['applicable', 'not_applicable', 'unavailable']) disposition: string;
}
@Injectable()
export class DocumentUploadGate implements NestInterceptor {
  private active = 0;
  constructor(private readonly db: DataSource) {}
  async intercept(context: ExecutionContext, next: CallHandler) {
    if (this.active >= 2)
      throw new HttpException('Upload capacity busy; retry shortly', 429);
    const identity = context.switchToHttp().getRequest().user;
    if (identity?.role !== 'student')
      throw new ForbiddenException('A student account is required');
    const owner = identity.id;
    const [budget] = await this.db.query(
      "INSERT INTO auth_rate_windows(key,count,reset_at)VALUES($1,1,now()+interval '60 seconds')ON CONFLICT(key)DO UPDATE SET count=CASE WHEN auth_rate_windows.reset_at<=now() THEN 1 ELSE auth_rate_windows.count+1 END,reset_at=CASE WHEN auth_rate_windows.reset_at<=now() THEN now()+interval '60 seconds' ELSE auth_rate_windows.reset_at END RETURNING count",
      ['vault-upload:' + owner],
    );
    if (budget.count > 10)
      throw new HttpException('Upload limit reached; retry in a minute', 429);
    if (this.active >= 2)
      throw new HttpException('Upload capacity busy; retry shortly', 429);
    this.active++;
    return next.handle().pipe(finalize(() => this.active--));
  }
}
export const vaultUploadInterceptor = () =>
  FileInterceptor('file', {
    storage: memoryStorage(),
    limits: {
      fileSize: Math.min(
        Number(process.env.DOCUMENT_MAX_BYTES) || 25 * 1024 * 1024,
        25 * 1024 * 1024,
      ),
      files: 1,
      fields: 8,
    },
  });
export const fileResponseHeaders = (mime: string, name = 'document') => ({
  'Content-Type': mime,
  'Content-Disposition': `attachment; filename="document"; filename*=UTF-8''${encodeURIComponent(name)}`,
  'Cache-Control': 'private, no-store',
  'X-Content-Type-Options': 'nosniff',
  'Content-Security-Policy': "default-src 'none'; sandbox",
  'Referrer-Policy': 'no-referrer',
});
export class VersionCursorDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1000000)
  before?: number;
}
@UseFilters(DocumentFailureFilter)
@Controller('documents')
@UseGuards(JwtAuthGuard)
export class DocumentVaultController {
  constructor(private readonly vault: DocumentVaultService) {}
  @Get('library') @Header('Cache-Control', 'no-store') list(
    @CurrentUser() user: User,
    @Query() q: VaultQueryDto,
  ) {
    return this.vault.list(user.id, q);
  }
  @Get('vault-summary') @Header('Cache-Control', 'no-store') summary(
    @CurrentUser() user: User,
  ) {
    return this.vault.summary(user.id);
  }
  @Get('types') @Header('Cache-Control', 'private, max-age=300') types() {
    return this.vault.types();
  }
  @Get('planning-checklist') @Header('Cache-Control', 'no-store') checklist(
    @CurrentUser() user: User,
  ) {
    return this.vault.checklist(user.id);
  }
  @Post('planning-checklist/:type') preference(
    @CurrentUser() user: User,
    @Param('type') type: string,
    @Body() b: ChecklistPreferenceDto,
  ) {
    return this.vault.checklistPreference(user.id, type, b.disposition);
  }
  @Get('profile-associations')
  @Header('Cache-Control', 'no-store')
  associations(@CurrentUser() user: User) {
    return this.vault.associations(user.id);
  }
  @Get(':id/versions') @Header('Cache-Control', 'no-store') versions(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() q: VersionCursorDto,
  ) {
    return this.vault.versions(user.id, id, q.before);
  }
  @Get(':id/versions/:version/preview') async preview(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('version', ParseUUIDPipe) version: string,
    @Res() res: Response,
  ) {
    const v = await this.vault.readyVersion(user.id, id, version);
    if (!['application/pdf', 'image/png', 'image/jpeg'].includes(v.mime))
      throw new HttpException(
        'This format supports authorized download only',
        400,
      );
    const file = await this.vault.download(
      user.id,
      id,
      version,
      user.id,
      'document.preview',
    );
    res.set(fileResponseHeaders(file.mime, file.name)).send(file.buffer);
  }
  @Get(':id/details') @Header('Cache-Control', 'no-store') detail(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.vault.detail(user.id, id);
  }
  @Post(':id/replace')
  @UseInterceptors(DocumentUploadGate, vaultUploadInterceptor())
  replace(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFile() file: Express.Multer.File,
    @Body() b: VaultUploadDto,
  ) {
    return this.vault.upload(user.id, file, b, id);
  }
  @Get(':id/versions/:version/file') async version(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('version', ParseUUIDPipe) version: string,
    @Res() res: Response,
  ) {
    const file = await this.vault.download(user.id, id, version);
    res.set(fileResponseHeaders(file.mime, file.name)).send(file.buffer);
  }
  @Post(':id/versions/:version/retry') retry(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('version', ParseUUIDPipe) version: string,
  ) {
    return this.vault.retry(user.id, id, version);
  }
  @Delete(':id/vault') remove(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() b: VaultDeleteDto,
  ) {
    return this.vault.remove(user.id, id, b.revision);
  }
}
