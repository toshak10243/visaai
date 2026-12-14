'use client'

import { create } from 'zustand'
import axios from 'axios'
import { api, clearLegacyTokens, getAccessToken, logoutSession, refreshSession, setAccessToken } from '@/lib/axios'
import type { AuthSession } from '@/lib/axios'
import type { AuthUser } from '@/lib/auth.types'
export type { AuthUser } from '@/lib/auth.types'

interface AuthState {
  user: AuthUser | null
  isLoading: boolean
  isInitialized: boolean
  initializationError: string | null
  login: (email: string, password: string, rememberMe?: boolean) => Promise<void>
  register: (data: RegisterData) => Promise<void>
  logout: () => Promise<void>
  fetchMe: () => Promise<void>
  acceptSession: (session: AuthSession) => void
  setUser: (user: AuthUser | null) => void
}
interface RegisterData { firstName: string; lastName: string; email: string; password: string }
let initialization: Promise<void> | null = null

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  isLoading: false,
  isInitialized: false,
  initializationError: null,

  acceptSession: (session) => {
    setAccessToken(session.accessToken)
    clearLegacyTokens()
    set({ user: session.user, isInitialized: true, initializationError: null })
  },

  login: async (email, password, rememberMe = false) => {
    set({ isLoading: true })
    try {
      if (initialization) await initialization
      const { data } = await api.post<AuthSession>('/auth/login', { email, password, rememberMe })
      get().acceptSession(data)
    } finally { set({ isLoading: false }) }
  },

  register: async (data) => {
    set({ isLoading: true })
    try { await api.post('/auth/register', data) }
    finally { set({ isLoading: false }) }
  },

  logout: async () => {
    await logoutSession()
    set({ user: null, isInitialized: true, initializationError: null })
  },

  fetchMe: () => {
    if (initialization) return initialization
    const previousToken = getAccessToken()
    initialization = (async () => {
      clearLegacyTokens()
      set({ initializationError: null })
      try {
        const user = previousToken
          ? (await api.get<AuthUser>('/auth/me')).data
          : (await refreshSession()).user
        // Explicit login/OTP completion may have installed a newer session.
        if (!get().user) set({ user })
        set({ isInitialized: true })
      } catch (error) {
        if (get().user) return
        if (axios.isAxiosError(error) && error.response?.status === 401) {
          setAccessToken(null)
          set({ user: null, isInitialized: true })
        } else {
          set({ isInitialized: true, initializationError: 'Could not connect to your account. Please retry.' })
        }
      }
    })().finally(() => { initialization = null })
    return initialization
  },

  setUser: (user) => set({ user }),
}))
