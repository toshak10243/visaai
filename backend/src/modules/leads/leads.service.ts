import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { DataSource } from 'typeorm'
import { parsePhoneNumberFromString } from 'libphonenumber-js/max'
import { notifyAdmins } from '../notifications/notification-events'
import type { AddNoteDto, EnquiryDto, StaffLeadDto, UpdateLeadDto } from './leads.dto'

type Actor = { id: string; role: string }

@Injectable()
export class LeadsService {
  constructor(
    private readonly db: DataSource,
    private readonly config: ConfigService,
  ) {}

  private staff(user: Actor) {
    if (user.role !== 'admin' && user.role !== 'consultant')
      throw new ForbiddenException('Staff access is required')
  }

  /** Indian numbers may be typed without +91; anything else needs its country code. */
  private phone(input: string) {
    const parsed = parsePhoneNumberFromString(input, 'IN')
    if (!parsed?.isValid()) throw new BadRequestException('Enter a valid phone number')
    return parsed.number
  }

  private async insert(input: EnquiryDto, source: string) {
    if (!input.consent)
      throw new BadRequestException('Consent is needed so that we can contact you')
    const phone = this.phone(input.phone)
    // A second submit on the same day is the same enquiry, not a new lead.
    const open = await this.db.query(
      `SELECT 1 FROM leads WHERE phone=$1 AND status<>'closed' AND created_at > now() - interval '1 day'`,
      [phone],
    )
    if (open.length) return
    const [lead] = await this.db.query(
      `INSERT INTO leads(name,phone,email,country,intake,message,source,consent_at)
       VALUES($1,$2,$3,$4,$5,$6,$7,now()) RETURNING id`,
      [input.name.trim(), phone, input.email || null, input.country || null,
       input.intake?.trim() || null, input.message?.trim() || null, source],
    )
    if (lead) await notifyAdmins(this.db.manager, 'lead:' + lead.id, 'New enquiry to call', '/leads')
  }

  /** Public form. The reply is the same for new, repeated and bot submissions. */
  async enquire(input: EnquiryDto) {
    // Privacy wording is still a draft, so a live site must not collect details yet.
    if (
      this.config.get('NODE_ENV') === 'production' &&
      this.config.get('LEGAL_POLICIES_APPROVED') !== 'true'
    )
      throw new ServiceUnavailableException('Enquiries are not open yet')
    if (!input.website) await this.insert(input, 'website')
    return { received: true }
  }

  /** Referrals, seminars and partners, typed in by staff. */
  async addByStaff(user: Actor, input: StaffLeadDto) {
    this.staff(user)
    await this.insert(input, input.source)
    return this.list(user)
  }

  /** Admins see every lead; a consultant sees only the ones assigned to them. */
  async list(user: Actor) {
    this.staff(user)
    const admin = user.role === 'admin'
    const leads = await this.db.query(
      `SELECT l.id,l.name,l.phone,l.email,l.country,l.intake,l.message,l.source,l.status,
              l.mentor_id AS "mentorId",l.created_at AS "createdAt",
              COALESCE((SELECT json_agg(json_build_object('note',n.note,'at',n.created_at) ORDER BY n.created_at DESC)
                        FROM lead_notes n WHERE n.lead_id=l.id),'[]') AS notes
       FROM leads l WHERE $1 OR l.mentor_id=$2
       ORDER BY (l.status='closed'), l.created_at DESC LIMIT 200`,
      [admin, user.id],
    )
    const mentors = admin
      ? await this.db.query(
          `SELECT id, trim("firstName" || ' ' || COALESCE("lastName",'')) AS name
           FROM users WHERE role IN ('admin','consultant') AND "isActive" ORDER BY 2`,
        )
      : []
    return { leads, mentors }
  }

  /** Used before any change, so a consultant cannot touch another person's lead. */
  private async own(user: Actor, id: string) {
    this.staff(user)
    const rows = await this.db.query(
      'SELECT 1 FROM leads WHERE id=$1 AND ($2 OR mentor_id=$3)',
      [id, user.role === 'admin', user.id],
    )
    if (!rows.length) throw new NotFoundException('Lead not found')
  }

  async update(user: Actor, id: string, input: UpdateLeadDto) {
    await this.own(user, id)
    if (input.mentorId) {
      if (user.role !== 'admin') throw new ForbiddenException('Only an admin can assign a mentor')
      const mentor = await this.db.query(
        `SELECT 1 FROM users WHERE id=$1 AND role IN ('admin','consultant') AND "isActive"`,
        [input.mentorId],
      )
      if (!mentor.length) throw new BadRequestException('Choose an active staff member')
    }
    await this.db.query(
      `UPDATE leads SET status=COALESCE($2,status), mentor_id=COALESCE($3,mentor_id), updated_at=now() WHERE id=$1`,
      [id, input.status || null, input.mentorId || null],
    )
    return this.list(user)
  }

  async addNote(user: Actor, id: string, input: AddNoteDto) {
    await this.own(user, id)
    await this.db.query('INSERT INTO lead_notes(lead_id,author_id,note) VALUES($1,$2,$3)', [
      id, user.id, input.note.trim(),
    ])
    return this.list(user)
  }

  /** For a "delete my details" request. Notes are removed with the lead. */
  async remove(user: Actor, id: string) {
    if (user.role !== 'admin') throw new ForbiddenException('Only an admin can delete a lead')
    await this.own(user, id)
    await this.db.query('DELETE FROM leads WHERE id=$1', [id])
    return this.list(user)
  }
}
