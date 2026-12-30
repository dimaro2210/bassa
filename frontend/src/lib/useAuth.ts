import { createContext, useContext } from 'react'
import type { Me } from './types'

export interface StudentRegistrationPayload {
  full_name: string
  matric_number: string
  email: string
  department: string
  level: string
  password: string
}

export interface AdminSetupPayload {
  username?: string
  full_name?: string
  new_password: string
}

export interface AuthState {
  me: Me | null // null while the first check is loading
  login: (identifier: string, password: string) => Promise<Me | null>
  registerStudent: (payload: StudentRegistrationPayload) => Promise<Me | null>
  verifyEmail: (code: string) => Promise<Me | null>
  resendVerification: () => Promise<string>
  forgotPassword: (identifier: string) => Promise<string>
  resetPassword: (identifier: string, code: string, newPassword: string) => Promise<string>
  completeSetup: (payload: AdminSetupPayload) => Promise<void>
  refreshMe: () => Promise<void>
  logout: () => Promise<void>
}

export const AuthContext = createContext<AuthState | null>(null)

export function useAuth(): AuthState {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>')
  return context
}

/** First name for the header, for example "Ada" from "Ada Okafor". */
export function firstName(me: Me | null): string | null {
  return me?.authenticated ? me.name.split(' ')[0] || me.name : null
}
