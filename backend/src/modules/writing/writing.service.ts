import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common'
import { DataSource, EntityManager } from 'typeorm'
import { notifyAdmins } from '../notifications/notification-events'
import type { CreateWritingDto, ReviewWritingDto, SaveWritingDto } from './writing.dto'

type Actor = { id: string; role: string }
type Row = {
  id: string
  kind: string
  status: string
  content: string
  revision: number
  recommender: string | null
  recommenderApproved: boolean
}

// $2 = is admin, $3 = viewer id. A consultant only reaches their assigned students.
const REVIEWABLE = `($2 OR EXISTS (SELECT 1 FROM student_consultant_assignments a
  WHERE a."studentId"=d.student_id AND a."consultantId"=$3))`
const COLUMNS = `d.id,d.kind,d.title,d.content,d.recommender,d.recommender_approved AS "recommenderApproved",
  d.status,d.revision,d.updated_at AS "updatedAt",
  COALESCE((SELECT json_agg(json_build_object('action',e.action,'comment',e.comment,'at',e.created_at) ORDER BY e.created_at DESC)
            FROM writing_events e WHERE e.document_id=d.id),'[]') AS history`

@Injectable()
export class WritingService {
  constructor(private readonly db: DataSource) {}

  private student(user: Actor) {
    if (user.role !== 'student') throw new ForbiddenException('Only the student writes this')
  }

  /** Students see their own drafts. Staff see only work that was sent for review. */
  async list(user: Actor) {
    if (user.role === 'student')
      return this.db.query(
        `SELECT ${COLUMNS} FROM writing_documents d WHERE d.student_id=$1 ORDER BY d.updated_at DESC`,
        [user.id],
      )
    if (user.role !== 'admin' && user.role !== 'consultant')
      throw new ForbiddenException('Not available')
    return this.db.query(
      `SELECT ${COLUMNS}, trim(u."firstName" || ' ' || COALESCE(u."lastName",'')) AS "studentName"
       FROM writing_documents d JOIN users u ON u.id=d.student_id
       WHERE d.status=$1 AND ${REVIEWABLE} ORDER BY d.updated_at LIMIT 100`,
      ['submitted', user.role === 'admin', user.id],
    )
  }

  async create(user: Actor, input: CreateWritingDto) {
    this.student(user)
    const title = input.title.trim()
    if (title.length < 3) throw new BadRequestException('Give it a short name')
    const [{ count }] = await this.db.query(
      'SELECT count(*)::int AS count FROM writing_documents WHERE student_id=$1',
      [user.id],
    )
    if (count >= 30) throw new BadRequestException('You already have 30 drafts')
    await this.db.query('INSERT INTO writing_documents(student_id,kind,title) VALUES($1,$2,$3)', [
      user.id, input.kind, title,
    ])
    return this.list(user)
  }

  /** Locks the row so that saving, submitting and reviewing cannot overlap. */
  private async locked(
    user: Actor,
    id: string,
    revision: number,
    work: (row: Row, tx: EntityManager) => Promise<void>,
  ) {
    await this.db.transaction(async (tx) => {
      const owner = user.role === 'student'
      const [row] = await tx.query(
        `SELECT d.id,d.kind,d.status,d.content,d.revision,d.recommender,d.recommender_approved AS "recommenderApproved"
         FROM writing_documents d WHERE d.id=$1 AND ${owner ? 'd.student_id=$2' : REVIEWABLE} FOR UPDATE`,
        owner ? [id, user.id] : [id, user.role === 'admin', user.id],
      )
      if (!row) throw new NotFoundException('Document not found')
      if (row.revision !== revision)
        throw new ConflictException('This changed since you opened it. Refresh and try again.')
      await work(row, tx)
    })
    return this.list(user)
  }

  private record(tx: EntityManager, row: Row, user: Actor, action: string, comment?: string) {
    return tx.query(
      'INSERT INTO writing_events(document_id,actor_id,action,content,comment) VALUES($1,$2,$3,$4,$5)',
      [row.id, user.id, action, row.content, comment || null],
    )
  }

  async save(user: Actor, id: string, input: SaveWritingDto) {
    this.student(user)
    return this.locked(user, id, input.revision, async (row, tx) => {
      if (row.status === 'submitted')
        throw new ConflictException('Your mentor is reviewing this. Wait for the reply.')
      // Editing an approved text makes it a draft again: the approval was for the old words.
      if (row.status === 'approved') await this.record(tx, row, user, 'reopened')
      // A changed letter needs the recommender to agree to the new wording.
      const approved = row.kind === 'lor' && input.recommenderApproved === true
      await tx.query(
        `UPDATE writing_documents SET content=$2,recommender=$3,recommender_approved=$4,
         status=CASE WHEN status='approved' THEN 'draft' ELSE status END,
         revision=revision+1,updated_at=now() WHERE id=$1`,
        [id, input.content, input.recommender?.trim() || null, approved],
      )
    })
  }

  async submit(user: Actor, id: string, revision: number) {
    this.student(user)
    return this.locked(user, id, revision, async (row, tx) => {
      if (row.status !== 'draft' && row.status !== 'changes_requested')
        throw new ConflictException('This is already submitted or approved')
      if (row.content.trim().length < 200)
        throw new BadRequestException('Write at least 200 characters before sending it')
      if (row.kind === 'lor' && (!row.recommender || !row.recommenderApproved))
        throw new BadRequestException(
          'Name the recommender and confirm that they have read and agreed to this letter',
        )
      await this.record(tx, row, user, 'submitted')
      await notifyAdmins(tx, `writing:${id}:${row.revision}`, 'Writing waiting for review', '/sop-lor')
      await tx.query(
        `UPDATE writing_documents SET status='submitted',revision=revision+1,updated_at=now() WHERE id=$1`,
        [id],
      )
    })
  }

  async review(user: Actor, id: string, input: ReviewWritingDto) {
    if (user.role !== 'admin' && user.role !== 'consultant')
      throw new ForbiddenException('Staff access is required')
    const comment = input.comment?.trim()
    if (input.decision === 'changes_requested' && !comment)
      throw new BadRequestException('Tell the student what to change')
    return this.locked(user, id, input.revision, async (row, tx) => {
      if (row.status !== 'submitted') throw new ConflictException('This is not waiting for review')
      await this.record(tx, row, user, input.decision, comment)
      await tx.query(
        'UPDATE writing_documents SET status=$2,revision=revision+1,updated_at=now() WHERE id=$1',
        [id, input.decision],
      )
    })
  }
}
