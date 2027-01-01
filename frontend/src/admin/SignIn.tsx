import { ArrowLeft } from 'lucide-react'
import { useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { field } from '../components/control/styles'
import { siteUrl } from '../lib/adminSite'
import PasskeyButton from '../components/auth/PasskeyButton'
import CodeForm, { problemText } from '../components/control/CodeForm'
import { ApiError, apiPost } from '../lib/api'
import { ICON } from '../lib/icons'
import { useAuth } from '../lib/useAuth'

function Frame({ title, intro, children }: { title: string; intro: string; children: ReactNode }) {
  return (
    <main className="flex min-h-dvh items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="rounded-[28px] bg-card p-6 sm:p-9">
          <img src="/images/bassa-logo.webp" alt="BASSA" width={56} height={56} className="object-contain" />
          <h1 className="mt-6 text-3xl font-semibold tracking-tight text-heading">{title}</h1>
          <p className="mt-1 text-fg-muted">{intro}</p>
          <div className="mt-6">{children}</div>
        </div>
        <a href={siteUrl('/')} className="mx-auto mt-4 flex min-h-11 w-fit items-center gap-2 font-semibold text-fg-muted hover:text-fg">
          <ArrowLeft size={ICON.sm} aria-hidden /> Back to the BASSA site
        </a>
      </div>
    </main>
  )
}

function Problem({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="font-semibold text-signal">
      {children}
    </p>
  )
}

export function SignIn() {
  const { login, refreshMe } = useAuth()
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setProblem(null)
    try {
      await login(identifier.trim(), password)
    } catch (err) {
      setProblem(
        err instanceof ApiError && err.status !== 403
          ? err.message
          : 'You could not be signed in. Refresh the page and try again.',
      )
      setBusy(false)
    }
  }

  return (
    <Frame title="Admin sign in" intro="For BASSA admins only.">
      <form onSubmit={submit} className="space-y-4">
        <label className="block">
          <span className="mb-1 block font-semibold text-fg">Email or username</span>
          <input required autoFocus autoComplete="username" autoCapitalize="none" value={identifier} onChange={(e) => setIdentifier(e.target.value)} className={field} />
        </label>
        <label className="block">
          <span className="mb-1 block font-semibold text-fg">Password</span>
          <input required type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className={field} />
        </label>
        {problem && <Problem>{problem}</Problem>}
        <button type="submit" disabled={busy} className="btn-maroon w-full">
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
        <PasskeyButton onProblem={setProblem} onDone={refreshMe} />
        <p className="text-sm text-fg-muted">
          Use the same email and password as your BASSA account. Forgot your password? You can{' '}
          <a href={siteUrl('/login')} className="font-semibold text-link underline">
            reset it on the main site
          </a>
          .
        </p>
      </form>
    </Frame>
  )
}

/** Signed in, but not as an admin. */
export function NotAnAdmin() {
  const { logout } = useAuth()
  return (
    <Frame title="This is for admins" intro="The account you are signed in with is not an admin account.">
      <button type="button" onClick={() => void logout()} className="btn-maroon w-full">
        Sign in with another account
      </button>
    </Frame>
  )
}

/** First visit with a temporary password. */
export function Setup() {
  const { me, completeSetup, logout } = useAuth()
  const [name, setName] = useState(me?.authenticated ? me.name : '')
  const [password, setPassword] = useState('')
  const [again, setAgain] = useState('')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (password !== again) {
      setProblem('The two passwords are different.')
      return
    }
    setBusy(true)
    setProblem(null)
    try {
      await completeSetup({ full_name: name.trim(), new_password: password })
    } catch (err) {
      setProblem(err instanceof ApiError ? err.message : 'That did not work. Try again.')
      setBusy(false)
    }
  }

  return (
    <Frame title="Choose your password" intro="This replaces the temporary one you were given.">
      <form onSubmit={submit} className="space-y-4">
        <label className="block">
          <span className="mb-1 block font-semibold text-fg">Your name</span>
          <input required value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" className={field} />
        </label>
        <label className="block">
          <span className="mb-1 block font-semibold text-fg">New password</span>
          <input required minLength={8} type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className={field} />
        </label>
        <label className="block">
          <span className="mb-1 block font-semibold text-fg">New password again</span>
          <input required type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} className={field} />
        </label>
        {problem && <Problem>{problem}</Problem>}
        <button type="submit" disabled={busy} className="btn-maroon w-full">
          {busy ? 'Saving…' : 'Save and continue'}
        </button>
        <button type="button" onClick={() => void logout()} className="min-h-11 w-full font-semibold text-fg-muted hover:text-fg">
          Sign out
        </button>
      </form>
    </Frame>
  )
}

/** An admin on a browser we have not seen: a code goes to their email first. */
export function DeviceCode() {
  const { me, refreshMe } = useAuth()
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const email = me?.authenticated ? me.email : ''

  async function send() {
    await apiPost('/auth/admin-code/', {})
  }

  return (
    <Frame title="New device" intro="To keep the admin page safe, confirm it is you. You only do this once on each device.">
      {sent ? (
        <CodeForm
          email={email}
          button="Open admin page"
          onResend={send}
          onConfirm={async (code) => {
            await apiPost('/auth/admin-code/', { code })
            await refreshMe()
          }}
        />
      ) : (
        <div className="space-y-4">
          {problem && <Problem>{problem}</Problem>}
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true)
              setProblem(null)
              try {
                await send()
                setSent(true)
              } catch (err) {
                setProblem(problemText(err))
              }
              setBusy(false)
            }}
            className="btn-maroon w-full"
          >
            {busy ? 'Sending…' : `Send a code to ${email}`}
          </button>
        </div>
      )}
    </Frame>
  )
}
