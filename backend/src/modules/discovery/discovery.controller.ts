import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Query,
  Param,
  ParseUUIDPipe,
  UseGuards,
  Header,
} from '@nestjs/common';
import {
  IsArray,
  ArrayMinSize,
  ArrayMaxSize,
  IsUUID,
  IsInt,
  Min,
  Max,
  IsObject,
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { Throttle } from '@nestjs/throttler';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { User } from '../users/entities/user.entity';
import { DiscoveryService } from './discovery.service';
import { DiscoveryMaintenance } from './discovery.maintenance';
class MaintenanceConfig {
  @IsBoolean() enabled: boolean;
}
class SourcePermission {
  @IsBoolean() approved: boolean;
  @IsString() @MaxLength(1000) note: string;
  @IsInt() @Min(24) @Max(720) intervalHours: number;
}
class SourceReview {
  @IsString() @MaxLength(1000) note: string;
}
class PreferencesBody {
  @IsObject() preferences: Record<string, unknown>;
  @IsInt() @Min(0) revision: number;
}
class ImportBody {
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(100) records: unknown[];
}
class CsvBody {
  @IsString() @MaxLength(1_000_000) csv: string;
  @IsBoolean() previewOnly: boolean;
}
class StateBody {
  @IsInt() @Min(1) revision: number;
  @IsIn(['published', 'archived']) state: 'published' | 'archived';
  @IsBoolean() sourcesVerified: boolean;
}
class SaveBody {
  @IsUUID() programmeId: string;
  @IsOptional() @IsString() @MaxLength(2000) notes?: string;
  @IsOptional() @IsInt() @Min(0) @Max(50) priority?: number;
}
class CompareBody {
  @IsArray()
  @ArrayMinSize(2)
  @ArrayMaxSize(4)
  @IsUUID('4', { each: true })
  ids: string[];
}
class WeightsBody {
  @IsObject() weights: Record<string, number>;
}
@Controller('discovery')
@UseGuards(JwtAuthGuard)
export class DiscoveryController {
  constructor(
    private readonly service: DiscoveryService,
    private readonly maintenance: DiscoveryMaintenance,
  ) {}
  @Get('management/maintenance')
  @Header('Cache-Control', 'private, no-store')
  maintenanceInventory(@CurrentUser() u: User) {
    return this.maintenance.inventory(u);
  }
  @Post('management/maintenance/sync')
  @Header('Cache-Control', 'private, no-store')
  maintenanceSync(@CurrentUser() u: User) {
    return this.maintenance.sync(u);
  }
  @Put('management/maintenance/configuration')
  @Header('Cache-Control', 'private, no-store')
  maintenanceConfiguration(
    @CurrentUser() u: User,
    @Body() b: MaintenanceConfig,
  ) {
    return this.maintenance.configuration(u, b.enabled);
  }
  @Put('management/sources/:id/permission')
  @Header('Cache-Control', 'private, no-store')
  sourcePermission(
    @CurrentUser() u: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() b: SourcePermission,
  ) {
    return this.maintenance.approve(u, id, b.approved, b.note, b.intervalHours);
  }
  @Post('management/source-reviews/:id/acknowledge')
  @Header('Cache-Control', 'private, no-store')
  sourceAcknowledge(
    @CurrentUser() u: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() b: SourceReview,
  ) {
    return this.maintenance.acknowledge(u, id, b.note);
  }
  @Get('management/metrics')
  @Header('Cache-Control', 'private, no-store')
  metrics(@CurrentUser() u: User) {
    return this.service.metrics(u);
  }
  @Post('management/csv') @Header('Cache-Control', 'private, no-store') csv(
    @CurrentUser() u: User,
    @Body() b: CsvBody,
  ) {
    return this.service.importCsv(u, b.csv, b.previewOnly);
  }
  @Get('management/:id/edit')
  @Header('Cache-Control', 'private, no-store')
  edit(@CurrentUser() u: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.editTemplate(u, id);
  }
  @Get('management/configuration')
  @Header('Cache-Control', 'private, no-store')
  configuration(@CurrentUser() u: User) {
    return this.service.getConfiguration(u);
  }
  @Get('catalogue') @Header('Cache-Control', 'private, no-store') catalogue(
    @CurrentUser() u: User,
    @Query() q: Record<string, string>,
  ) {
    return this.service.catalogue(u, q);
  }
  @Get('programmes/:id') @Header('Cache-Control', 'private, no-store') detail(
    @CurrentUser() u: User,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.detail(u, id);
  }
  @Get('preferences') @Header('Cache-Control', 'private, no-store') preferences(
    @CurrentUser() u: User,
  ) {
    return this.service.preferences(u);
  }
  @Put('preferences')
  @Header('Cache-Control', 'private, no-store')
  savePreferences(@CurrentUser() u: User, @Body() b: PreferencesBody) {
    return this.service.savePreferences(u, b.preferences, b.revision);
  }
  @Post('recommendations')
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @Header('Cache-Control', 'private, no-store')
  generate(@CurrentUser() u: User) {
    return this.service.generate(u);
  }
  @Get('recommendations') @Header('Cache-Control', 'private, no-store') history(
    @CurrentUser() u: User,
  ) {
    return this.service.history(u);
  }
  @Get('recommendations/:id') @Header('Cache-Control', 'private, no-store') run(
    @CurrentUser() u: User,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.run(u, id);
  }
  @Get('saved') @Header('Cache-Control', 'private, no-store') saved(
    @CurrentUser() u: User,
  ) {
    return this.service.saved(u);
  }
  @Post('saved') @Header('Cache-Control', 'private, no-store') save(
    @CurrentUser() u: User,
    @Body() b: SaveBody,
  ) {
    return this.service.save(u, b.programmeId, b.notes, b.priority);
  }
  @Delete('saved/:id') @Header('Cache-Control', 'private, no-store') remove(
    @CurrentUser() u: User,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.remove(u, id);
  }
  @Post('compare') @Header('Cache-Control', 'private, no-store') compare(
    @CurrentUser() u: User,
    @Body() b: CompareBody,
  ) {
    return this.service.compare(u, b.ids);
  }
  @Get('management') @Header('Cache-Control', 'private, no-store') management(
    @CurrentUser() u: User,
    @Query() q: Record<string, string>,
  ) {
    return this.service.catalogue(u, q, true);
  }
  @Post('management/preview')
  @Header('Cache-Control', 'private, no-store')
  preview(@CurrentUser() u: User, @Body() b: ImportBody) {
    return this.service.preview(u, b.records);
  }
  @Post('management/import')
  @Header('Cache-Control', 'private, no-store')
  import(@CurrentUser() u: User, @Body() b: ImportBody) {
    return this.service.import(u, b.records);
  }
  @Post('management/:id/state')
  @Header('Cache-Control', 'private, no-store')
  state(
    @CurrentUser() u: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() b: StateBody,
  ) {
    return this.service.state(u, id, b.revision, b.state, b.sourcesVerified);
  }
  @Get('management/:id/revisions')
  @Header('Cache-Control', 'private, no-store')
  revisions(@CurrentUser() u: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.revisions(u, id);
  }
  @Put('management/weights')
  @Header('Cache-Control', 'private, no-store')
  weights(@CurrentUser() u: User, @Body() b: WeightsBody) {
    return this.service.configuration(u, b.weights);
  }
}
