import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { apiGet, apiPost } from './api'
import type { Me } from './types'
import { AuthContext } from './useAuth'

/**
 * Knows who is signed in. The first /auth/me/ call also gives the browser
 * its CSRF cookie, which every later POST needs. Read it with useAuth().
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me | null>(null)

  useEffect(() => {
    apiGet<Me>('/auth/me/')
      .then(setMe)
      .catch(() => setMe({ authenticated: false }))
  }, [])

  const login = useCallback(async (email: string, password: string) => {
    const result = await apiPost<Me>('/auth/login/', { email, password })
    if (result) setMe(result)
  }, [])

  const logout = useCallback(async () => {
    await apiPost('/auth/logout/')
    setMe({ authenticated: false })
    // Django rotates the CSRF token on login and logout; fetch a fresh one.
    await apiGet<Me>('/auth/me/').catch(() => undefined)
  }, [])

  const value = useMemo(() => ({ me, login, logout }), [me, login, logout])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
