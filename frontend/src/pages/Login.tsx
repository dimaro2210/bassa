import { CheckCircle2, Eye, EyeOff, KeyRound, LogIn, MailCheck, RefreshCw, UserPlus } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import PageHero from '../components/ui/PageHero'
import { adminUrl } from '../lib/adminSite'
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

/** A1: sign in with Matric Number or Email, register with OTP verification, or reset a forgotten password. */
export default function Login() {
  const { me, login, registerStudent, verifyEmail, resendVerification, forgotPassword, resetPassword } = useAuth()
  const { data: departments } = useApi<DepartmentSummary[]>('/departments/')
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const next = safeNext(params.get('next'))

  const [mode, setMode] = useState<'login' | 'register' | 'forgot' | 'reset'>('login')
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)

  // Registration fields
  const [fullName, setFullName] = useState('')
  const [matricNumber, setMatricNumber] = useState('')
  const [email, setEmail] = useState('')
  const [department, setDepartment] = useState('')
  const [level, setLevel] = useState('100L')
  const [acceptedTerms, setAcceptedTerms] = useState(false)

  // OTP Verification & Password Reset fields
  const [otpCode, setOtpCode] = useState('')
  const [resetNewPassword, setResetNewPassword] = useState('')
  const [infoMsg, setInfoMsg] = useState<string | null>(null)
  const [resending, setResending] = useState(false)

  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const errorRef = useRef<HTMLParagraphElement>(null)

  useEffect(() => {
    if (error) errorRef.current?.focus()
  }, [error])

  if (me?.authenticated && me.email_verified !== false) {
    return <Navigate to={next} replace />
  }

  async function handleVerifyOtp(event: FormEvent) {
    event.preventDefault()
    setError(null)
    setInfoMsg(null)
    if (otpCode.trim().length !== 6) {
      setError('Enter the 6-digit verification code sent to your email.')
      return
    }
    setSubmitting(true)
    try {
      await verifyEmail(otpCode.trim())
      navigate(next, { replace: true })
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Verification failed. Check the code and try again.')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleResendOtp() {
    setError(null)
    setInfoMsg(null)
    setResending(true)
    try {
      const msg = await resendVerification()
      setInfoMsg(msg)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not resend verification code.')
    } finally {
      setResending(false)
    }
  }

  if (me?.authenticated && me.email_verified === false) {
    return (
      <>
        <PageHero
          title="Verify Your Email"
          subtitle={`Enter the 6-digit code sent to ${me.email} to unlock voting and nominations.`}
          crumbs={[{ label: 'Verify Email' }]}
        />
        <section className="mx-auto max-w-lg px-4 py-12 sm:py-16">
          <form onSubmit={handleVerifyOtp} noValidate className="card space-y-5 p-6 sm:p-8">
            <div className="flex items-center gap-3">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-strong text-white">
                <MailCheck size={ICON.lg} aria-hidden />
              </span>
              <div>
                <h2 className="text-lg font-bold text-heading">One more step, {me.name.split(' ')[0]}</h2>
                <p className="text-xs text-fg-muted">Verification expires in 15 minutes.</p>
              </div>
            </div>

            {error && (
              <p ref={errorRef} tabIndex={-1} role="alert" className="rounded-xl border-2 border-signal p-3 text-sm font-semibold text-signal">
                {error}
              </p>
            )}
            {infoMsg && (
              <p role="status" className="flex items-center gap-2 rounded-xl border border-brand-strong bg-brand-strong/10 p-3 text-sm font-semibold text-success">
                <CheckCircle2 size={ICON.md} aria-hidden /> {infoMsg}
              </p>
            )}

            <div>
              <label htmlFor="verify-otp" className="mb-1.5 block font-semibold">
                6-Digit Verification Code
              </label>
              <input
                id="verify-otp"
                type="text"
                inputMode="numeric"
                maxLength={6}
                placeholder="123456"
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                className={`${inputClass} text-center font-mono text-xl tracking-[0.35em]`}
              />
            </div>

            <button type="submit" disabled={submitting} className="btn-maroon w-full">
              <MailCheck size={ICON.md} aria-hidden />
              {submitting ? 'Verifying...' : 'Verify Email & Continue'}
            </button>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-sm">
              <button
                type="button"
                disabled={resending}
                onClick={handleResendOtp}
                className="inline-flex items-center gap-1.5 font-semibold text-link hover:underline disabled:opacity-60"
              >
                <RefreshCw size={14} aria-hidden />
                {resending ? 'Sending...' : 'Resend 6-digit code'}
              </button>
              <Link to={next} className="text-fg-muted hover:text-fg hover:underline">
                Verify later
              </Link>
            </div>
          </form>
        </section>
      </>
    )
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    setInfoMsg(null)

    if (mode === 'login') {
      if (!identifier.trim() || !password) {
        setError('Enter your matric number or email and password.')
        return
      }
      setSubmitting(true)
      try {
        const loggedIn = await login(identifier.trim(), password)
        if (loggedIn?.authenticated && loggedIn.must_change_password) {
          window.location.assign(adminUrl)
        } else if (loggedIn?.authenticated && loggedIn.email_verified === false) {
          setInfoMsg('Please verify your student email address to unlock voting.')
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

    if (mode === 'forgot') {
      if (!identifier.trim()) {
        setError('Enter your matric number or email address.')
        return
      }
      setSubmitting(true)
      try {
        const msg = await forgotPassword(identifier.trim())
        setInfoMsg(msg)
        setMode('reset')
      } catch (err) {
        setError(err instanceof ApiError ? err.message : 'Could not send reset code.')
      } finally {
        setSubmitting(false)
      }
      return
    }

    if (mode === 'reset') {
      if (!identifier.trim() || otpCode.trim().length !== 6 || !resetNewPassword) {
        setError('Enter your matric number/email, 6-digit reset code, and new password.')
        return
      }
      setSubmitting(true)
      try {
        const msg = await resetPassword(identifier.trim(), otpCode.trim(), resetNewPassword)
        setInfoMsg(msg)
        setPassword('')
        setOtpCode('')
        setResetNewPassword('')
        setMode('login')
      } catch (err) {
        setError(err instanceof ApiError ? err.message : 'Could not reset password.')
      } finally {
        setSubmitting(false)
      }
      return
    }

    if (!fullName.trim() || !matricNumber.trim() || !email.trim() || !password) {
      setError('Full name, matric number, email, and password are required.')
      return
    }
    if (!acceptedTerms) {
      setError('You must agree to the Terms & Conditions and Privacy Notice to register.')
      return
    }
    setSubmitting(true)
    try {
      const created = await registerStudent({
        full_name: fullName.trim(),
        matric_number: matricNumber.trim().toUpperCase(),
        email: email.trim(),
        department,
        level,
        password,
      })
      if (created?.authenticated && created.email_verified !== false) {
        navigate(next, { replace: true })
      }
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

  const pageTitle =
    mode === 'register'
      ? 'Student Registration'
      : mode === 'forgot' || mode === 'reset'
        ? 'Reset Password'
        : 'Log In'

  return (
    <>
      <PageHero
        title={pageTitle}
        subtitle={
          next.startsWith('/voice')
            ? 'Please sign in with your Matric Number or Student Email to access Student Voice.'
            : 'Students log in with Matric Number to vote or contest; executives & admins can use email.'
        }
        crumbs={[{ label: pageTitle }]}
      />
      <section className="mx-auto max-w-lg px-4 py-12 sm:py-16">
        <div className="mb-4 grid grid-cols-2 gap-2 rounded-2xl border border-line bg-card p-1.5 shadow-card">
          <button
            type="button"
            onClick={() => {
              setMode('login')
              setError(null)
              setInfoMsg(null)
            }}
            className={`min-h-11 rounded-xl px-4 text-sm font-semibold transition-colors ${
              mode === 'login' || mode === 'forgot' || mode === 'reset'
                ? 'bg-brand-strong text-white'
                : 'text-fg-muted hover:text-fg'
            }`}
          >
            Log In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register')
              setError(null)
              setInfoMsg(null)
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

          {infoMsg && (
            <p role="status" className="rounded-xl border border-brand-strong bg-brand-strong/10 p-3 text-sm font-semibold text-success">
              {infoMsg}
            </p>
          )}

          {(mode === 'login' || mode === 'forgot' || mode === 'reset') && (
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
          )}

          {mode === 'reset' && (
            <>
              <div>
                <label htmlFor="reset-code" className="mb-1.5 block font-semibold">
                  6-Digit Reset Code
                </label>
                <input
                  id="reset-code"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="123456"
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  className={`${inputClass} font-mono tracking-[0.25em]`}
                />
              </div>
              <div>
                <label htmlFor="reset-password" className="mb-1.5 block font-semibold">
                  New Password
                </label>
                <input
                  id="reset-password"
                  type="password"
                  autoComplete="new-password"
                  required
                  value={resetNewPassword}
                  onChange={(e) => setResetNewPassword(e.target.value)}
                  className={inputClass}
                />
              </div>
            </>
          )}

          {mode === 'register' && (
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

          {(mode === 'login' || mode === 'register') && (
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label htmlFor="password" className="font-semibold">
                  Password
                </label>
                {mode === 'login' && (
                  <button
                    type="button"
                    onClick={() => {
                      setMode('forgot')
                      setError(null)
                      setInfoMsg(null)
                    }}
                    className="inline-flex min-h-11 items-center text-sm font-semibold text-link hover:underline"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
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
          )}

          {mode === 'register' && (
            <label className="flex items-start gap-2.5 text-sm text-fg-muted">
              <input
                type="checkbox"
                checked={acceptedTerms}
                onChange={(e) => setAcceptedTerms(e.target.checked)}
                className="mt-1 h-4 w-4 rounded border-line"
              />
              <span>
                I agree to the{' '}
                <Link to="/terms" className="font-semibold text-link hover:underline">
                  Terms &amp; Conditions
                </Link>{' '}
                and{' '}
                <Link to="/privacy" className="font-semibold text-link hover:underline">
                  Privacy Notice (NDPA 2023)
                </Link>
                .
              </span>
            </label>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="btn-maroon w-full disabled:cursor-wait disabled:opacity-70"
          >
            {mode === 'login' ? (
              <LogIn size={ICON.md} aria-hidden />
            ) : mode === 'register' ? (
              <UserPlus size={ICON.md} aria-hidden />
            ) : (
              <KeyRound size={ICON.md} aria-hidden />
            )}
            {submitting
              ? 'Please wait...'
              : mode === 'login'
                ? 'Log In'
                : mode === 'register'
                  ? 'Register & Send Verification Code'
                  : mode === 'forgot'
                    ? 'Send 6-Digit Reset Code'
                    : 'Reset Password'}
          </button>

          {(mode === 'forgot' || mode === 'reset') && (
            <p className="text-center text-sm">
              <button
                type="button"
                onClick={() => {
                  setMode('login')
                  setError(null)
                }}
                className="font-semibold text-link hover:underline"
              >
                Back to Log In
              </button>
            </p>
          )}

          <p className="text-sm text-fg-muted">
            Students sign in with their verified Matric Number to cast a one-time vote or contest electoral offices.
          </p>
        </form>
      </section>
    </>
  )
}
