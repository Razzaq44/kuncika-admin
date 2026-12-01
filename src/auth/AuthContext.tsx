import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { ApiError, asApiError } from '../api/errors'
import * as queries from '../api/queries'
import { refreshSession } from '../api/client'
import { clearTokens, getAccessToken, getRefreshToken, setTokens } from '../api/session'
import { isStaff } from '../lib/permissions'

type AuthValue = {
  profile: queries.Profile | null
  restoring: boolean
  login: (email: string, password: string) => Promise<queries.Profile>
  logout: () => Promise<void>
  replaceProfile: (profile: queries.Profile) => void
}

const AuthContext = createContext<AuthValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<queries.Profile | null>(null)
  const [restoring, setRestoring] = useState(true)

  useEffect(() => {
    const restore = async () => {
      if (getAccessToken() === null && getRefreshToken() === null) return
      if (getAccessToken() === null && !(await refreshSession())) return
      try {
        const me = await queries.getMe()
        if (isStaff(me.data.role)) setProfile(me.data)
        else clearTokens()
      } catch {
        // A failed profile read leaves the visitor on the sign-in page.
      }
    }
    void restore().finally(() => setRestoring(false))
  }, [])

  const login = useCallback(async (email: string, password: string) => {
    const pair = await queries.login(email, password)
    if (!isStaff(pair.data.user.role)) throw new ApiError(403, 'not_staff', 'This account does not have back-office access. Customers rent cars on the storefront.')
    setTokens(pair.data.access_token, pair.data.refresh_token)
    try {
      const me = await queries.getMe()
      setProfile(me.data)
      return me.data
    } catch (error) {
      clearTokens()
      throw asApiError(error)
    }
  }, [])

  const logout = useCallback(async () => {
    const refreshToken = getRefreshToken()
    try {
      if (refreshToken) await queries.logout(refreshToken)
    } catch {
      // Signing out locally still ends this browser's session.
    }
    clearTokens()
    setProfile(null)
  }, [])

  const value = useMemo<AuthValue>(() => ({ profile, restoring, login, logout, replaceProfile: setProfile }), [profile, restoring, login, logout])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthValue {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth needs an AuthProvider')
  return value
}
