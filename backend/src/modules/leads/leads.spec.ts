import { LeadsService } from './leads.service'
import { EnquiryController, LeadsController } from './leads.module'
import { IS_PUBLIC_KEY } from '../../common/decorators/public.decorator'

// Alerts are covered by the notification module; keep these tests on their own rules.
jest.mock('../notifications/notification-events', () => ({ notifyAdmins: jest.fn() }))

const setup = (env: Record<string, string> = {}, ...answers: unknown[][]) => {
  const calls: [string, unknown[]?][] = []
  const db = {
    query: async (sql: string, args?: unknown[]) => {
      calls.push([sql, args])
      return answers.shift() ?? []
    },
  }
  const config = { get: (key: string) => env[key] }
  return { calls, api: new LeadsService(db as never, config as never) }
}
const enquiry = { name: 'Asha', phone: '98765 43210', consent: true }

describe('leads', () => {
  it('opens only the enquiry form to visitors without login', () => {
    expect(Reflect.getMetadata(IS_PUBLIC_KEY, EnquiryController)).toBe(true)
    expect(Reflect.getMetadata(IS_PUBLIC_KEY, LeadsController)).toBeUndefined()
  })
  it('stores a website enquiry with the number in international form', async () => {
    const { api, calls } = setup()
    await expect(api.enquire(enquiry)).resolves.toEqual({ received: true })
    expect(calls[1][1]?.[1]).toBe('+919876543210')
  })
  it('refuses a missing consent or a bad number', async () => {
    await expect(setup().api.enquire({ ...enquiry, consent: false })).rejects.toThrow('Consent')
    await expect(setup().api.enquire({ ...enquiry, phone: '12345678' })).rejects.toThrow('valid phone')
  })
  it('silently drops bot and repeat submissions', async () => {
    const bot = setup()
    await bot.api.enquire({ ...enquiry, website: 'http://spam.example' })
    expect(bot.calls).toHaveLength(0)
    const repeat = setup({}, [{}])
    await repeat.api.enquire(enquiry)
    expect(repeat.calls).toHaveLength(1)
  })
  it('stays closed in production until the privacy text is approved', async () => {
    await expect(setup({ NODE_ENV: 'production' }).api.enquire(enquiry)).rejects.toThrow('not open')
  })
  it('keeps students out and consultants inside their own leads', async () => {
    await expect(setup().api.list({ id: 's', role: 'student' })).rejects.toThrow('Staff')
    const consultant = { id: 'c', role: 'consultant' }
    await expect(setup().api.update(consultant, 'other', { status: 'closed' })).rejects.toThrow('not found')
    await expect(setup({}, [{}]).api.update(consultant, 'mine', { mentorId: 'x' })).rejects.toThrow('admin')
    await expect(setup().api.remove(consultant, 'mine')).rejects.toThrow('admin')
  })
})
