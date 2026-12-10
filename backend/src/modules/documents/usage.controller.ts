import {
  Body,
  Controller,
  ForbiddenException,
  ConflictException,
  Get,
  Header,
  Post,
  UseGuards,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  Equals,
  IsIn,
  IsInt,
  IsString,
  IsUrl,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { User } from '../users/entities/user.entity';
import {
  DocumentUsageEntitlement,
  DocumentUsageEvent,
  DocumentUsagePolicy,
} from './usage.entity';
import { enforcementEnabled } from './usage-policy';
class PublishUsagePolicyDto {
  @IsIn(['starter', 'pro']) plan: string;
  @IsString() @Matches(/^[A-Za-z0-9._-]{1,80}$/) version: string;
  @IsUrl({ protocols: ['https'], require_protocol: true })
  @MaxLength(500)
  policyUrl: string;
  @IsInt() @Min(1) @Max(1000000) documents: number;
  @IsInt() @Min(1) @Max(1000000) ocrAttempts: number;
  @IsInt() @Min(1) @Max(1000000) ocrPages: number;
  @IsInt() @Min(1) @Max(1000000) correctionRounds: number;
  @Equals(true) companyApproved: boolean;
}
@Controller('document-usage')
@UseGuards(JwtAuthGuard)
export class DocumentUsageController {
  constructor(
    @InjectRepository(DocumentUsagePolicy)
    private readonly policies: Repository<DocumentUsagePolicy>,
  ) {}
  @Post('policies') @Header('Cache-Control', 'no-store') publish(
    @CurrentUser() user: User,
    @Body() input: PublishUsagePolicyDto,
  ) {
    if (user.role !== 'admin') throw new ForbiddenException();
    const {
      plan,
      version,
      policyUrl,
      documents,
      ocrAttempts,
      ocrPages,
      correctionRounds,
    } = input;
    return this.policies
      .save({
        plan,
        version,
        policyUrl,
        approvedBy: user.id,
        limits: { documents, ocrAttempts, ocrPages, correctionRounds },
      })
      .catch((error: unknown) => {
        if ((error as { code?: string }).code === '23505')
          throw new ConflictException(
            'Policy version already exists. Publish a new version.',
          );
        throw error;
      });
  }
  @Get('policies') @Header('Cache-Control', 'no-store') list(
    @CurrentUser() user: User,
  ) {
    if (user.role !== 'admin') throw new ForbiddenException();
    return this.policies.find({ order: { createdAt: 'DESC' }, take: 50 });
  }
  @Get() @Header('Cache-Control', 'no-store') async usage(
    @CurrentUser() user: User,
  ) {
    const current = await this.policies.manager
        .getRepository(User)
        .findOneByOrFail({ id: user.id }),
      period = current.planStartedAt?.toISOString() || 'development';
    return {
      enforced: enforcementEnabled(),
      period,
      expiresAt: current.planExpiresAt,
      entitlement: await this.policies.manager
        .getRepository(DocumentUsageEntitlement)
        .findOne({
          where: { userId: user.id, period },
          select: { policyVersion: true, limits: true },
        }),
      totals: await this.policies.manager
        .getRepository(DocumentUsageEvent)
        .createQueryBuilder('e')
        .select('e.metric', 'metric')
        .addSelect('SUM(e.delta)', 'used')
        .where('e."userId"=:userId AND e.period=:period', {
          userId: user.id,
          period,
        })
        .groupBy('e.metric')
        .getRawMany(),
    };
  }
}
