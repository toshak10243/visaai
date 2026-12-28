import { WritingService } from './writing.service'

// Alerts are covered by the notification module; keep these tests on their own rules.
jest.mock('../notifications/notification-events', () => ({ notifyAdmins: jest.fn() }))

const setup = (row?: Record<string, unknown>) => {
  const sql: string[] = []
  const query = async (text: string) => {
    sql.push(text)
    return text.includes('FOR UPDATE') && row ? [row] : []
  }
  const db = { query, transaction: (work: (tx: unknown) => unknown) => work({ query }) }
  return { sql, api: new WritingService(db as never) }
}
const student = { id: 's', role: 'student' }
const mentor = { id: 'm', role: 'consultant' }
const draft = { id: 'd', kind: 'sop', status: 'draft', content: 'a'.repeat(250), revision: 2 }

describe('writing', () => {
  it('blocks a save made from an old copy', async () => {
    await expect(setup(draft).api.save(student, 'd', { content: 'x', revision: 1 })).rejects.toThrow('changed since')
  })
  it('locks the text while the mentor is reviewing it', async () => {
    const api = setup({ ...draft, status: 'submitted' }).api
    await expect(api.save(student, 'd', { content: 'x', revision: 2 })).rejects.toThrow('reviewing')
  })
  it('will not send a letter the recommender has not agreed to', async () => {
    const api = setup({ ...draft, kind: 'lor', recommender: 'Prof. Rao', recommenderApproved: false }).api
    await expect(api.submit(student, 'd', 2)).rejects.toThrow('agreed')
  })
  it('needs a comment when asking for changes, and only staff can review', async () => {
    const api = setup({ ...draft, status: 'submitted' }).api
    await expect(api.review(mentor, 'd', { decision: 'changes_requested', revision: 2 })).rejects.toThrow('what to change')
    await expect(api.review(student, 'd', { decision: 'approved', revision: 2 })).rejects.toThrow('Staff')
  })
  it('hides documents of students who are not assigned', async () => {
    const api = setup().api
    await expect(api.review(mentor, 'd', { decision: 'approved', revision: 2 })).rejects.toThrow('not found')
  })
})
