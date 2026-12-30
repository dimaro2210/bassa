import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { apiGet, apiPost } from './api'
import type { Me } from './types'
import type { AdminSetupPayload, StudentRegistrationPayload } from './useAuth'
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

  const login = useCallback(async (identifier: string, password: string) => {
    const result = await apiPost<Me>('/auth/login/', { identifier, password })
    if (result) setMe(result)
    return result
  }, [])

  const registerStudent = useCallback(async (payload: StudentRegistrationPayload) => {
    const result = await apiPost<Me>('/auth/register-student/', payload)
    if (result) setMe(result)
    return result
  }, [])

  const verifyEmail = useCallback(async (code: string) => {
    const result = await apiPost<Me>('/auth/verify-email/', { code })
    if (result) setMe(result)
    return result
  }, [])

  const resendVerification = useCallback(async () => {
    const result = await apiPost<{ detail: string }>('/auth/resend-verification/')
    return result?.detail ?? 'Verification code sent.'
  }, [])

  const forgotPassword = useCallback(async (identifier: string) => {
    const result = await apiPost<{ detail: string }>('/auth/forgot-password/', { identifier })
    return result?.detail ?? 'If an account matches, a reset code has been sent.'
  }, [])

  const resetPassword = useCallback(async (identifier: string, code: string, newPassword: string) => {
    const result = await apiPost<{ detail: string }>('/auth/reset-password/', {
      identifier,
      code,
      new_password: newPassword,
    })
    return result?.detail ?? 'Your password has been reset.'
  }, [])

  const completeSetup = useCallback(async (payload: AdminSetupPayload) => {
    const result = await apiPost<Me>('/auth/complete-setup/', payload)
    if (result) setMe(result)
  }, [])

  const refreshMe = useCallback(async () => {
    const result = await apiGet<Me>('/auth/me/')
    setMe(result)
  }, [])

  const logout = useCallback(async () => {
    await apiPost('/auth/logout/')
    setMe({ authenticated: false })
    // Django rotates the CSRF token on login and logout; fetch a fresh one.
    await apiGet<Me>('/auth/me/').catch(() => undefined)
  }, [])

  const value = useMemo(
    () => ({
      me,
      login,
      registerStudent,
      verifyEmail,
      resendVerification,
      forgotPassword,
      resetPassword,
      completeSetup,
      refreshMe,
      logout,
    }),
    [
      me,
      login,
      registerStudent,
      verifyEmail,
      resendVerification,
      forgotPassword,
      resetPassword,
      completeSetup,
      refreshMe,
      logout,
    ],
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
