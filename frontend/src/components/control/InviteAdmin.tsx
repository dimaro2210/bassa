import { Check, KeyRound, Mail, Search, X } from 'lucide-react'
import { useDeferredValue, useState } from 'react'
import type { FormEvent } from 'react'
import { apiDelete, apiPost, useApi } from '../../lib/api'
import { formatDate } from '../../lib/format'
import { ICON } from '../../lib/icons'
import type { PersonToInvite, SentInvitation } from '../../lib/types'
import Sheet from '../publications/Sheet'
import Avatar from '../ui/Avatar'
import { CHOICES } from './adminRoles'
import { problemText } from './CodeForm'
import { field } from './styles'

const looksLikeEmail = (text: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)

/** Find someone who already has an account, or type an email, and offer them a role. */
export function InviteAdmin({
  technical,
  onClose,
  onInvited,
}: {
  technical: boolean
  onClose: () => void
  onInvited: (invitation: SentInvitation) => void
}) {
  const [role, setRole] = useState('CREATIVE_ADMIN')
  const [search, setSearch] = useState('')
  const [person, setPerson] = useState<PersonToInvite | null>(null)
  const [sending, setSending] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const words = useDeferredValue(search.trim())
  const { data } = useApi<{ results: PersonToInvite[] }>(
    !person && words.length >= 2 ? `/control/invitations/people/?q=${encodeURIComponent(words)}` : null,
  )
  const known = data?.results.some((p) => p.email.toLowerCase() === words.toLowerCase())
  const email = !person && looksLikeEmail(words) ? words : ''
  const choices = technical
    ? [...CHOICES, { value: 'SUPER_ADMIN' as const, label: 'Super admin', does: 'Everything, for the technical team to give out', icon: KeyRound }]
    : CHOICES

  async function submit(event: FormEvent) {
    event.preventDefault()
    setSending(true)
    setProblem(null)
    try {
      const sent = await apiPost<SentInvitation>('/control/invitations/', { role, ...(person ? { user: person.id } : { email }) })
      if (sent) onInvited(sent)
    } catch (err) {
      setProblem(problemText(err))
      setSending(false)
    }
  }

  return (
    <Sheet cancel title="Invite admin" onClose={onClose}>
      <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4">
          <div>
            <p className="mb-2 font-semibold text-fg">Who?</p>
            {person ? (
              <div className="flex items-center gap-3 rounded-2xl bg-link/10 p-3 ring-1 ring-link">
                <Avatar name={person.name} photoUrl={person.avatar_url} size="sm" />
                <span className="min-w-0 flex-1 leading-tight">
                  <span className="block truncate font-bold text-fg">{person.name}</span>
                  <span className="block truncate text-sm text-fg-muted">{person.email}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setPerson(null)}
                  aria-label="Choose someone else"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full hover:bg-fg/5"
                >
                  <X size={ICON.md} aria-hidden />
                </button>
              </div>
            ) : (
              <>
                <div className="relative">
                  <Search size={ICON.md} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-fg-muted" aria-hidden />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    aria-label="Name, matric number or email"
                    placeholder="Name, matric number or email"
                    autoComplete="off"
                    className={`${field} !pl-11`}
                  />
                </div>
                <ul className="mt-2 space-y-1">
                  {data?.results.map((found) => (
                    <li key={found.id}>
                      <button
                        type="button"
                        onClick={() => setPerson(found)}
                        className="flex w-full items-center gap-3 rounded-2xl p-2 text-left hover:bg-canvas"
                      >
                        <Avatar name={found.name} photoUrl={found.avatar_url} size="sm" />
                        <span className="min-w-0 leading-tight">
                          <span className="block truncate font-bold text-fg">{found.name}</span>
                          <span className="block truncate text-sm text-fg-muted">{found.email}</span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
                {data?.results.length === 0 && !email && <p className="mt-2 text-sm text-fg-muted">Nobody found. Enter their email to invite them.</p>}
                {email && data && !known && (
                  <p className="mt-2 flex items-start gap-2 text-sm text-fg-muted">
                    <Mail size={ICON.sm} className="mt-0.5 shrink-0" aria-hidden />
                    No account uses this email yet. They will be asked to sign up with it first.
                  </p>
                )}
              </>
            )}
          </div>

          <fieldset>
            <legend className="mb-2 font-semibold text-fg">What will they look after?</legend>
            <div className="space-y-2">
              {choices.map((choice) => (
                <label
                  key={choice.value}
                  className={`flex cursor-pointer items-center gap-3 rounded-2xl p-3 ring-1 transition-colors has-focus-visible:ring-2 has-focus-visible:ring-link ${
                    role === choice.value ? 'bg-link/10 ring-link' : 'ring-line hover:bg-canvas'
                  }`}
                >
                  <input type="radio" name="admin-role" className="sr-only" checked={role === choice.value} onChange={() => setRole(choice.value)} />
                  <choice.icon size={ICON.lg} className="shrink-0 text-link" aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block font-bold text-fg">{choice.label}</span>
                    <span className="block text-sm text-fg-muted">{choice.does}</span>
                  </span>
                  {role === choice.value && <Check size={ICON.md} className="shrink-0 text-link" aria-hidden />}
                </label>
              ))}
            </div>
          </fieldset>
        </div>
        <div className="border-t border-line px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
          {problem && (
            <p role="alert" className="mb-2 text-sm font-semibold text-signal">
              {problem}
            </p>
          )}
          <button type="submit" disabled={sending || !(person || email)} className="btn-maroon w-full disabled:opacity-40">
            {sending ? 'Sending…' : 'Send invitation'}
          </button>
        </div>
      </form>
    </Sheet>
  )
}

/** Invitations nobody has answered yet. */
export function WaitingInvitations({ list, onChanged }: { list: SentInvitation[]; onChanged: () => void }) {
  const [problem, setProblem] = useState<string | null>(null)
  if (list.length === 0) return null
  return (
    <section aria-labelledby="waiting">
      <h2 id="waiting" className="mb-2 font-semibold text-heading">
        Waiting for an answer
      </h2>
      {problem && (
        <p role="alert" className="mb-2 font-semibold text-signal">
          {problem}
        </p>
      )}
      <ul className="divide-y divide-line rounded-card bg-card px-5 shadow-card">
        {list.map((invitation) => (
          <li key={invitation.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
            <span className="min-w-0 flex-1 basis-56">
              <span className="block truncate font-bold text-fg">{invitation.name || invitation.email}</span>
              <span className="block text-sm text-fg-muted">
                {invitation.role}, {invitation.has_account ? '' : 'needs to sign up first, '}open until {formatDate(invitation.expires_at)}
              </span>
            </span>
            <button
              type="button"
              onClick={async () => {
                if (!window.confirm(`Cancel the invitation to ${invitation.name || invitation.email}?`)) return
                try {
                  await apiDelete(`/control/invitations/${invitation.id}/`)
                  setProblem(null)
                } catch (err) {
                  setProblem(problemText(err))
                }
                onChanged()
              }}
              className="min-h-11 rounded-xl px-3 font-semibold text-signal hover:bg-signal/10"
            >
              Cancel
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
