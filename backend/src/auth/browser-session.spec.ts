import { jest } from '@jest/globals'
import { api, getAccessToken, refreshSession, setAccessToken } from '../../../frontend/src/lib/axios'
import { useAuthStore } from '../../../frontend/src/store/auth.store'

const account = { id: 'student', firstName: 'Test', lastName: 'Student', email: 'test@example.test' }

describe('Browser session behaviour', () => {
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window')
  let storage: { removeItem: jest.Mock; setItem: jest.Mock }
  let events: jest.Mock

  beforeEach(() => {
    setAccessToken(null)
    useAuthStore.setState({ user: null, isInitialized: false, initializationError: null })
    storage = { removeItem: jest.fn(), setItem: jest.fn() }
    events = jest.fn()
    Object.defineProperty(globalThis, 'window', { configurable: true, value: { sessionStorage: storage, localStorage: storage, dispatchEvent: events } })
  })
  afterAll(() => {
    if (originalWindow) Object.defineProperty(globalThis, 'window', originalWindow)
    else Reflect.deleteProperty(globalThis, 'window')
  })

  function failure(status: number, config: unknown) {
    return Object.assign(new Error(`HTTP ${status}`), { isAxiosError: true, response: { status }, config })
  }

  it('coalesces simultaneous 401 responses into one refresh and retries with the new access token', async () => {
    setAccessToken('expired')
    let refreshes = 0
    let release!: () => void
    const gate = new Promise<void>(resolve => { release = resolve })
    api.defaults.adapter = async config => {
      if (config.url === '/auth/refresh') {
        refreshes++
        await gate
        return { data: { accessToken: 'new-token', user: account }, status: 200, statusText: 'OK', headers: {}, config }
      }
      if (config.headers.Authorization !== 'Bearer new-token') throw failure(401, config)
      return { data: { ok: true }, status: 200, statusText: 'OK', headers: {}, config }
    }
    const first = api.get('/profiles/me')
    const second = api.get('/documents/my-docs')
    await new Promise(resolve => setTimeout(resolve, 0))
    release()
    expect((await Promise.all([first, second])).every(r => r.data.ok)).toBe(true)
    expect(refreshes).toBe(1)
    expect(getAccessToken()).toBe('new-token')
    expect(storage.setItem).not.toHaveBeenCalled()
  })

  it('restores a page reload from the cookie without reading stored tokens', async () => {
    let refreshes = 0
    api.defaults.adapter = async config => {
      expect(config.url).toBe('/auth/refresh')
      expect(config.data).toBeUndefined()
      refreshes++
      return { data: { accessToken: 'restored', user: account }, status: 200, statusText: 'OK', headers: {}, config }
    }
    await Promise.all([useAuthStore.getState().fetchMe(), useAuthStore.getState().fetchMe()])
    expect(refreshes).toBe(1)
    expect(useAuthStore.getState().user?.id).toBe(account.id)
    expect(getAccessToken()).toBe('restored')
    expect(storage.removeItem).toHaveBeenCalledWith('refresh_token')
    expect(storage.setItem).not.toHaveBeenCalled()
  })

  it('provides a recoverable initialization error on temporary network failure', async () => {
    api.defaults.adapter = async () => { throw Object.assign(new Error('Offline'), { isAxiosError: true }) }
    await useAuthStore.getState().fetchMe()
    expect(useAuthStore.getState().initializationError).toContain('retry')
    expect(events).not.toHaveBeenCalled()
  })

  it('expires a rejected session without retrying the original request in a loop', async () => {
    setAccessToken('revoked')
    let calls = 0
    api.defaults.adapter = async config => { calls++; throw failure(401, config) }
    await expect(api.get('/profiles/me')).rejects.toMatchObject({ response: { status: 401 } })
    expect(calls).toBe(2)
    expect(getAccessToken()).toBeNull()
    expect(events).toHaveBeenCalledTimes(1)
  })

  it('does not refresh after invalid login credentials', async () => {
    const urls: unknown[] = []
    api.defaults.adapter = async config => { urls.push(config.url); throw failure(401, config) }
    await expect(api.post('/auth/login', { email: 'wrong', password: 'wrong' })).rejects.toBeDefined()
    expect(urls).toEqual(['/auth/login'])
  })

  it('does not resurrect an old in-flight refresh over an explicitly installed session', async () => {
    let release!: () => void
    const gate = new Promise<void>(resolve => { release = resolve })
    api.defaults.adapter = async config => {
      await gate
      return { data: { accessToken: 'old-session', user: account }, status: 200, statusText: 'OK', headers: {}, config }
    }
    const pending = refreshSession()
    setAccessToken('explicit-login')
    release()
    await expect(pending).rejects.toThrow('Session changed')
    expect(getAccessToken()).toBe('explicit-login')
  })

  it('does not expire a newer login when an older refresh is rejected', async () => {
    setAccessToken('old-access')
    let rejectRefresh!: () => void
    let started!: () => void
    const waiting = new Promise<void>(resolve => { started = resolve })
    const gate = new Promise<void>(resolve => { rejectRefresh = resolve })
    api.defaults.adapter = async config => {
      if (config.url === '/auth/refresh') { started(); await gate }
      throw failure(401, config)
    }
    const request = api.get('/profiles/me')
    await waiting
    useAuthStore.getState().acceptSession({ accessToken: 'new-login', user: account as never })
    rejectRefresh()
    await expect(request).rejects.toBeDefined()
    expect(getAccessToken()).toBe('new-login')
    expect(events).not.toHaveBeenCalled()
  })

  it('retries a delayed stale-token 401 with the current token without rotating again', async () => {
    setAccessToken('expired')
    let release!: () => void
    let started!: () => void
    const waiting = new Promise<void>(resolve => { started = resolve })
    const gate = new Promise<void>(resolve => { release = resolve })
    let refreshes = 0
    api.defaults.adapter = async config => {
      if (config.url === '/auth/refresh') {
        refreshes++
        return { data: { accessToken: 'current', user: account }, status: 200, statusText: 'OK', headers: {}, config }
      }
      if (config.url === '/slow' && config.headers.Authorization === 'Bearer expired') {
        started(); await gate; throw failure(401, config)
      }
      if (config.headers.Authorization !== 'Bearer current') throw failure(401, config)
      return { data: { ok: true }, status: 200, statusText: 'OK', headers: {}, config }
    }
    const slow = api.get('/slow')
    await waiting
    await api.get('/fast')
    release()
    expect((await slow).data.ok).toBe(true)
    expect(refreshes).toBe(1)
  })
})
