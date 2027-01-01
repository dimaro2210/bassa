import { useState } from 'react'
import { apiPost, useApi } from '../../lib/api'
import { formatDate } from '../../lib/format'
import { useRealtimeRefresh } from '../../lib/realtime'
import type { HelpRow } from '../../lib/types'
import { EmptyState, ErrorState, SkeletonText } from '../ui/States'
import { problemText } from './CodeForm'
import OpenClosed from './OpenClosed'
import type { Show } from './OpenClosed'
import { field } from './styles'

/** Messages from Help and support, oldest first, with a box to reply. */
export default function HelpCard() {
  const [show, setShow] = useState<Show>('open')
  const { data, error, retry, refreshSilent } = useApi<{ open: number; results: HelpRow[] }>(`/control/help/?show=${show}`)
  useRealtimeRefresh('mention', refreshSilent)
  const [note, setNote] = useState<string | null>(null)

  return (
    <div className="space-y-4">
      <OpenClosed show={show} onShow={setShow} open={data?.open} closed="Answered" />
      {note && (
        <p role="status" className="font-semibold text-success">
          {note}
        </p>
      )}
      {!data && !error && <SkeletonText lines={6} />}
      {error && !data && <ErrorState onRetry={retry} />}
      {data?.results.length === 0 && <EmptyState title={show === 'open' ? 'Nobody is waiting for help.' : 'Nothing answered yet.'} />}
      <ul className="space-y-4">
        {data?.results.map((message) => (
          <li key={message.id} className="rounded-[24px] bg-card p-5">
            <p className="font-bold text-fg">{message.topic}</p>
            <p className="text-sm text-fg-muted [overflow-wrap:anywhere]">
              {[message.name, message.handle ? `@${message.handle}` : 'No account', message.email, formatDate(message.created_at)].join(', ')}
            </p>
            <p className="mt-3 whitespace-pre-line text-fg [overflow-wrap:anywhere]">{message.message}</p>
            {message.replied_at ? (
              <div className="mt-4 rounded-2xl bg-canvas p-4">
                <p className="text-sm font-semibold text-fg-muted">
                  {message.replied_by}, {formatDate(message.replied_at)}
                </p>
                <p className="mt-1 whitespace-pre-line text-fg">{message.reply}</p>
              </div>
            ) : (
              <Reply
                message={message}
                onDone={(emailed) => {
                  setNote(emailed ? `Your reply went to ${message.name}.` : `${message.name} can read your reply in the app. The email could not be sent.`)
                  refreshSilent()
                }}
              />
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}

function Reply({ message, onDone }: { message: HelpRow; onDone: (emailed: boolean) => void }) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  return (
    <form
      onSubmit={async (event) => {
        event.preventDefault()
        setBusy(true)
        setProblem(null)
        try {
          const done = await apiPost<{ emailed: boolean }>(`/control/help/${message.id}/`, { reply: text })
          onDone(done?.emailed ?? false)
        } catch (err) {
          setProblem(problemText(err))
          setBusy(false)
        }
      }}
      className="mt-4 space-y-3"
    >
      <textarea
        required
        rows={3}
        maxLength={2000}
        value={text}
        onChange={(e) => setText(e.target.value)}
        aria-label={`Reply to ${message.name}`}
        placeholder="Write a reply"
        className={`${field} py-3`}
      />
      {problem && (
        <p role="alert" className="font-semibold text-signal">
          {problem}
        </p>
      )}
      <button type="submit" disabled={busy || !text.trim()} className="btn-maroon disabled:opacity-40">
        {busy ? 'Sending…' : 'Send reply'}
      </button>
    </form>
  )
}
