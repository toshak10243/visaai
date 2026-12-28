import { ROUTE_FEES } from './route-fees'
import { StudyRouteService } from './study-route.service'

// A tiny fake database: each query returns the next prepared answer.
const service = (...answers: unknown[][]) => {
  const calls: [string, unknown[]?][] = []
  const db = {
    query: async (sql: string, args?: unknown[]) => {
      calls.push([sql, args])
      return answers.shift() ?? []
    },
  }
  return { calls, api: new StudyRouteService(db as never) }
}
const student = { id: 's1', role: 'student' }

describe('study route', () => {
  it('keeps the fees from the owner document', () => {
    expect(ROUTE_FEES.partner).toMatchObject({ serviceFeeInr: 0, visaFeeInr: 0 })
    expect(ROUTE_FEES.own).toMatchObject({ serviceFeeInr: 2999, visaFeeInr: 40000 })
  })
  it('stores the server fees for the chosen route', async () => {
    const { api, calls } = service()
    await api.choose(student, { route: 'own' })
    expect(calls[0][1]).toEqual(['s1', 'own', null, 2999, 40000])
  })
  it('needs an active partner for the partner route', async () => {
    await expect(service().api.choose(student, { route: 'partner' })).rejects.toThrow('Choose a partner')
    await expect(
      service([]).api.choose(student, { route: 'partner', partnerUniversityId: 'x' }),
    ).rejects.toThrow('not available')
  })
  it('lets only students choose and only admins manage partners', async () => {
    await expect(service().api.choose({ id: 'a', role: 'admin' }, { route: 'own' })).rejects.toThrow('student')
    await expect(service().api.addPartner(student, { name: 'Some University', country: 'CA' })).rejects.toThrow('admin')
    await expect(service().api.setActive(student, 'x', false)).rejects.toThrow('admin')
  })
})
