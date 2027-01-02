import { useState } from 'react'
import { Link } from 'react-router-dom'
import { siteUrl } from '../../lib/adminSite'
import { apiPost, useApi } from '../../lib/api'
import { timeAgo } from '../../lib/format'
import { useRealtimeRefresh } from '../../lib/realtime'
import type { ReportRow } from '../../lib/types'
import Sheet from '../publications/Sheet'
import { EmptyState, ErrorState, SkeletonText } from '../ui/States'
import { problemText } from './CodeForm'
import OpenClosed from './OpenClosed'
import type { Show } from './OpenClosed'
import { field } from './styles'

const link = 'font-semibold text-link hover:underline'

/** Accounts people have reported. One decision closes every open report about that person. */
export default function ReportsCard() {
  const [show, setShow] = useState<Show>('open')
  const { data, error, retry, refreshSilent } = useApi<{ open: number; results: ReportRow[] }>(`/control/reports/?show=${show}`)
  useRealtimeRefresh('mention', refreshSilent)
  const [deciding, setDeciding] = useState<{ report: ReportRow; action: 'suspend' | 'warn' } | null>(null)
  const [note, setNote] = useState<{ bad?: boolean; text: string } | null>(null)

  async function dismiss(report: ReportRow) {
    if (!window.confirm(`Close the reports about ${report.person} without doing anything?`)) return
    try {
      await apiPost(`/control/reports/${report.id}/`, { action: 'dismiss' })
      setNote({ text: `Closed. ${report.person} was not told.` })
    } catch (err) {
      setNote({ bad: true, text: problemText(err) })
    }
    refreshSilent()
  }

  async function letBackIn(report: ReportRow) {
    if (!window.confirm(`Let ${report.person} use their account again?`)) return
    try {
      await apiPost(`/control/reports/${report.id}/let-back-in/`)
      setNote({ text: `${report.person} can sign in again, and was told by email.` })
    } catch (err) {
      setNote({ bad: true, text: problemText(err) })
    }
    refreshSilent()
  }

  return (
    <div className="space-y-4">
      <OpenClosed show={show} onShow={setShow} open={data?.open} closed="Handled" />
      {note && (
        <p role={note.bad ? 'alert' : 'status'} className={`font-semibold ${note.bad ? 'text-signal' : 'text-success'}`}>
          {note.text}
        </p>
      )}
      {!data && !error && <SkeletonText lines={6} />}
      {error && !data && <ErrorState onRetry={retry} />}
      {data?.results.length === 0 && <EmptyState title={show === 'open' ? 'No accounts reported.' : 'Nothing handled yet.'} />}
      <ul className="space-y-4">
        {data?.results.map((report) => (
          <li key={report.id} className="rounded-[24px] bg-card p-5">
            <p className="text-lg font-bold text-fg">
              {report.person_handle && report.person_active ? (
                <a href={siteUrl(`/people/${report.person_handle}`)} target="_blank" rel="noreferrer" className="hover:underline">
                  {report.person}
                </a>
              ) : (
                report.person
              )}
              {report.person_handle && <span className="ml-2 text-base font-normal text-fg-muted">@{report.person_handle}</span>}
            </p>
            <p className="font-semibold text-signal">{report.reason}</p>
            {report.details && <p className="mt-2 whitespace-pre-line text-fg [overflow-wrap:anywhere]">{report.details}</p>}
            {report.post && (
              <a href={siteUrl(`/publications/${report.post.slug}`)} target="_blank" rel="noreferrer" className={`mt-2 inline-flex min-h-11 items-center ${link}`}>
                See the post it came from
              </a>
            )}
            <p className="mt-2 text-sm text-fg-muted">
              Reported by {report.reporter} {timeAgo(report.created_at) === 'now' ? 'just now' : `${timeAgo(report.created_at)} ago`}. Keep this private.
            </p>
            {report.status === 'OPEN' ? (
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" onClick={() => setDeciding({ report, action: 'suspend' })} className="btn-maroon !px-5">
                  Suspend account
                </button>
                <button type="button" onClick={() => setDeciding({ report, action: 'warn' })} className="btn-outline !px-5">
                  Warn
                </button>
                <Link to={`/super/students/${report.person_id}`} className="btn-outline !px-5">
                  Open account
                </Link>
                <button type="button" onClick={() => void dismiss(report)} className="min-h-11 rounded-full px-4 font-semibold text-fg-muted hover:bg-canvas hover:text-fg">
                  Nothing wrong
                </button>
              </div>
            ) : (
              <>
                <p className="mt-3 text-fg">
                  <strong>{report.status_label}</strong> by {report.handled_by}
                  {report.note && `: ${report.note}`}
                </p>
                {report.status === 'SUSPENDED' && !report.person_active && (
                  <button type="button" onClick={() => void letBackIn(report)} className="btn-outline mt-3 !px-5">
                    Let back in
                  </button>
                )}
              </>
            )}
          </li>
        ))}
      </ul>
      {deciding && (
        <Decide
          {...deciding}
          onClose={() => setDeciding(null)}
          onDone={() => {
            setNote({ text: deciding.action === 'suspend' ? `${deciding.report.person} is suspended and signed out.` : `${deciding.report.person} was warned.` })
            setDeciding(null)
            refreshSilent()
          }}
        />
      )}
    </div>
  )
}

function Decide({ report, action, onClose, onDone }: { report: ReportRow; action: 'suspend' | 'warn'; onClose: () => void; onDone: () => void }) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const suspend = action === 'suspend'
  return (
    <Sheet cancel title={`${suspend ? 'Suspend' : 'Warn'} ${report.person}`} onClose={onClose}>
      <form
        onSubmit={async (event) => {
          event.preventDefault()
          setBusy(true)
          try {
            await apiPost(`/control/reports/${report.id}/`, { action, note: text })
            onDone()
          } catch (err) {
            setProblem(problemText(err))
            setBusy(false)
          }
        }}
        className="space-y-4 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
      >
        <label className="block">
          <span className="mb-1 block font-semibold text-fg">What will you tell them?</span>
          <textarea required autoFocus rows={3} minLength={3} maxLength={300} value={text} onChange={(e) => setText(e.target.value)} className={`${field} py-3`} />
          <span className="mt-1 block text-sm text-fg-muted">
            {suspend ? 'They are signed out now and get this by email. You can let them back in under Handled.' : 'They get this as a notification.'} Do not say who reported them.
          </span>
        </label>
        {problem && (
          <p role="alert" className="font-semibold text-signal">
            {problem}
          </p>
        )}
        <button type="submit" disabled={busy} className="btn-maroon w-full">
          {busy ? 'Saving…' : suspend ? 'Suspend account' : 'Send warning'}
        </button>
      </form>
    </Sheet>
  )
}
