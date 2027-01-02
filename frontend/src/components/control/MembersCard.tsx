import { ListChecks, Search } from 'lucide-react'
import { useDeferredValue, useState } from 'react'
import { apiPost, useApi } from '../../lib/api'
import { timeAgo } from '../../lib/format'
import { ICON } from '../../lib/icons'
import { useRealtimeRefresh } from '../../lib/realtime'
import type { MemberRow, MembersResponse } from '../../lib/types'
import Sheet from '../publications/Sheet'
import { EmptyState, ErrorState, SkeletonText } from '../ui/States'
import { problemText } from './CodeForm'
import { field } from './styles'

const SHOWS = [
  { value: 'waiting', label: 'Waiting' },
  { value: 'verified', label: 'Verified' },
  { value: 'alumni', label: 'Alumni' },
  { value: 'refused', label: 'Not verified' },
  { value: 'guests', label: 'Non-BASSA' },
] as const

/** What the official list says, and how far it can be trusted. */
const LIST_SAYS: Record<string, { text: string; tone: string }> = {
  MATCH: { text: 'On the student list with this email', tone: 'text-success' },
  NAME_ONLY: { text: 'On the student list with this name. The list has no email to compare', tone: 'text-success' },
  OTHER_EMAIL: { text: 'On the student list, but with a different email', tone: 'text-signal' },
  OTHER_NAME: { text: 'On the student list, but with a different name', tone: 'text-signal' },
  NOT_LISTED: { text: 'Not on the student list', tone: 'text-fg-muted' },
}

/** Check who is a BASSA member. */
export default function MembersCard() {
  const [show, setShow] = useState<(typeof SHOWS)[number]['value']>('waiting')
  const [search, setSearch] = useState('')
  const query = useDeferredValue(search.trim())
  const [page, setPage] = useState(1)
  const { data, error, retry, refreshSilent } = useApi<MembersResponse>(
    `/control/members/?show=${show}&q=${encodeURIComponent(query)}&page=${page}`,
  )
  useRealtimeRefresh('mention', refreshSilent)
  const [last, setLast] = useState<MembersResponse | null>(null)
  if (data && data !== last) setLast(data)
  const list = data ?? last
  const [refusing, setRefusing] = useState<MemberRow | null>(null)
  const [note, setNote] = useState<{ bad?: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false)

  async function run(action: () => Promise<string>) {
    setBusy(true)
    setNote(null)
    try {
      setNote({ text: await action() })
    } catch (err) {
      setNote({ bad: true, text: problemText(err) })
    }
    setBusy(false)
    refreshSilent()
  }

  const decide = (member: MemberRow, decision: string, done: string) =>
    run(async () => {
      await apiPost(`/control/members/${member.id}/`, { decision })
      return `${member.name} ${done}`
    })

  return (
    <div className="space-y-4">
      <div className="no-scrollbar flex gap-2 overflow-x-auto">
        {SHOWS.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={show === option.value}
            onClick={() => {
              setShow(option.value)
              setPage(1)
            }}
            className={`min-h-11 shrink-0 rounded-full px-4 font-semibold ${
              show === option.value ? 'bg-brand-strong text-white' : 'bg-card text-fg-muted hover:text-fg'
            }`}
          >
            {option.label} {list ? list.counts[option.value] : ''}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-3">
        <div className="relative min-w-0 flex-1 basis-56">
          <Search size={ICON.md} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-fg-muted" aria-hidden />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(1)
            }}
            aria-label="Search members"
            placeholder="Name, email or matric number"
            className={`${field} !bg-card !pl-11`}
          />
        </div>
        {show === 'waiting' && list && list.counts.waiting > 0 && list.list_size > 0 && (
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              if (window.confirm('Approve everyone waiting whose email or name matches the official student list?'))
                void run(async () => {
                  const done = await apiPost<{ approved: number }>('/control/members/approve-listed/')
                  return done?.approved === 1 ? '1 person was approved' : `${done?.approved ?? 0} people were approved`
                })
            }}
            className="btn-maroon max-sm:w-full"
          >
            <ListChecks size={ICON.md} aria-hidden /> Approve all on the list
          </button>
        )}
      </div>
      {show === 'waiting' && list?.list_size === 0 && (
        <p className="text-fg-muted">
          There is no official student list yet, so each person must be checked by hand. Upload it under Voters.
        </p>
      )}
      {note && (
        <p role={note.bad ? 'alert' : 'status'} className={`font-semibold ${note.bad ? 'text-signal' : 'text-success'}`}>
          {note.text}
        </p>
      )}

      {!list && !error && <SkeletonText lines={6} />}
      {error && !list && <ErrorState onRetry={retry} />}
      {list?.results.length === 0 && <EmptyState title={query ? 'Nobody matches.' : show === 'waiting' ? 'Nobody is waiting.' : 'Nobody here yet.'} />}
      {list && list.results.length > 0 && (
        <ul className="divide-y divide-line rounded-[24px] bg-card px-5">
          {list.results.map((member) => {
            const says = LIST_SAYS[member.list_says]
            return (
              <li key={member.id} className="flex flex-wrap items-center gap-x-6 gap-y-3 py-4">
                <div className="min-w-0 flex-1 basis-64">
                  <p className="font-bold text-fg [overflow-wrap:anywhere]">{member.name}</p>
                  {member.matric_number && (
                    <p className="text-fg">
                      {[member.matric_number, member.department || 'Department not listed', member.level].filter(Boolean).join(', ')}
                    </p>
                  )}
                  <p className="text-sm text-fg-muted [overflow-wrap:anywhere]">{member.email}</p>
                  {says && <p className={`text-sm font-semibold ${says.tone}`}>{says.text}</p>}
                  {show === 'waiting' && member.requested_at && <p className="text-sm text-fg-muted">Asked {timeAgo(member.requested_at)}</p>}
                  {member.decided_at && show !== 'waiting' && (
                    <p className="text-sm text-fg-muted">
                      {[member.method, member.decided_by, timeAgo(member.decided_at)].filter(Boolean).join(', ')}
                      {member.reason && `: ${member.reason}`}
                    </p>
                  )}
                </div>
                {(show === 'waiting' || show === 'verified' || show === 'alumni') && (
                  <div className="flex flex-wrap gap-2">
                    {show !== 'verified' && (
                      <button type="button" disabled={busy} onClick={() => void decide(member, 'approve', 'is now a verified member')} className="btn-maroon !px-5">
                        {show === 'waiting' ? 'Approve' : 'Still a student'}
                      </button>
                    )}
                    {show !== 'alumni' && (
                      <button type="button" disabled={busy} onClick={() => void decide(member, 'alumni', 'is now recorded as alumni')} className="btn-outline !px-5">
                        Alumni
                      </button>
                    )}
                    <button type="button" disabled={busy} onClick={() => setRefusing(member)} className="min-h-11 rounded-full px-4 font-semibold text-signal hover:bg-signal/10">
                      {show === 'waiting' ? 'Refuse' : 'Remove'}
                    </button>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
      {list && (page > 1 || list.has_more) && (
        <div className="flex justify-center gap-3">
          <button type="button" disabled={page === 1} onClick={() => setPage(page - 1)} className="btn-outline disabled:opacity-40">
            Newer
          </button>
          <button type="button" disabled={!list.has_more} onClick={() => setPage(page + 1)} className="btn-outline disabled:opacity-40">
            More
          </button>
        </div>
      )}

      {refusing && (
        <Refuse
          member={refusing}
          onClose={() => setRefusing(null)}
          onDone={() => {
            setNote({ text: `${refusing.name} was told why` })
            setRefusing(null)
            refreshSilent()
          }}
        />
      )}
    </div>
  )
}

function Refuse({ member, onClose, onDone }: { member: MemberRow; onClose: () => void; onDone: () => void }) {
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  return (
    <Sheet cancel title={`Refuse ${member.name}`} onClose={onClose}>
      <form
        onSubmit={async (event) => {
          event.preventDefault()
          setBusy(true)
          try {
            await apiPost(`/control/members/${member.id}/`, { decision: 'refuse', reason })
            onDone()
          } catch (err) {
            setProblem(problemText(err))
            setBusy(false)
          }
        }}
        className="space-y-4 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
      >
        <label className="block">
          <span className="mb-1 block font-semibold text-fg">Why?</span>
          <textarea
            required
            autoFocus
            rows={3}
            minLength={3}
            maxLength={300}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className={`${field} py-3`}
          />
          <span className="mt-1 block text-sm text-fg-muted">They see this. They keep a Non-BASSA account and can ask again.</span>
        </label>
        {problem && (
          <p role="alert" className="font-semibold text-signal">
            {problem}
          </p>
        )}
        <button type="submit" disabled={busy} className="btn-maroon w-full">
          {busy ? 'Sending…' : 'Refuse and tell them'}
        </button>
      </form>
    </Sheet>
  )
}
