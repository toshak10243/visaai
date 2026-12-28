import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common'
import { DataSource } from 'typeorm'
import { ROUTE_FEES } from './route-fees'
import type { AddPartnerDto, ChooseRouteDto } from './study-route.dto'

type Actor = { id: string; role: string }

// Plain SQL on purpose: the tables come from the migration, not from TypeORM sync.
@Injectable()
export class StudyRouteService {
  constructor(private readonly db: DataSource) {}

  private only(user: Actor, role: 'student' | 'admin') {
    if (user.role !== role)
      throw new ForbiddenException(`Only a ${role} can do this`)
  }

  /** Everything the "My route" screen needs. Admins also see inactive partners. */
  async overview(user: Actor) {
    const partners = await this.db.query(
      `SELECT id,name,country,active FROM partner_universities
       WHERE active OR $1 ORDER BY country,name`,
      [user.role === 'admin'],
    )
    const [selection] = await this.db.query(
      `SELECT s.route,s.revision,s.service_fee_inr AS "serviceFeeInr",s.visa_fee_inr AS "visaFeeInr",
              s.created_at AS "chosenAt",p.name AS "partnerName",p.active AS "partnerActive"
       FROM study_route_selections s LEFT JOIN partner_universities p ON p.id=s.partner_university_id
       WHERE s.student_id=$1 ORDER BY s.revision DESC LIMIT 1`,
      [user.id],
    )
    return { fees: ROUTE_FEES, partners, selection: selection || null }
  }

  /** Records a new choice. Earlier choices are kept with the fees shown at that time. */
  async choose(user: Actor, input: ChooseRouteDto) {
    this.only(user, 'student')
    const partnerId = input.route === 'partner' ? input.partnerUniversityId : null
    if (input.route === 'partner') {
      if (!partnerId) throw new BadRequestException('Choose a partner university')
      const [partner] = await this.db.query(
        'SELECT 1 FROM partner_universities WHERE id=$1 AND active',
        [partnerId],
      )
      if (!partner) throw new NotFoundException('Partner university is not available')
    }
    const fees = ROUTE_FEES[input.route]
    try {
      // Two tabs saving together collide on (student_id, revision) instead of overwriting.
      await this.db.query(
        `INSERT INTO study_route_selections(student_id,revision,route,partner_university_id,service_fee_inr,visa_fee_inr)
         SELECT $1,COALESCE(MAX(revision),0)+1,$2,$3,$4,$5 FROM study_route_selections WHERE student_id=$1`,
        [user.id, input.route, partnerId, fees.serviceFeeInr, fees.visaFeeInr],
      )
    } catch (error) {
      if ((error as { code?: string }).code === '23505')
        throw new ConflictException('Your route changed elsewhere. Refresh and try again.')
      throw error
    }
    return this.overview(user)
  }

  async addPartner(user: Actor, input: AddPartnerDto) {
    this.only(user, 'admin')
    const name = input.name.trim()
    if (name.length < 3) throw new BadRequestException('Enter the university name')
    const rows = await this.db.query(
      `INSERT INTO partner_universities(name,country,created_by) VALUES($1,$2,$3)
       ON CONFLICT (country,name) DO NOTHING RETURNING id`,
      [name, input.country, user.id],
    )
    if (!rows.length) throw new ConflictException('This partner is already listed')
    return this.overview(user)
  }

  /** Partners are switched off, never deleted, so past choices stay readable. */
  async setActive(user: Actor, id: string, active: boolean) {
    this.only(user, 'admin')
    const rows = await this.db.query(
      'SELECT 1 FROM partner_universities WHERE id=$1',
      [id],
    )
    if (!rows.length) throw new NotFoundException('Partner university not found')
    await this.db.query('UPDATE partner_universities SET active=$2 WHERE id=$1', [id, active])
    return this.overview(user)
  }
}
