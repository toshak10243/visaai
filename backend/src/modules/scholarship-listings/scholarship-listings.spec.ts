import { ScholarshipListingService } from './scholarship-listings'

const setup = (...answers: unknown[][]) => {
  const calls: [string, unknown[]?][] = []
  const db = {
    query: async (sql: string, args?: unknown[]) => {
      calls.push([sql, args])
      return answers.shift() ?? []
    },
  }
  return { calls, api: new ScholarshipListingService(db as never) }
}
const admin = { id: 'a', role: 'admin' }
const student = { id: 's', role: 'student' }
const entry = { name: 'Award', provider: 'Body', country: 'IE', officialUrl: 'https://x.example/a', summary: 'A long enough summary' }

describe('scholarship listings', () => {
  it('shows drafts to admins only', async () => {
    const s = setup()
    await s.api.list(student)
    await s.api.list(admin)
    expect(s.calls.map((c) => c[1])).toEqual([[false], [true]])
  })
  it('lets only an admin add or publish', async () => {
    await expect(setup().api.add(student, entry)).rejects.toThrow('admin')
    await expect(setup().api.publish(student, 'x', true)).rejects.toThrow('admin')
  })
  it('refuses the same official page twice', async () => {
    await expect(setup().api.add(admin, entry)).rejects.toThrow('already listed')
  })
})
