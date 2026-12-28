import {
  BadRequestException, Body, ConflictException, Controller, ForbiddenException, Get, Header,
  Injectable, Module, NotFoundException, Param, ParseUUIDPipe, Patch, Post,
} from '@nestjs/common'
import { IsBoolean, IsDateString, IsIn, IsOptional, IsString, IsUrl, Length, MaxLength } from 'class-validator'
import { DataSource } from 'typeorm'
import { CurrentUser } from '../../common/decorators/current-user.decorator'
import { User } from '../users/entities/user.entity'

export class AddScholarshipDto {
  @IsString() @Length(3, 200) name: string
  @IsString() @Length(2, 200) provider: string
  @IsIn(['CA', 'IE', 'AE', 'AU', 'GB']) country: string
  @IsUrl({ protocols: ['https'], require_protocol: true }) @MaxLength(500) officialUrl: string
  @IsString() @Length(10, 1000) summary: string
  @IsOptional() @IsDateString({ strict: true }) deadline?: string
}
export class PublishDto {
  @IsBoolean() published: boolean
}
type Actor = { id: string; role: string }

@Injectable()
export class ScholarshipListingService {
  constructor(private readonly db: DataSource) {}

  private admin(user: Actor) {
    if (user.role !== 'admin') throw new ForbiddenException('Only an admin can manage scholarships')
  }

  /** Students see published entries only; admins also see drafts awaiting a check. */
  list(user: Actor) {
    return this.db.query(
      `SELECT id,name,provider,country,official_url AS "officialUrl",summary,published,
              to_char(deadline,'YYYY-MM-DD') AS deadline,to_char(checked_on,'YYYY-MM-DD') AS "checkedOn",
              (deadline IS NOT NULL AND deadline < CURRENT_DATE) AS closed
       FROM scholarship_listings WHERE published OR $1
       ORDER BY published, (deadline < CURRENT_DATE) NULLS FIRST, deadline NULLS LAST, name`,
      [user.role === 'admin'],
    )
  }

  /** New entries start as drafts, so nothing reaches students without a second look. */
  async add(user: Actor, input: AddScholarshipDto) {
    this.admin(user)
    if (!input.officialUrl.startsWith('https://'))
      throw new BadRequestException('Use the official https link')
    const rows = await this.db.query(
      `INSERT INTO scholarship_listings(name,provider,country,official_url,summary,deadline,checked_on)
       VALUES($1,$2,$3,$4,$5,$6,CURRENT_DATE) ON CONFLICT (official_url) DO NOTHING RETURNING id`,
      [input.name.trim(), input.provider.trim(), input.country, input.officialUrl,
       input.summary.trim(), input.deadline || null],
    )
    if (!rows.length) throw new ConflictException('This link is already listed')
    return this.list(user)
  }

  /** Publishing records that the admin checked the official page today. */
  async publish(user: Actor, id: string, published: boolean) {
    this.admin(user)
    const found = await this.db.query('SELECT 1 FROM scholarship_listings WHERE id=$1', [id])
    if (!found.length) throw new NotFoundException('Scholarship not found')
    await this.db.query(
      `UPDATE scholarship_listings SET published=$2,
       checked_on=CASE WHEN $2 THEN CURRENT_DATE ELSE checked_on END WHERE id=$1`,
      [id, published],
    )
    return this.list(user)
  }
}

@Controller('scholarships')
export class ScholarshipListingController {
  constructor(private readonly service: ScholarshipListingService) {}
  @Get() @Header('Cache-Control', 'no-store') list(@CurrentUser() user: User) {
    return this.service.list(user)
  }
  @Post() add(@CurrentUser() user: User, @Body() body: AddScholarshipDto) {
    return this.service.add(user, body)
  }
  @Patch(':id') publish(
    @CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string, @Body() body: PublishDto,
  ) {
    return this.service.publish(user, id, body.published)
  }
}

@Module({ controllers: [ScholarshipListingController], providers: [ScholarshipListingService] })
export class ScholarshipListingModule {}
