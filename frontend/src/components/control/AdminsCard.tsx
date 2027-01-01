import { Check, Copy, KeyRound, Palette, ShieldAlert, Trash2, UserPlus, Vote } from 'lucide-react'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { adminUrl } from '../../lib/adminSite'
import { ApiError, apiDelete, apiPatch, apiPost, useApi } from '../../lib/api'
import { timeAgo } from '../../lib/format'
import { ICON } from '../../lib/icons'
import type { AdminAccountRecord } from '../../lib/types'
import { useAuth } from '../../lib/useAuth'
import Sheet from '../publications/Sheet'
import { ErrorState, SkeletonCards } from '../ui/States'
import { field } from './styles'

type Branch = AdminAccountRecord['branch']

const CHOICES: { value: Branch; label: string; does: string; icon: typeof Palette }[] = [
  { value: 'CREATIVE_ADMIN', label: 'Creative Admin', does: 'Feed, blog, announcements, guides and showcase', icon: Palette },
  { value: 'ALERT_ADMIN', label: 'Alert Admin', does: 'Safety reports, Student Voice and scam warnings', icon: ShieldAlert },
  { value: 'ELECTORAL_ADMIN', label: 'Electoral Admin', does: 'Elections, candidates, payments and the student list', icon: Vote },
]

function message(error: unknown): string {
  return error instanceof ApiError ? error.message : 'That did not work. Check your connection and try again.'
}

/** The Super admin's list of admins, with the button that creates one. */
export default function AdminsCard({ startCreating = false, onChanged }: { startCreating?: boolean; onChanged?: () => void }) {
  const { me } = useAuth()
  const { data, loading, error, retry } = useApi<{ results: AdminAccountRecord[] }>('/control/admins/')
  const [creating, setCreating] = useState(startCreating)
  const [issued, setIssued] = useState<AdminAccountRecord | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const technical = me?.authenticated === true && me.is_superuser === true

  async function change(action: () => Promise<AdminAccountRecord | null | void>) {
    setProblem(null)
    try {
      const result = await action()
      if (result && 'email_sent' in result) setIssued(result)
      retry()
      onChanged?.()
    } catch (err) {
      setProblem(message(err))
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <button type="button" onClick={() => setCreating(true)} className="btn-maroon">
          <UserPlus size={ICON.md} aria-hidden />
          Create admin
        </button>
      </div>

      {problem && (
        <p role="alert" className="font-semibold text-signal">
          {problem}
        </p>
      )}
      {loading && <SkeletonCards count={3} />}
      {error && <ErrorState onRetry={retry} />}

      <ul className="grid gap-4 xl:grid-cols-2">
        {data?.results.map((admin) => {
          const own = me?.authenticated === true && me.id === admin.id
          const locked = own || (admin.branch === 'SUPER_ADMIN' && !technical)
          return (
            <li key={admin.id} className="rounded-card bg-card p-5 shadow-card">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <h4 className="text-lg font-bold text-fg [overflow-wrap:anywhere]">
                  {admin.full_name}
                  {own && <span className="font-normal text-fg-muted"> (you)</span>}
                </h4>
                <p className="font-semibold text-link">{admin.is_superuser ? 'Technical team' : admin.branch_label}</p>
              </div>
              <p className="mt-1 text-fg-muted [overflow-wrap:anywhere]">{admin.email}</p>
              <p className="mt-1 text-sm text-fg-muted">
                {!admin.is_active ? (
                  <span className="font-bold text-signal">Suspended</span>
                ) : admin.must_change_password ? (
                  'Has not signed in and set a password yet'
                ) : admin.last_login ? (
                  `Last signed in ${timeAgo(admin.last_login)}`
                ) : (
                  'Has not signed in yet'
                )}
              </p>
              {!locked && (
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  {admin.branch !== 'SUPER_ADMIN' && (
                    <select
                      aria-label={`Role of ${admin.full_name}`}
                      value={admin.branch}
                      onChange={(e) => {
                        const next = e.target.value
                        void change(() => apiPatch(`/control/admins/${admin.id}/`, { branch: next }))
                      }}
                      className={`${field} !w-auto`}
                    >
                      {CHOICES.map((choice) => (
                        <option key={choice.value} value={choice.value}>
                          {choice.label}
                        </option>
                      ))}
                    </select>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm(`Give ${admin.full_name} a new temporary password? Their old one stops working now.`))
                        void change(() => apiPatch(`/control/admins/${admin.id}/`, { reset_password: true }))
                    }}
                    className="inline-flex min-h-11 items-center gap-2 rounded-xl px-3 font-semibold text-link hover:bg-link/10"
                  >
                    <KeyRound size={ICON.sm} aria-hidden /> New password
                  </button>
                  <button
                    type="button"
                    onClick={() => void change(() => apiPatch(`/control/admins/${admin.id}/`, { is_active: !admin.is_active }))}
                    className="min-h-11 rounded-xl px-3 font-semibold text-link hover:bg-link/10"
                  >
                    {admin.is_active ? 'Suspend' : 'Let back in'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm(`Remove ${admin.full_name} as an admin? They will not be able to sign in again.`))
                        void change(() => apiDelete(`/control/admins/${admin.id}/`))
                    }}
                    aria-label={`Remove ${admin.full_name}`}
                    className="ml-auto flex h-11 w-11 items-center justify-center rounded-xl text-signal hover:bg-signal/10"
                  >
                    <Trash2 size={ICON.sm} aria-hidden />
                  </button>
                </div>
              )}
            </li>
          )
        })}
      </ul>

      {creating && (
        <CreateAdmin
          technical={technical}
          onClose={() => setCreating(false)}
          onCreated={(admin) => {
            setCreating(false)
            setIssued(admin)
            retry()
            onChanged?.()
          }}
        />
      )}
      {issued && <IssuedLogin admin={issued} onClose={() => setIssued(null)} />}
    </div>
  )
}

function CreateAdmin({
  technical,
  onClose,
  onCreated,
}: {
  technical: boolean
  onClose: () => void
  onCreated: (admin: AdminAccountRecord) => void
}) {
  const [branch, setBranch] = useState<Branch>('CREATIVE_ADMIN')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [saving, setSaving] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const choices = technical
    ? [...CHOICES, { value: 'SUPER_ADMIN' as const, label: 'Super admin', does: 'Everything, for the technical team to give out', icon: KeyRound }]
    : CHOICES

  async function submit(event: FormEvent) {
    event.preventDefault()
    setSaving(true)
    setProblem(null)
    try {
      const admin = await apiPost<AdminAccountRecord>('/control/admins/', {
        branch,
        full_name: name.trim(),
        email: email.trim(),
      })
      if (admin) onCreated(admin)
    } catch (err) {
      setProblem(message(err))
      setSaving(false)
    }
  }

  return (
    <Sheet title="Create admin" onClose={onClose}>
      <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
          <fieldset>
            <legend className="mb-2 font-semibold text-fg">What will they look after?</legend>
            <div className="space-y-2">
              {choices.map((choice) => (
                <label
                  key={choice.value}
                  className={`flex cursor-pointer items-center gap-3 rounded-2xl p-3 ring-1 transition-colors has-focus-visible:ring-2 has-focus-visible:ring-link ${
                    branch === choice.value ? 'bg-link/10 ring-link' : 'ring-line hover:bg-canvas'
                  }`}
                >
                  <input
                    type="radio"
                    name="admin-role"
                    className="sr-only"
                    checked={branch === choice.value}
                    onChange={() => setBranch(choice.value)}
                  />
                  <choice.icon size={ICON.lg} className="shrink-0 text-link" aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block font-bold text-fg">{choice.label}</span>
                    <span className="block text-sm text-fg-muted">{choice.does}</span>
                  </span>
                  {branch === choice.value && <Check size={ICON.md} className="shrink-0 text-link" aria-hidden />}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="block">
            <span className="mb-1 block font-semibold text-fg">Full name</span>
            <input required value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" className={field} />
          </label>
          <label className="block">
            <span className="mb-1 block font-semibold text-fg">Email</span>
            <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="off" className={field} />
          </label>
          <p className="text-sm text-fg-muted">
            They get a temporary password and must choose their own the first time they sign in.
          </p>
        </div>
        <div className="border-t border-line px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
          {problem && (
            <p role="alert" className="mb-2 text-sm font-semibold text-signal">
              {problem}
            </p>
          )}
          <button type="submit" disabled={saving} className="btn-maroon w-full">
            {saving ? 'Creating…' : 'Create admin'}
          </button>
        </div>
      </form>
    </Sheet>
  )
}

/** The one time a temporary password is shown. */
function IssuedLogin({ admin, onClose }: { admin: AdminAccountRecord; onClose: () => void }) {
  const [copied, setCopied] = useState(false)
  const password = admin.temporary_password

  async function copy() {
    const text = `BASSA ${admin.branch_label} login\n${new URL(adminUrl, window.location.origin).href}\nEmail: ${admin.email}\nTemporary password: ${password}`
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
    } catch {
      // Clipboard blocked: the details are on screen to copy by hand.
    }
  }

  return (
    <Sheet title={`${admin.branch_label} login`} onClose={onClose}>
      <div className="space-y-4 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4">
        <p className="text-fg">
          {admin.email_sent && !password
            ? `The temporary password was emailed to ${admin.email}.`
            : `Send these to ${admin.full_name} privately. The password is shown only this once.`}
        </p>
        <dl className="space-y-3 rounded-2xl bg-canvas p-4">
          <div>
            <dt className="text-sm text-fg-muted">Email</dt>
            <dd className="select-all font-bold text-fg [overflow-wrap:anywhere]">{admin.email}</dd>
          </div>
          {password && (
            <div>
              <dt className="text-sm text-fg-muted">Temporary password</dt>
              <dd className="select-all font-mono font-bold text-fg [overflow-wrap:anywhere]">{password}</dd>
            </div>
          )}
        </dl>
        {password && (
          <button type="button" onClick={copy} className="btn-maroon w-full">
            {copied ? <Check size={ICON.md} aria-hidden /> : <Copy size={ICON.md} aria-hidden />}
            {copied ? 'Copied' : 'Copy login details'}
          </button>
        )}
      </div>
    </Sheet>
  )
}
