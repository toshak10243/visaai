import { ServiceRequestService } from './service-requests'

// Alerts are covered by the notification module; keep these tests on their own rules.
jest.mock('../notifications/notification-events', () => ({ notifyAdmins: jest.fn() }))

const setup = (...answers: unknown[][]) => {
  const calls: [string, unknown[]?][] = []
  const db = {
    query: async (sql: string, args?: unknown[]) => {
      calls.push([sql, args])
      return answers.shift() ?? []
    },
  }
  return { calls, api: new ServiceRequestService(db as never) }
}
const student = { id: 's', role: 'student' }
const admin = { id: 'a', role: 'admin' }

describe('service requests', () => {
  it('needs consent and stores the sentence that was agreed', async () => {
    await expect(setup().api.request(student, { service: 'loan', consent: false })).rejects.toThrow('permission')
    const ok = setup([{ id: 'r' }])
    await ok.api.request(student, { service: 'loan', consent: true })
    expect(String(ok.calls[0][1]?.[3])).toContain('education loans')
  })
  it('allows one open request per service', async () => {
    await expect(setup().api.request(student, { service: 'visa', consent: true })).rejects.toThrow('already')
  })
  it('cannot share a withdrawn request', async () => {
    const api = setup([{ service: 'visa', status: 'withdrawn' }]).api
    await expect(api.update(admin, 'r', { status: 'shared' })).rejects.toThrow('finished')
  })
  it('needs a matching partner before marking as shared', async () => {
    const api = setup([{ service: 'visa', status: 'requested', partner_id: null }]).api
    await expect(api.update(admin, 'r', { status: 'shared' })).rejects.toThrow('Choose a partner')
  })
  it('keeps partner and status changes for admins', async () => {
    await expect(setup().api.update(student, 'r', { status: 'done' })).rejects.toThrow('admin')
    await expect(setup().api.addPartner(student, { service: 'visa', name: 'X' })).rejects.toThrow('admin')
  })
})
