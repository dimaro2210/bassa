import { ArrowLeft, Eye, EyeOff, GraduationCap, UserRound } from 'lucide-react'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ApiError, apiPost } from '../../lib/api'
import { ICON } from '../../lib/icons'
import type { Me } from '../../lib/types'
import { useAuth } from '../../lib/useAuth'
import CodeForm, { problemText } from '../control/CodeForm'
import { field } from '../control/styles'
import UsernameField, { usernameFrom } from './UsernameField'
import MembershipForm from './MembershipForm'
import type { MembershipDetails } from './MembershipForm'

type Step = 'email' | 'code' | 'password' | 'member' | 'matric' | 'exists'

const ORDER: Step[] = ['email', 'code', 'password', 'member']
/** Back from each step. A confirmed email stays confirmed for half an hour. */
const BEFORE: Record<Step, Step> = { email: 'email', code: 'email', password: 'email', member: 'password', matric: 'member', exists: 'email' }
const TITLES: Record<Step, string> = {
  email: 'What is your email?',
  code: 'Check your email',
  password: 'About you',
  member: 'Are you a member of BASSA?',
  matric: 'Your student details',
  exists: 'You already have an account',
}

function strength(password: string): { score: number; label: string } {
  let score = 0
  if (password.length >= 8) score++
  if (password.length >= 12) score++
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score++
  if (/\d/.test(password) && /[^\w\s]/.test(password)) score++
  const usable = password.length >= 8 && /[a-z]/i.test(password) && /\d/.test(password)
  if (!usable) return { score: Math.min(score, 1), label: 'Use 8 or more characters, with a letter and a number' }
  return { score: Math.max(score, 2), label: ['', '', 'Good enough', 'Strong', 'Very strong'][Math.max(score, 2)] }
}

/** Email, code, password, then membership. The account is only made at the end. */
export default function SignUp({ onDone, onLogin }: { onDone: () => void; onLogin: (email: string) => void }) {
  const { refreshMe } = useAuth()
  const [step, setStep] = useState<Step>('email')
  const [email, setEmail] = useState('')
  const [name, setName] = useState('')
  const [username, setUsername] = useState('')
  const [ownUsername, setOwnUsername] = useState(false)
  const [password, setPassword] = useState('')
  const [again, setAgain] = useState('')
  const [show, setShow] = useState(false)
  const [agreed, setAgreed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const quality = strength(password)
  const at = step === 'matric' ? 3 : ORDER.indexOf(step)

  function go(next: Step) {
    setProblem(null)
    setStep(next)
  }

  async function sendCode() {
    await apiPost('/auth/signup/start/', { email: email.trim() })
  }

  async function run(action: () => Promise<void>) {
    setBusy(true)
    setProblem(null)
    try {
      await action()
    } catch (error) {
      setProblem(problemText(error))
    }
    setBusy(false)
  }

  async function finish(details: MembershipDetails | null) {
    try {
      await apiPost<Me>('/auth/signup/finish/', {
        full_name: name.trim(),
        username,
        password,
        accept_terms: agreed,
        is_member: details !== null,
        ...details,
      })
    } catch (error) {
      // Something on an earlier step needs fixing: go there with the reason.
      const wrong = error instanceof ApiError ? error.fields.step?.[0] : undefined
      if (!(error instanceof ApiError) || (wrong !== 'email' && wrong !== 'password')) throw error
      setStep(wrong)
      setProblem(error.message)
      return
    }
    await refreshMe()
    onDone()
  }

  return (
    <div className="card p-6 sm:p-8">
      {step !== 'exists' && (
        <div className="mb-6 flex items-center gap-3">
          {step !== 'email' && (
            <button
              type="button"
              onClick={() => go(BEFORE[step])}
              aria-label="Back"
              className="-ml-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full hover:bg-fg/5"
            >
              <ArrowLeft size={ICON.md} aria-hidden />
            </button>
          )}
          <div className="flex flex-1 gap-1.5" role="img" aria-label={`Step ${at + 1} of ${ORDER.length}`}>
            {ORDER.map((name, index) => (
              <span key={name} className={`h-1.5 flex-1 rounded-full ${index <= at ? 'bg-brand-strong' : 'bg-line'}`} />
            ))}
          </div>
        </div>
      )}
      <h2 className="mb-4 text-2xl font-bold text-heading">{TITLES[step]}</h2>
      {problem && (
        <p role="alert" className="mb-4 font-semibold text-signal">
          {problem}
        </p>
      )}

      {step === 'email' && (
        <form
          onSubmit={(event: FormEvent) => {
            event.preventDefault()
            void run(async () => {
              await sendCode()
              go('code')
            })
          }}
          className="space-y-4"
        >
          <label className="block">
            <span className="mb-1 block font-semibold text-fg">Email address</span>
            <input
              required
              autoFocus
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={field}
            />
            <span className="mt-1 block text-sm text-fg-muted">We send a code to make sure it is yours. Use your school email if you have one.</span>
          </label>
          <button type="submit" disabled={busy} className="btn-maroon w-full">
            {busy ? 'Sending…' : 'Send code'}
          </button>
        </form>
      )}

      {step === 'code' && (
        <CodeForm
          email={email.trim()}
          button="Continue"
          onResend={sendCode}
          onConfirm={async (code) => {
            const answer = await apiPost<{ account_exists: boolean }>('/auth/signup/verify/', { email: email.trim(), code })
            go(answer?.account_exists ? 'exists' : 'password')
          }}
        />
      )}

      {step === 'exists' && (
        <div className="space-y-4">
          <p className="text-fg-muted">{email.trim()} is already on BASSA. Log in, or reset your password if you forgot it.</p>
          <button type="button" onClick={() => onLogin(email.trim())} className="btn-maroon w-full">
            Log in
          </button>
        </div>
      )}

      {step === 'password' && (
        <form
          onSubmit={(event: FormEvent) => {
            event.preventDefault()
            if (name.trim().split(/\s+/).length < 2) setProblem('Enter your first name and surname.')
            else if (quality.score < 2) setProblem(quality.label)
            else if (password !== again) setProblem('The two passwords are different.')
            else go('member')
          }}
          className="space-y-4"
        >
          <label className="block">
            <span className="mb-1 block font-semibold text-fg">First name and surname</span>
            <input
              required
              autoFocus
              autoComplete="name"
              value={name}
              onChange={(e) => {
                setName(e.target.value)
                // Suggested from the name until they type their own.
                if (!ownUsername) setUsername(usernameFrom(e.target.value))
              }}
              className={field}
            />
          </label>
          <UsernameField
            value={username}
            onChange={(next) => {
              setOwnUsername(true)
              setUsername(next)
            }}
          />
          <div>
            <label htmlFor="new-password" className="mb-1 block font-semibold text-fg">
              Password
            </label>
            <div className="relative">
              <input
                id="new-password"
                required
                type={show ? 'text' : 'password'}
                autoComplete="new-password"
                aria-describedby="password-quality"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={`${field} !pr-12`}
              />
              <button
                type="button"
                onClick={() => setShow(!show)}
                aria-pressed={show}
                aria-label={show ? 'Hide password' : 'Show password'}
                className="absolute right-0.5 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-fg-muted hover:text-fg"
              >
                {show ? <EyeOff size={ICON.md} aria-hidden /> : <Eye size={ICON.md} aria-hidden />}
              </button>
            </div>
            <div aria-hidden className="mt-2 flex gap-1.5">
              {[1, 2, 3, 4].map((n) => (
                <span
                  key={n}
                  className={`h-1 flex-1 rounded-full ${password && n <= Math.max(quality.score, 1) ? (quality.score < 2 ? 'bg-signal' : 'bg-success') : 'bg-line'}`}
                />
              ))}
            </div>
            <p id="password-quality" className="mt-1 text-sm text-fg-muted">
              {quality.label}
            </p>
          </div>
          <label className="block">
            <span className="mb-1 block font-semibold text-fg">Password again</span>
            <input
              required
              type={show ? 'text' : 'password'}
              autoComplete="new-password"
              value={again}
              onChange={(e) => setAgain(e.target.value)}
              className={field}
            />
          </label>
          <label className="flex items-start gap-3 text-fg">
            <input type="checkbox" required checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-1 h-5 w-5 shrink-0 accent-brand-strong" />
            <span>
              I agree to the{' '}
              <Link to="/terms" target="_blank" className="font-semibold text-link underline">
                terms
              </Link>{' '}
              and the{' '}
              <Link to="/privacy" target="_blank" className="font-semibold text-link underline">
                privacy notice
              </Link>
              .
            </span>
          </label>
          <button type="submit" className="btn-maroon w-full">
            Continue
          </button>
        </form>
      )}

      {step === 'member' && (
        <div className="space-y-3">
          <p className="text-fg-muted">BASSA is the students' association of the Faculty of Basic and Applied Sciences.</p>
          <Choice icon={GraduationCap} title="Yes, I am a BASSA member" text="We check your matric number next." onClick={() => go('matric')} disabled={busy} />
          <Choice
            icon={UserRound}
            title="No, I am not a member"
            text="You get a guest account, and can ask to be checked later."
            onClick={() => void run(() => finish(null))}
            disabled={busy}
          />
        </div>
      )}

      {step === 'matric' && <MembershipForm button="Create account" onSubmit={finish} />}
    </div>
  )
}

function Choice({
  icon: Icon,
  title,
  text,
  onClick,
  disabled,
}: {
  icon: typeof GraduationCap
  title: string
  text: string
  onClick: () => void
  disabled: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex w-full items-center gap-4 rounded-2xl p-4 text-left ring-1 ring-line transition-colors hover:bg-canvas hover:ring-link disabled:opacity-50"
    >
      <Icon size={ICON.lg} className="shrink-0 text-link" aria-hidden />
      <span>
        <span className="block font-bold text-fg">{title}</span>
        <span className="block text-sm text-fg-muted">{text}</span>
      </span>
    </button>
  )
}
