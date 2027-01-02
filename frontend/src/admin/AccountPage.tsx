import { ArrowLeft, Ban, CircleUser, FileDown, Flag, FlagOff, Mail, MessageSquare, NotebookPen, Trash2, TriangleAlert, Undo2 } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { problemText } from '../components/control/CodeForm'
import { seen } from '../components/control/StudentsCard'
import { field } from '../components/control/styles'
import Sheet from '../components/publications/Sheet'
import { ErrorState, SkeletonText } from '../components/ui/States'
import { siteUrl } from '../lib/adminSite'
import { ApiError, apiDelete, apiPatch, apiPost, useApi } from '../lib/api'
import { formatDate } from '../lib/format'
import { ICON } from '../lib/icons'
import { useRealtimeRefresh } from '../lib/realtime'
import type { StudentAccountDetail } from '../lib/types'

type Action = 'flag' | 'warn' | 'message' | 'email' | 'note' | 'suspend'

const FORMS: Record<Action, { title: string; label: string; hint: string; button: string; most: number; done: string }> = {
  flag: { title: 'Flag account', label: 'Why are you flagging it?', hint: 'Only Super admins see flags.', button: 'Flag account', most: 400, done: 'Flagged.' },
  warn: { title: 'Send a warning', label: 'What did they do, and what should they do now?', hint: 'They get this as a notification that starts with "A warning from BASSA".', button: 'Send warning', most: 400, done: 'Warning sent.' },
  message: { title: 'Send a message', label: 'Your message', hint: 'They get this as a notification in the app.', button: 'Send message', most: 400, done: 'Message sent.' },
  email: { title: 'Send an email', label: 'Your email', hint: 'It starts with "Dear" and their name, and is signed by the Super admin.', button: 'Send email', most: 3000, done: 'Email sent.' },
  note: { title: 'Add a private note', label: 'Your note', hint: 'Only Super admins see notes.', button: 'Save note', most: 400, done: 'Note saved.' },
  suspend: { title: 'Suspend account', label: 'Why? They get this by email.', hint: 'They are signed out now, and cannot sign in until you let them back in.', button: 'Suspend account', most: 300, done: 'Suspended.' },
}

const SHOWS: { value: string; label: string; kinds: string[] | null }[] = [
  { value: 'all', label: 'Everything', kinds: null },
  { value: 'posts', label: 'Posts and comments', kinds: ['POST', 'COMMENT'] },
  { value: 'admin', label: 'Admin actions', kinds: ['FLAG', 'WARNING', 'NOTE', 'MESSAGE', 'EMAIL', 'ACCOUNT', 'REPORTED'] },
]
const SERIOUS = ['FLAG', 'WARNING', 'REPORTED']
const when = (iso: string) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })

/** One person's account: who they are, what they did, and everything a Super admin can do about it. */
export default function AccountPage({ id }: { id: string }) {
  const { data: person, error, retry, refreshSilent } = useApi<StudentAccountDetail>(`/control/students/${encodeURIComponent(id)}/`)
  useRealtimeRefresh('mention', refreshSilent)
  const navigate = useNavigate()
  const [doing, setDoing] = useState<Action | null>(null)
  const [show, setShow] = useState('all')
  const [note, setNote] = useState<{ bad?: boolean; text: string } | null>(null)

  async function run(action: () => Promise<unknown>, done: string) {
    setNote(null)
    try {
      await action()
      setNote({ text: done })
      refreshSilent()
    } catch (err) {
      setNote({ bad: true, text: problemText(err) })
    }
  }

  async function remove() {
    if (!person) return
    const typed = window.prompt(`Delete ${person.name} (${person.email}) for good? Their posts, comments and photos go too, and it cannot be undone.\n\nType DELETE to go on.`)
    if (typed?.trim().toUpperCase() !== 'DELETE') return
    try {
      await apiDelete(`/control/students/${person.id}/`)
      navigate('/super/students', { replace: true })
    } catch (err) {
      setNote({ bad: true, text: problemText(err) })
    }
  }

  const back = (
    <Link to="/super/students" className="no-print inline-flex min-h-11 items-center gap-2 font-semibold text-fg-muted hover:text-fg">
      <ArrowLeft size={ICON.sm} aria-hidden /> Accounts
    </Link>
  )
  if (!person)
    return (
      <div>
        {back}
        {error instanceof ApiError && error.status === 404 ? (
          <p className="mt-6 text-fg-muted">This account is gone, or belongs to a Super admin.</p>
        ) : error ? (
          <ErrorState onRetry={retry} />
        ) : (
          <SkeletonText lines={10} />
        )}
      </div>
    )

  const facts: [string, string][] = [
    ['Email', person.email + (person.email_verified ? '' : ' (not verified)')],
    ['Username', person.handle ? `@${person.handle}` : 'None yet'],
    ...(person.matric_number ? ([['Matric number', person.matric_number], ['Department', person.department || 'Not set'], ['Level', person.level]] as [string, string][]) : []),
    ...(person.phone ? ([['Phone', person.phone]] as [string, string][]) : []),
    ...(person.whatsapp ? ([['WhatsApp', person.whatsapp]] as [string, string][]) : []),
    ['Joined', formatDate(person.date_joined)],
    ['Activity', seen(person)],
  ]
  const actions: { label: string; icon: LucideIcon; press: () => void; danger?: boolean }[] = [
    person.flag
      ? { label: 'Remove flag', icon: FlagOff, press: () => void run(() => apiPost(`/control/students/${id}/action/`, { action: 'unflag' }), 'Flag removed.') }
      : { label: 'Flag', icon: Flag, press: () => setDoing('flag') },
    { label: 'Warn', icon: TriangleAlert, press: () => setDoing('warn') },
    { label: 'Message', icon: MessageSquare, press: () => setDoing('message') },
    { label: 'Email', icon: Mail, press: () => setDoing('email') },
    { label: 'Private note', icon: NotebookPen, press: () => setDoing('note') },
    { label: 'Save report', icon: FileDown, press: () => window.print() },
    person.is_active
      ? { label: 'Suspend', icon: Ban, press: () => setDoing('suspend'), danger: true }
      : { label: 'Let back in', icon: Undo2, press: () => void run(() => apiPatch(`/control/students/${id}/`, { is_active: true }), 'They can sign in again, and were told by email.') },
    { label: 'Delete', icon: Trash2, press: () => void remove(), danger: true },
  ]
  const kinds = SHOWS.find((s) => s.value === show)?.kinds
  const events = person.timeline.filter((e) => !kinds || kinds.includes(e.kind))

  return (
    <div className="account-report space-y-4">
      {back}
      <p className="print-only text-sm">
        BASSA account report, {when(new Date().toISOString())}. Private: for BASSA admins only.
      </p>

      <section className="rounded-[24px] bg-card p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-4">
          {person.avatar_url ? (
            <img src={person.avatar_url} alt="" className="h-20 w-20 rounded-full object-cover" />
          ) : (
            <span className="flex h-20 w-20 items-center justify-center rounded-full bg-canvas text-fg-muted">
              <CircleUser size={40} aria-hidden />
            </span>
          )}
          <div className="min-w-0 flex-1">
            <h1 className="text-3xl font-semibold tracking-tight text-heading [overflow-wrap:anywhere]">{person.name}</h1>
            <p className="mt-1 flex flex-wrap gap-2 text-sm font-semibold">
              <span className="rounded-full bg-canvas px-3 py-1 text-fg">{person.kind}</span>
              {!person.is_active && <span className="rounded-full bg-signal/15 px-3 py-1 text-signal">Suspended</span>}
              {person.flag && <span className="rounded-full bg-signal/15 px-3 py-1 text-signal">Flagged</span>}
            </p>
          </div>
          {person.handle && person.is_active && (
            <a href={siteUrl(`/people/${person.handle}`)} target="_blank" rel="noreferrer" className="no-print btn-outline w-full !px-5 sm:w-auto">
              See profile
            </a>
          )}
        </div>
        {person.flag && (
          <p className="mt-4 rounded-2xl bg-signal/10 p-4 text-fg [overflow-wrap:anywhere]">
            <strong>Flagged by {person.flag.by}:</strong> {person.flag.text}
          </p>
        )}
        <ul className="no-print mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {actions.map((action) => (
            <li key={action.label}>
              <button
                type="button"
                onClick={action.press}
                className={`flex min-h-12 w-full items-center gap-2.5 rounded-2xl bg-canvas px-4 text-left font-semibold transition-colors hover:bg-line ${action.danger ? 'text-signal' : 'text-fg'}`}
              >
                <action.icon size={ICON.sm} className="shrink-0" aria-hidden />
                {action.label}
              </button>
            </li>
          ))}
        </ul>
        {note && (
          <p role={note.bad ? 'alert' : 'status'} className={`no-print mt-4 font-semibold ${note.bad ? 'text-signal' : 'text-success'}`}>
            {note.text}
          </p>
        )}
      </section>

      <div className="grid gap-4 lg:grid-cols-[1fr_1.6fr] lg:items-start">
        <div className="space-y-4">
          <section aria-labelledby="account-details" className="rounded-[24px] bg-card p-5 sm:p-6">
            <h2 id="account-details" className="text-lg font-bold text-heading">Details</h2>
            <dl className="mt-3 divide-y divide-line">
              {facts.map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4 py-2.5">
                  <dt className="shrink-0 text-fg-muted">{label}</dt>
                  <dd className="text-right font-semibold text-fg [overflow-wrap:anywhere]">{value}</dd>
                </div>
              ))}
            </dl>
            {person.bio && <p className="mt-3 whitespace-pre-line text-fg [overflow-wrap:anywhere]">{person.bio}</p>}
          </section>
          <section aria-label="Numbers" className="rounded-[24px] bg-card p-5 sm:p-6">
            <dl className="grid grid-cols-2 gap-x-4 gap-y-5">
              {Object.entries(person.numbers).map(([label, value]) => (
                <div key={label} className="flex flex-col-reverse">
                  <dt className="text-sm text-fg-muted">{label}</dt>
                  <dd className="text-2xl font-semibold tabular-nums text-fg">{value.toLocaleString('en-GB')}</dd>
                </div>
              ))}
            </dl>
          </section>
        </div>

        <section aria-labelledby="account-activity" className="rounded-[24px] bg-card p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="account-activity" className="text-lg font-bold text-heading">Activity</h2>
            <select aria-label="Show" value={show} onChange={(e) => setShow(e.target.value)} className={`no-print ${field} !w-auto`}>
              {SHOWS.map((s) => (
                <option key={s.value} value={s.value}>{s.label}</option>
              ))}
            </select>
          </div>
          {events.length === 0 && <p className="mt-4 text-fg-muted">Nothing here.</p>}
          <ol className="mt-2 divide-y divide-line">
            {events.map((event, index) => (
              <li key={`${event.at}${index}`} className="py-3.5">
                <p className="flex flex-wrap items-baseline justify-between gap-x-4">
                  <span className={`font-semibold [overflow-wrap:anywhere] ${SERIOUS.includes(event.kind) ? 'text-signal' : 'text-fg'}`}>
                    {event.slug ? (
                      <a href={siteUrl(`/publications/${event.slug}`)} target="_blank" rel="noreferrer" className="hover:underline">{event.title}</a>
                    ) : (
                      event.title
                    )}
                    {event.by && ` by ${event.by}`}
                  </span>
                  <time dateTime={event.at} className="text-sm text-fg-muted">{when(event.at)}</time>
                </p>
                {event.text && <p className="mt-1 whitespace-pre-line text-fg-muted [overflow-wrap:anywhere]">{event.text}</p>}
              </li>
            ))}
          </ol>
        </section>
      </div>

      {doing && (
        <ActionForm
          action={doing}
          person={person}
          onClose={() => setDoing(null)}
          onDone={(text) => {
            setDoing(null)
            setNote({ text })
            refreshSilent()
          }}
        />
      )}
    </div>
  )
}

function ActionForm({ action, person, onClose, onDone }: { action: Action; person: StudentAccountDetail; onClose: () => void; onDone: (text: string) => void }) {
  const form = FORMS[action]
  const [text, setText] = useState('')
  const [subject, setSubject] = useState('')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setProblem(null)
    try {
      if (action === 'suspend') await apiPatch(`/control/students/${person.id}/`, { is_active: false, reason: text })
      else await apiPost(`/control/students/${person.id}/action/`, { action, text, subject })
      onDone(form.done)
    } catch (err) {
      setProblem(problemText(err))
      setBusy(false)
    }
  }

  return (
    <Sheet cancel title={form.title} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4 overflow-y-auto p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <p className="text-fg-muted">
          To <strong className="text-fg">{person.name}</strong>
          {action === 'email' && `, ${person.email}`}
        </p>
        {action === 'email' && (
          <label className="block">
            <span className="mb-1 block font-semibold text-fg">Subject</span>
            <input required autoFocus minLength={3} maxLength={120} value={subject} onChange={(e) => setSubject(e.target.value)} className={field} />
          </label>
        )}
        <label className="block">
          <span className="mb-1 block font-semibold text-fg">{form.label}</span>
          <textarea required autoFocus={action !== 'email'} rows={action === 'email' ? 8 : 4} minLength={3} maxLength={form.most} value={text} onChange={(e) => setText(e.target.value)} className={`${field} py-3`} />
          <span className="mt-1 block text-sm text-fg-muted">{form.hint}</span>
        </label>
        {problem && <p role="alert" className="font-semibold text-signal">{problem}</p>}
        <button type="submit" disabled={busy} className="btn-maroon w-full">{busy ? 'Working…' : form.button}</button>
      </form>
    </Sheet>
  )
}
