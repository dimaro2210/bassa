import { Eye, EyeOff, LogIn } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import PageHero from '../components/ui/PageHero'
import { ApiError } from '../lib/api'
import { useAuth } from '../lib/useAuth'
import { ICON } from '../lib/icons'

/** Only allow redirects inside this site, never to another domain. */
function safeNext(next: string | null): string {
  return next && next.startsWith('/') && !next.startsWith('//') ? next : '/account'
}

const inputClass =
  'min-h-12 w-full rounded-xl border-2 border-line bg-card px-4 text-base text-fg outline-none transition-colors duration-150 placeholder:text-fg-muted focus:border-link'

/** A1: sign in with email and password. */
export default function Login() {
  const { me, login } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const next = safeNext(params.get('next'))
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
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
    if (!email.trim() || !password) {
      setError('Enter your email and password.')
      return
    }
    setSubmitting(true)
    try {
      await login(email.trim(), password)
      navigate(next, { replace: true })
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
  }

  return (
    <>
      <PageHero title="Log In" subtitle="For BASSA executives, editors and administrators." crumbs={[{ label: 'Log In' }]} />
      <section className="mx-auto max-w-md px-4 py-12 sm:py-16">
        <form onSubmit={submit} noValidate className="card space-y-5 p-6 sm:p-8" aria-describedby={error ? 'login-error' : undefined}>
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

          <div>
            <label htmlFor="email" className="mb-1.5 block font-semibold">
              Email
            </label>
            <input
              id="email"
              type="email"
              inputMode="email"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="password" className="mb-1.5 block font-semibold">
              Password
            </label>
            <div className="relative">
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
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

          <button type="submit" disabled={submitting} className="btn-maroon w-full disabled:cursor-wait disabled:opacity-70">
            <LogIn size={ICON.md} aria-hidden />
            {submitting ? 'Logging In' : 'Log In'}
          </button>

          <p className="text-sm text-fg-muted">
            Forgot your password? Ask a BASSA super admin to reset it. Student and alumni accounts are coming
            later.
          </p>
        </form>
      </section>
    </>
  )
}
