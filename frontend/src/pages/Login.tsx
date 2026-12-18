import { Eye, EyeOff, LogIn, UserPlus } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import PageHero from '../components/ui/PageHero'
import { ApiError, useApi } from '../lib/api'
import { ICON } from '../lib/icons'
import type { DepartmentSummary } from '../lib/types'
import { useAuth } from '../lib/useAuth'

/** Only allow redirects inside this site, never to another domain. */
function safeNext(next: string | null): string {
  return next && next.startsWith('/') && !next.startsWith('//') ? next : '/account'
}

const inputClass =
  'min-h-12 w-full rounded-xl border-2 border-line bg-card px-4 text-base text-fg outline-none transition-colors duration-150 placeholder:text-fg-muted focus:border-link'

/** A1: sign in with Matric Number or Email, or register as a student voter. */
export default function Login() {
  const { me, login, registerStudent } = useAuth()
  const { data: departments } = useApi<DepartmentSummary[]>('/departments/')
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const next = safeNext(params.get('next'))

  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)

  // Registration fields
  const [fullName, setFullName] = useState('')
  const [matricNumber, setMatricNumber] = useState('')
  const [email, setEmail] = useState('')
  const [department, setDepartment] = useState('')
  const [level, setLevel] = useState('100L')

  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const errorRef = useRef<HTMLParagraphElement>(null)

  useEffect(() => {
    if (error) errorRef.current?.focus()
  }, [error])

  if (me?.authenticated) return <Navigate to={next} replace />

  async function submit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    if (mode === 'login') {
      if (!identifier.trim() || !password) {
        setError('Enter your matric number or email and password.')
        return
      }
      setSubmitting(true)
      try {
        const loggedIn = await login(identifier.trim(), password)
        if (loggedIn?.authenticated && loggedIn.must_change_password) {
          navigate('/control/setup', { replace: true })
        } else {
          navigate(next, { replace: true })
        }
      } catch (err) {
        if (err instanceof ApiError && err.status === 429) {
          setError('Too many attempts. Wait one minute, then try again.')
        } else if (err instanceof ApiError && err.status !== 403) {
          setError(err.message)
        } else {
          setError("Couldn't sign you in. Refresh the page and try again.")
        }
      } finally {
        setSubmitting(false)
      }
      return
    }

    if (!fullName.trim() || !matricNumber.trim() || !email.trim() || !password) {
      setError('Full name, matric number, email, and password are required.')
      return
    }
    setSubmitting(true)
    try {
      await registerStudent({
        full_name: fullName.trim(),
        matric_number: matricNumber.trim().toUpperCase(),
        email: email.trim(),
        department,
        level,
        password,
      })
      navigate(next, { replace: true })
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message)
      } else {
        setError("Couldn't complete student registration. Refresh and try again.")
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <>
      <PageHero
        title={mode === 'login' ? 'Log In' : 'Student Registration'}
        subtitle={
          next.startsWith('/voice')
            ? 'Please sign in with your Matric Number or Student Email to access Student Voice.'
            : 'Students log in with Matric Number to vote or contest; executives & admins can use email.'
        }
        crumbs={[{ label: mode === 'login' ? 'Log In' : 'Register' }]}
      />
      <section className="mx-auto max-w-lg px-4 py-12 sm:py-16">
        <div className="mb-4 grid grid-cols-2 gap-2 rounded-2xl border border-line bg-card p-1.5 shadow-card">
          <button
            type="button"
            onClick={() => {
              setMode('login')
              setError(null)
            }}
            className={`min-h-11 rounded-xl px-4 text-sm font-semibold transition-colors ${
              mode === 'login' ? 'bg-brand-strong text-white' : 'text-fg-muted hover:text-fg'
            }`}
          >
            Log In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register')
              setError(null)
            }}
            className={`min-h-11 rounded-xl px-4 text-sm font-semibold transition-colors ${
              mode === 'register' ? 'bg-brand-strong text-white' : 'text-fg-muted hover:text-fg'
            }`}
          >
            New Student Sign Up
          </button>
        </div>

        <form
          onSubmit={submit}
          noValidate
          className="card space-y-5 p-6 sm:p-8"
          aria-describedby={error ? 'login-error' : undefined}
        >
          {error && (
            <p
              id="login-error"
              ref={errorRef}
              tabIndex={-1}
              role="alert"
              className="rounded-xl border-2 border-signal p-3 font-semibold text-signal"
            >
              {error}
            </p>
          )}

          {mode === 'login' ? (
            <div>
              <label htmlFor="identifier" className="mb-1.5 block font-semibold">
                Matric Number or Email
              </label>
              <input
                id="identifier"
                type="text"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                placeholder="e.g. UAT26/03/04/0001 or firstname.surname@student.uat.edu.ng"
                required
                value={identifier}
                onChange={(event) => setIdentifier(event.target.value)}
                className={inputClass}
              />
            </div>
          ) : (
            <>
              <div>
                <label htmlFor="full-name" className="mb-1.5 block font-semibold">
                  Full Name
                </label>
                <input
                  id="full-name"
                  type="text"
                  required
                  placeholder="Surname Firstname"
                  value={fullName}
                  onChange={(event) => setFullName(event.target.value)}
                  className={inputClass}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="matric-number" className="mb-1.5 block font-semibold">
                    Matric Number
                  </label>
                  <input
                    id="matric-number"
                    type="text"
                    required
                    placeholder="UAT26/03/04/0001"
                    value={matricNumber}
                    onChange={(event) => setMatricNumber(event.target.value)}
                    className={inputClass}
                  />
                  <p className="mt-1 text-xs text-fg-muted">
                    Format: UATYY/03/DEPT/0000 (01 BCH, 02 BIO, 03 CHM, 04 CSC, 05 MTH, 06 MCB, 07 PHY)
                  </p>
                </div>
                <div>
                  <label htmlFor="student-level" className="mb-1.5 block font-semibold">
                    Level
                  </label>
                  <select
                    id="student-level"
                    value={level}
                    onChange={(event) => setLevel(event.target.value)}
                    className={inputClass}
                  >
                    {['100L', '200L', '300L', '400L', '500L'].map((lvl) => (
                      <option key={lvl} value={lvl}>
                        {lvl}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="student-dept" className="mb-1.5 block font-semibold">
                  Department
                </label>
                <select
                  id="student-dept"
                  value={department}
                  onChange={(event) => setDepartment(event.target.value)}
                  className={inputClass}
                >
                  <option value="">Select department</option>
                  {departments?.map((d) => (
                    <option key={d.slug} value={d.slug}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="reg-email" className="mb-1.5 block font-semibold">
                  Email Address
                </label>
                <input
                  id="reg-email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  placeholder="firstname.surname@student.uat.edu.ng"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className={inputClass}
                />
              </div>
            </>
          )}

          <div>
            <label htmlFor="password" className="mb-1.5 block font-semibold">
              Password
            </label>
            <div className="relative">
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className={`${inputClass} pr-14`}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-pressed={showPassword}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-fg-muted transition-colors duration-150 hover:bg-link/10 hover:text-link"
              >
                {showPassword ? <EyeOff size={ICON.md} aria-hidden /> : <Eye size={ICON.md} aria-hidden />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="btn-maroon w-full disabled:cursor-wait disabled:opacity-70"
          >
            {mode === 'login' ? <LogIn size={ICON.md} aria-hidden /> : <UserPlus size={ICON.md} aria-hidden />}
            {submitting
              ? mode === 'login'
                ? 'Logging In...'
                : 'Creating Student Account...'
              : mode === 'login'
                ? 'Log In'
                : 'Register & Continue'}
          </button>

          <p className="text-sm text-fg-muted">
            Students sign in with their Matric Number to cast a one-time vote or contest electoral offices.
          </p>
        </form>
      </section>
    </>
  )
}
