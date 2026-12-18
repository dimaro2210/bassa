import { KeyRound, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import PageHero from '../components/ui/PageHero'
import { SkeletonText } from '../components/ui/States'
import { ApiError } from '../lib/api'
import { ICON } from '../lib/icons'
import { useAuth } from '../lib/useAuth'

const inputClass =
  'min-h-12 w-full rounded-xl border-2 border-line bg-card px-4 text-base text-fg outline-none transition-colors duration-150 focus:border-link'

/** First-time onboarding for admins issued a temporary password by the Software Admin. */
export default function AdminSetup() {
  const { me, completeSetup } = useAuth()
  const navigate = useNavigate()

  const [username, setUsername] = useState(me?.authenticated ? me.username ?? '' : '')
  const [fullName, setFullName] = useState(me?.authenticated ? me.name ?? '' : '')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  if (me === null) {
    return (
      <div className="mx-auto max-w-md px-4 py-16">
        <SkeletonText lines={4} />
      </div>
    )
  }

  if (!me.authenticated) {
    return <Navigate to="/login?next=/control/setup" replace />
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (newPassword.length < 8) {
      setError('Choose a permanent password with at least 8 characters.')
      return
    }
    if (newPassword !== confirmPassword) {
      setError('Your new passwords do not match.')
      return
    }
    setSaving(true)
    try {
      await completeSetup({
        username: username.trim() || undefined,
        full_name: fullName.trim() || undefined,
        new_password: newPassword,
      })
      navigate('/control', { replace: true })
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not complete admin account setup.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <PageHero
        title="Set Up Your Admin Login"
        subtitle="Replace your temporary password and customize your personal admin credentials."
        crumbs={[{ to: '/control', label: 'Control Center' }, { label: 'Setup' }]}
      />

      <section className="mx-auto max-w-lg px-4 py-12">
        <form onSubmit={submit} className="card space-y-5 p-6 sm:p-8">
          <div className="flex items-start gap-3 rounded-2xl bg-canvas p-4">
            <ShieldCheck size={ICON.lg} className="mt-0.5 shrink-0 text-success" aria-hidden />
            <div className="text-sm">
              <p className="font-bold text-heading">
                Welcome{me.branch_title ? `, ${me.branch_title}` : ''}
              </p>
              <p className="mt-0.5 text-fg-muted">
                You signed in with a temporary login created by the Software Admin. Set your own permanent password and username below.
              </p>
            </div>
          </div>

          {error && (
            <p role="alert" className="rounded-xl border-2 border-signal p-3 text-sm font-bold text-signal">
              {error}
            </p>
          )}

          <div>
            <label htmlFor="setup-name" className="mb-1.5 block text-sm font-semibold">
              Display Name
            </label>
            <input
              id="setup-name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Your full name"
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="setup-username" className="mb-1.5 block text-sm font-semibold">
              Custom Login Username
            </label>
            <input
              id="setup-username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="e.g. kemi-alert"
              autoCapitalize="none"
              className={inputClass}
            />
            <p className="mt-1 text-xs text-fg-muted">
              You can log in anytime using either your email ({me.email}) or this username.
            </p>
          </div>

          <div>
            <label htmlFor="setup-pw" className="mb-1.5 block text-sm font-semibold">
              New Permanent Password
            </label>
            <input
              id="setup-pw"
              type="password"
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="At least 8 characters"
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="setup-pw2" className="mb-1.5 block text-sm font-semibold">
              Confirm Permanent Password
            </label>
            <input
              id="setup-pw2"
              type="password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className={inputClass}
            />
          </div>

          <button type="submit" disabled={saving} className="btn-maroon w-full">
            <KeyRound size={ICON.md} aria-hidden />
            {saving ? 'Saving Credentials…' : 'Save My Login & Enter Control Center'}
          </button>
        </form>
      </section>
    </>
  )
}
