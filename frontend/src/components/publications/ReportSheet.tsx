import { useState } from 'react'
import { siteUrl } from '../../lib/adminSite'
import { apiPost } from '../../lib/api'
import { problemText } from '../control/CodeForm'
import { field } from '../control/styles'
import Sheet from './Sheet'

const REASONS = [
  ['FAKE', 'Pretending to be someone else'],
  ['SCAM', 'Scam or fraud'],
  ['ABUSE', 'Insults, threats or bullying'],
  ['SEXUAL', 'Sexual content'],
  ['SPAM', 'Spam'],
  ['OTHER', 'Something else'],
] as const

/** Tell the Super admin about an account. The person never learns who reported them. */
export default function ReportSheet({
  handle,
  name,
  post = '',
  onClose,
}: {
  handle: string
  name: string
  /** The post it is reported from. */
  post?: string
  onClose: () => void
}) {
  const [reason, setReason] = useState('')
  const [details, setDetails] = useState('')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const [sent, setSent] = useState(false)

  return (
    <Sheet cancel={!sent} title={sent ? 'Report sent' : 'Report account'} onClose={onClose}>
      {sent ? (
        <div className="space-y-4 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <p role="status" className="text-fg">
            Thank you. An admin will look at {name}'s account. We will tell you when it is done.
          </p>
          <button type="button" onClick={onClose} className="btn-maroon w-full">
            Done
          </button>
        </div>
      ) : (
        <form
          onSubmit={async (event) => {
            event.preventDefault()
            setBusy(true)
            setProblem(null)
            try {
              await apiPost(`/people/${encodeURIComponent(handle)}/report/`, { reason, details: details.trim(), post })
              setSent(true)
            } catch (error) {
              setProblem(problemText(error))
            }
            setBusy(false)
          }}
          className="flex min-h-0 flex-1 flex-col"
        >
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4">
            <fieldset>
              <legend className="mb-2 font-semibold text-fg">What is wrong with {name}'s account?</legend>
              <div className="divide-y divide-line">
                {REASONS.map(([value, label]) => (
                  <label key={value} className="flex min-h-12 cursor-pointer items-center gap-3 text-fg">
                    <input
                      type="radio"
                      name="report-reason"
                      required
                      checked={reason === value}
                      onChange={() => setReason(value)}
                      className="h-5 w-5 accent-brand-strong"
                    />
                    {label}
                  </label>
                ))}
              </div>
            </fieldset>
            <label className="block">
              <span className="mb-1 block font-semibold text-fg">Tell us more{reason === 'OTHER' ? '' : ' (optional)'}</span>
              <textarea
                rows={3}
                maxLength={1000}
                required={reason === 'OTHER'}
                minLength={reason === 'OTHER' ? 5 : undefined}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                className={`${field} py-3`}
              />
            </label>
            <p className="text-sm text-fg-muted">
              They are not told who reported them. If you are in danger or being threatened, use{' '}
              <a href={siteUrl('/alert')} className="font-semibold text-link underline">
                Safety Alert
              </a>
              .
            </p>
          </div>
          <div className="border-t border-line px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
            {problem && (
              <p role="alert" className="mb-2 font-semibold text-signal">
                {problem}
              </p>
            )}
            <button type="submit" disabled={busy || !reason} className="btn-maroon w-full disabled:opacity-40">
              {busy ? 'Sending…' : 'Send report'}
            </button>
          </div>
        </form>
      )}
    </Sheet>
  )
}
