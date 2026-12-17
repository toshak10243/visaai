import axios from 'axios'
import type { AuthUser } from '@/lib/auth.types'

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1'
export interface AuthSession { accessToken: string; user: AuthUser }

// Access credentials live only in memory; refresh credentials are HttpOnly cookies.
let accessToken: string | null = null
let sessionGeneration = 0
let refreshPromise: Promise<AuthSession> | null = null

export function setAccessToken(token: string | null) {
  sessionGeneration += 1
  accessToken = token
}
export function getAccessToken() { return accessToken }

export function clearLegacyTokens() {
  if (typeof window === 'undefined') return
  for (const name of ['access_token', 'refresh_token']) {
    try { window.sessionStorage.removeItem(name) } catch { /* Storage may be disabled. */ }
    try { window.localStorage.removeItem(name) } catch { /* Storage may be disabled. */ }
  }
}

export const api = axios.create({
  baseURL: API_URL,
  withCredentials: true,
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
})

export function refreshSession(): Promise<AuthSession> {
  if (refreshPromise) return refreshPromise
  const generation = sessionGeneration
  const perform = async () => {
    const { data } = await api.post<AuthSession>('/auth/refresh')
    if (generation !== sessionGeneration) throw new Error('Session changed during refresh')
    accessToken = data.accessToken
    return data
  }
  // Serialize rotating-cookie refresh across tabs where Web Locks is available.
  const task = (async () => {
    if (typeof navigator !== 'undefined' && navigator.locks) {
      return await navigator.locks.request('abroados-session-refresh', perform)
    }
    return perform()
  })()
  refreshPromise = task.finally(() => { refreshPromise = null })
  return refreshPromise
}

export async function logoutSession() {
  if (refreshPromise) await refreshPromise.catch(() => undefined)
  await api.post('/auth/logout')
  setAccessToken(null)
  clearLegacyTokens()
}

api.interceptors.request.use((config) => {
  // Let the browser encode multipart boundaries. A JSON default makes Axios
  // serialize FormData into an object and turns the file into a rejected DTO key.
  if (typeof FormData !== 'undefined' && config.data instanceof FormData) {
    config.headers.delete('Content-Type')
  }
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`
  else config.headers.delete('Authorization')
  return config
})

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config
    const url: string = original?.url ?? ''
    const isAuthAction = ['/auth/login', '/auth/register', '/auth/refresh', '/auth/logout', '/auth/send-otp', '/auth/verify-otp', '/auth/forgot-password', '/auth/reset-password', '/auth/forgot-username'].includes(url)
    if (!original || error.response?.status !== 401 || original._retry || isAuthAction) {
      return Promise.reject(error)
    }
    original._retry = true
    // A slow response can belong to a token that another request already renewed.
    // Reuse the current access credential before rotating the shared cookie again.
    if (accessToken && original.headers?.Authorization !== `Bearer ${accessToken}`) {
      return api(original)
    }
    const generation = sessionGeneration
    try {
      await refreshSession()
    } catch (refreshError) {
      // Network/server failures are recoverable; do not silently discard a session.
      if (generation === sessionGeneration && axios.isAxiosError(refreshError) && refreshError.response?.status === 401) {
        setAccessToken(null)
        if (typeof window !== 'undefined') window.dispatchEvent(new Event('abroados:session-expired'))
      }
      return Promise.reject(refreshError)
    }
    return api(original)
  },
)
