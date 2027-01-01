import { ArrowLeft, CalendarCheck, Check, ThumbsDown, ThumbsUp, TriangleAlert, UserRound } from 'lucide-react'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import PageHero from '../components/ui/PageHero'
import ShareButton from '../components/ui/ShareButton'
import { ErrorState, SkeletonText } from '../components/ui/States'
import { ApiError, apiPost, useApi } from '../lib/api'
import { formatDate } from '../lib/format'
import { ICON } from '../lib/icons'
import type { FeedbackReceipt, GuideDetail } from '../lib/types'
import NotFound from './NotFound'

type VoteState = 'idle' | 'yes' | 'no' | 'sent' | 'already'

/** "Was this helpful?" Yes records a vote. No records a vote and asks what was wrong (blueprint S13). */
function Helpful({ guide }: { guide: GuideDetail }) {
  const [state, setState] = useState<VoteState>(guide.already_voted ? 'already' : 'idle')
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [receipt, setReceipt] = useState<FeedbackReceipt | null>(null)
  const [busy, setBusy] = useState(false)

  async function vote(helpful: boolean) {
    setError(null)
    setBusy(true)
    try {
      await apiPost(`/guides/${guide.slug}/vote/`, { helpful })
      setState(helpful ? 'yes' : 'no')
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) setState('already')
      else setError("Your answer wasn't saved. Check your connection, then try again.")
    } finally {
      setBusy(false)
    }
  }

  async function sendReason(event: FormEvent) {
    event.preventDefault()
    if (reason.trim().length < 10) {
      setError('Write at least 10 characters so the guide owner knows what to fix.')
      return
    }
    setError(null)
    setBusy(true)
    try {
      const result = await apiPost<FeedbackReceipt>('/feedback/', {
        category: 'SUGGESTION',
        message: `Guide "${guide.title}": ${reason.trim()}`.slice(0, 2000),
        is_anonymous: true,
        reference: 'guide',
      })
      setReceipt(result)
      setState('sent')
    } catch (err) {
      setError(err instanceof ApiError && err.status === 429
        ? 'You have sent several messages in a short time. Wait an hour, then try again.'
        : "Your note wasn't sent. Check your connection, then try again.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <section aria-labelledby="helpful" className="card p-6 sm:p-8" aria-live="polite">
      {state === 'idle' && (
        <>
          <h2 id="helpful" className="text-xl font-bold">Was this guide helpful?</h2>
          <div className="mt-4 flex flex-wrap gap-3">
            <button type="button" disabled={busy} onClick={() => vote(true)} className="btn-outline">
              <ThumbsUp size={ICON.md} aria-hidden /> Yes
            </button>
            <button type="button" disabled={busy} onClick={() => vote(false)} className="btn-outline">
              <ThumbsDown size={ICON.md} aria-hidden /> No
            </button>
          </div>
        </>
      )}

      {(state === 'yes' || state === 'already') && (
        <p id="helpful" className="flex items-center gap-2 font-semibold text-success">
          <Check size={ICON.md} aria-hidden />
          {state === 'yes' ? 'Thanks for letting us know.' : 'Thanks, you have already rated this guide.'}
        </p>
      )}

      {state === 'no' && (
        <form onSubmit={sendReason} noValidate>
          <h2 id="helpful" className="text-xl font-bold">What went wrong?</h2>
          <label htmlFor="reason" className="mt-1 block text-fg-muted">
            Tell the guide owner what was missing or out of date. This is sent anonymously through Student Voice.
          </label>
          <textarea
            id="reason"
            rows={3}
            maxLength={1500}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            className="mt-3 w-full rounded-xl border-2 border-line bg-card px-4 py-3 text-base text-fg outline-none transition-colors duration-150 focus:border-link"
          />
          <button type="submit" disabled={busy} className="btn-maroon mt-3">
            {busy ? 'Sending' : 'Send to Student Voice'}
          </button>
        </form>
      )}

      {state === 'sent' && receipt && (
        <div id="helpful">
          <p className="flex items-center gap-2 font-semibold text-success">
            <Check size={ICON.md} aria-hidden /> Thanks. Your note was sent.
          </p>
          <p className="mt-2 text-fg-muted">
            Tracking ID: <span className="select-all font-mono font-bold text-fg">{receipt.tracking_id}</span>
          </p>
          <Link to="/voice/status" state={{ tracking_id: receipt.tracking_id }} className="inline-flex min-h-11 items-center font-semibold text-link hover:underline">
            Check Status
          </Link>
        </div>
      )}

      {error && (
        <p role="alert" className="mt-3 font-semibold text-signal">
          {error}
        </p>
      )}
    </section>
  )
}

/** S13: one guide with numbered steps. */
export default function Guide() {
  const { slug = '' } = useParams()
  const { data, error, loading, retry } = useApi<GuideDetail>(`/guides/${encodeURIComponent(slug)}/`)

  if (error instanceof ApiError && error.status === 404) return <NotFound />

  return (
    <>
      <PageHero
        title={data?.title ?? 'Guide'}
        subtitle={data?.summary}
        image="/images/library.webp"
        crumbs={[{ to: '/tutorials', label: 'Portal Guides' }, { label: data?.title ?? '...' }]}
      />

      <div className="mx-auto max-w-3xl space-y-8 px-4 py-10 sm:py-14">
        <div className="flex flex-wrap gap-3">
          <Link to="/tutorials" className="max-md:hidden btn-outline">
            <ArrowLeft size={ICON.md} aria-hidden /> All Guides
          </Link>
          {data && <ShareButton title={`${data.title} | Bassa`} />}
        </div>

        {loading && <SkeletonText lines={8} />}
        {error && <ErrorState onRetry={retry} />}

        {data && (
          <>
            <dl className="flex flex-wrap gap-x-8 gap-y-2 text-sm text-fg-muted">
              {data.owner && (
                <div className="flex items-center gap-2">
                  <UserRound size={ICON.sm} aria-hidden />
                  <dt className="sr-only">Owner</dt>
                  <dd>Kept up to date by {data.owner}</dd>
                </div>
              )}
              <div className="flex items-center gap-2">
                <CalendarCheck size={ICON.sm} aria-hidden />
                <dt className="sr-only">Last checked</dt>
                <dd>Last checked {formatDate(data.last_verified_at)}</dd>
              </div>
            </dl>

            {(data.is_sample || data.is_stale) && (
              <div role="note" className="card flex gap-4 border-2 border-signal p-5">
                <TriangleAlert size={ICON.lg} className="mt-0.5 shrink-0 text-signal" aria-hidden />
                <p>
                  {data.is_sample ? (
                    <>
                      <strong className="text-signal">Sample guide.</strong> These steps have not been checked against
                      the live portal yet. Screens may differ.
                    </>
                  ) : (
                    <>
                      <strong className="text-signal">Needs re-check.</strong> The portal may have changed since this guide
                      was last checked. If a step does not match, tell us below.
                    </>
                  )}
                </p>
              </div>
            )}

            <ol className="space-y-5">
              {data.steps.map((step, index) => (
                <li key={step.id} className="card flex gap-4 p-5 sm:p-6">
                  <span className="icon-disc h-10 w-10 text-lg font-bold" aria-hidden>
                    {index + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <h2 className="text-lg font-bold">
                      <span className="sr-only">Step {index + 1}: </span>
                      {step.title}
                    </h2>
                    <p className="mt-1 max-w-prose whitespace-pre-line text-fg-muted">{step.body}</p>
                    {step.screenshot_url && (
                      <img
                        src={step.screenshot_url}
                        alt={step.screenshot_alt}
                        loading="lazy"
                        className="mt-4 w-full rounded-xl border border-line"
                      />
                    )}
                  </div>
                </li>
              ))}
            </ol>

            <Helpful guide={data} />
          </>
        )}
      </div>
    </>
  )
}
