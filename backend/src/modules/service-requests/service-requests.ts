import {
  BadRequestException, Body, ConflictException, Controller, ForbiddenException, Get, Header,
  Injectable, Module, NotFoundException, Param, ParseUUIDPipe, Patch, Post,
} from '@nestjs/common'
import { IsBoolean, IsIn, IsOptional, IsString, IsUUID, Length, MaxLength } from 'class-validator'
import { DataSource } from 'typeorm'
import { CurrentUser } from '../../common/decorators/current-user.decorator'
import { User } from '../users/entities/user.entity'
import { notifyAdmins } from '../notifications/notification-events'
import { consentText, SERVICES } from './service-catalogue'
import type { Service } from './service-catalogue'

export class RequestServiceDto {
  @IsIn(SERVICES) service: Service
  @IsOptional() @IsString() @MaxLength(1000) details?: string
  @IsBoolean() consent: boolean
}
export class UpdateRequestDto {
  @IsIn(['shared', 'done', 'closed']) status: 'shared' | 'done' | 'closed'
  @IsOptional() @IsUUID() partnerId?: string
  @IsOptional() @IsString() @MaxLength(1000) note?: string
}
export class AddServicePartnerDto {
  @IsIn(SERVICES) service: Service
  @IsString() @Length(2, 200) name: string
}
type Actor = { id: string; role: string }

@Injectable()
export class ServiceRequestService {
  constructor(private readonly db: DataSource) {}

  async overview(user: Actor) {
    const consent = Object.fromEntries(SERVICES.map((s) => [s, consentText(s)]))
    if (user.role === 'student') {
      const requests = await this.db.query(
        `SELECT r.id,r.service,r.details,r.status,p.name AS "partnerName",r.consent_at AS "requestedAt"
         FROM service_requests r LEFT JOIN service_partners p ON p.id=r.partner_id
         WHERE r.student_id=$1 ORDER BY r.consent_at DESC`,
        [user.id],
      )
      return { consent, requests, partners: [] }
    }
    this.staff(user)
    // Contact details disappear from the staff view once the student withdraws.
    const requests = await this.db.query(
      `SELECT r.id,r.service,r.status,r.partner_id AS "partnerId",r.staff_note AS note,r.consent_at AS "requestedAt",
              CASE WHEN r.status<>'withdrawn' THEN r.details END AS details,
              trim(u."firstName" || ' ' || COALESCE(u."lastName",'')) AS "studentName",
              CASE WHEN r.status<>'withdrawn' THEN u.email END AS email,
              CASE WHEN r.status<>'withdrawn' THEN u.phone END AS phone
       FROM service_requests r JOIN users u ON u.id=r.student_id
       WHERE $1 OR EXISTS (SELECT 1 FROM student_consultant_assignments a
                           WHERE a."studentId"=r.student_id AND a."consultantId"=$2)
       ORDER BY (r.status NOT IN ('requested','shared')), r.consent_at LIMIT 200`,
      [user.role === 'admin', user.id],
    )
    const partners = await this.db.query(
      'SELECT id,service,name FROM service_partners WHERE active ORDER BY service,name',
    )
    return { consent, requests, partners }
  }

  private staff(user: Actor) {
    if (user.role !== 'admin' && user.role !== 'consultant')
      throw new ForbiddenException('Staff access is required')
  }

  async request(user: Actor, input: RequestServiceDto) {
    if (user.role !== 'student') throw new ForbiddenException('Only a student can ask for this')
    if (!input.consent)
      throw new BadRequestException('Your permission is needed before we can share your details')
    const rows = await this.db.query(
      `INSERT INTO service_requests(student_id,service,details,consent_text)
       VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING RETURNING id`,
      [user.id, input.service, input.details?.trim() || '', consentText(input.service)],
    )
    if (!rows.length) throw new ConflictException('You already have an open request for this')
    await notifyAdmins(this.db.manager, 'request:' + rows[0].id, 'New student request', '/service-requests')
    return this.overview(user)
  }

  async withdraw(user: Actor, id: string) {
    const open = await this.db.query(
      `SELECT 1 FROM service_requests WHERE id=$1 AND student_id=$2 AND status IN ('requested','shared')`,
      [id, user.id],
    )
    if (!open.length) throw new NotFoundException('Open request not found')
    await this.db.query(
      `UPDATE service_requests SET status='withdrawn',updated_at=now() WHERE id=$1`,
      [id],
    )
    return this.overview(user)
  }

  /** "shared" is recorded by the admin after really sending the details; nothing is sent from here. */
  async update(user: Actor, id: string, input: UpdateRequestDto) {
    if (user.role !== 'admin') throw new ForbiddenException('Only an admin can update a request')
    const [row] = await this.db.query(
      'SELECT service,status,partner_id FROM service_requests WHERE id=$1',
      [id],
    )
    if (!row) throw new NotFoundException('Request not found')
    if (row.status !== 'requested' && row.status !== 'shared')
      throw new ConflictException('This request is already finished')
    const partnerId = input.partnerId || row.partner_id
    if (input.status === 'shared') {
      const partner = await this.db.query(
        'SELECT 1 FROM service_partners WHERE id=$1 AND service=$2 AND active',
        [partnerId, row.service],
      )
      if (!partner.length) throw new BadRequestException('Choose a partner for this service')
    }
    // The status condition stops an update from reviving a request withdrawn a moment ago.
    await this.db.query(
      `UPDATE service_requests SET status=$2,partner_id=$3,staff_note=COALESCE($4,staff_note),updated_at=now()
       WHERE id=$1 AND status IN ('requested','shared')`,
      [id, input.status, partnerId, input.note?.trim() || null],
    )
    return this.overview(user)
  }

  async addPartner(user: Actor, input: AddServicePartnerDto) {
    if (user.role !== 'admin') throw new ForbiddenException('Only an admin can add partners')
    await this.db.query(
      'INSERT INTO service_partners(service,name) VALUES($1,$2) ON CONFLICT DO NOTHING',
      [input.service, input.name.trim()],
    )
    return this.overview(user)
  }
}

@Controller('service-requests')
export class ServiceRequestController {
  constructor(private readonly service: ServiceRequestService) {}
  @Get() @Header('Cache-Control', 'no-store') overview(@CurrentUser() user: User) {
    return this.service.overview(user)
  }
  @Post() @Header('Cache-Control', 'no-store') request(@CurrentUser() user: User, @Body() body: RequestServiceDto) {
    return this.service.request(user, body)
  }
  @Post('partners') @Header('Cache-Control', 'no-store') partner(
    @CurrentUser() user: User, @Body() body: AddServicePartnerDto,
  ) {
    return this.service.addPartner(user, body)
  }
  @Post(':id/withdraw') @Header('Cache-Control', 'no-store') withdraw(
    @CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.withdraw(user, id)
  }
  @Patch(':id') @Header('Cache-Control', 'no-store') update(
    @CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string, @Body() body: UpdateRequestDto,
  ) {
    return this.service.update(user, id, body)
  }
}

@Module({ controllers: [ServiceRequestController], providers: [ServiceRequestService] })
export class ServiceRequestModule {}
