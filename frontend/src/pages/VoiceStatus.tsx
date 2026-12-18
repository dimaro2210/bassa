import { Check, MessageSquareQuote, Search } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useLocation } from 'react-router-dom'
import PageHero from '../components/ui/PageHero'
import { ApiError, apiPost } from '../lib/api'
import { STATUS_STEPS } from '../lib/feedback'
import { formatDate } from '../lib/format'
import { ICON } from '../lib/icons'
import type { FeedbackStatus } from '../lib/types'

function initialId(state: unknown): string {
  return typeof state === 'object' && state !== null && 'tracking_id' in state
    ? String((state as { tracking_id: unknown }).tracking_id)
    : ''
}

function StatusSteps({ current }: { current: FeedbackStatus['status'] }) {
  const currentIndex = STATUS_STEPS.findIndex((step) => step.code === current)
  return (
    <ol className="space-y-3">
      {STATUS_STEPS.map((step, index) => {
        const done = index < currentIndex
        const active = index === currentIndex
        return (
          <li key={step.code} aria-current={active ? 'step' : undefined} className="flex items-start gap-3">
            <span
              className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 text-sm font-bold ${
                done || active ? 'border-brand-strong bg-brand-strong text-white' : 'border-line text-fg-muted'
              }`}
              aria-hidden
            >
              {done ? <Check size={ICON.sm} /> : index + 1}
            </span>
            <div>
              <p className={active ? 'font-bold' : done ? 'font-semibold' : 'text-fg-muted'}>
                {step.label}
                {active && <span className="sr-only"> (current status)</span>}
                {done && <span className="sr-only"> (done)</span>}
              </p>
              {active && <p className="text-sm text-fg-muted">{step.text}</p>}
            </div>
          </li>
        )
      })}
    </ol>
  )
}

/** S17: check a submission's status with its tracking ID. */
export default function VoiceStatus() {
  const { state } = useLocation()
  const [trackingId, setTrackingId] = useState(initialId(state))
  const [result, setResult] = useState<FeedbackStatus | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [checking, setChecking] = useState(false)
  const resultRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (result || error) resultRef.current?.focus()
  }, [result, error])

  async function check(event: FormEvent) {
    event.preventDefault()
    setResult(null)
    setError(null)
    if (!trackingId.trim()) {
      setError('Enter the tracking ID you were given, for example BASSA-7K3M-9QX2.')
      return
    }
    setChecking(true)
    try {
      setResult(await apiPost<FeedbackStatus>('/feedback/status/', { tracking_id: trackingId.trim() }))
    } catch (err) {
      if (err instanceof ApiError && err.status === 429) setError('Too many checks. Wait 10 minutes, then try again.')
      else if (err instanceof ApiError && err.status === 404) setError(err.message)
      else setError("Couldn't check right now. Check your connection, then try again.")
    } finally {
      setChecking(false)
    }
  }

  return (
    <>
      <PageHero
        title="Check Status"
        subtitle="See where your Student Voice message is and read BASSA's reply."
        image="/images/student-voice.webp"
        crumbs={[{ to: '/voice', label: 'Student Voice' }, { label: 'Check Status' }]}
      />

      <section className="mx-auto max-w-xl space-y-6 px-4 py-10 sm:py-14">
        <form onSubmit={check} noValidate className="card space-y-4 p-6 sm:p-8">
          <div>
            <label htmlFor="tracking-id" className="mb-1.5 block font-semibold">
              Tracking ID
            </label>
            <input
              id="tracking-id"
              value={trackingId}
              onChange={(event) => setTrackingId(event.target.value)}
              placeholder="BASSA-XXXX-XXXX"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              maxLength={40}
              className="min-h-12 w-full rounded-xl border-2 border-line bg-card px-4 font-mono text-lg uppercase tracking-wider text-fg outline-none transition-colors duration-150 placeholder:normal-case placeholder:tracking-normal placeholder:text-fg-muted focus:border-link"
            />
          </div>
          <button type="submit" disabled={checking} className="btn-maroon w-full disabled:cursor-wait disabled:opacity-70">
            <Search size={ICON.md} aria-hidden />
            {checking ? 'Checking' : 'Check Status'}
          </button>
        </form>

        <div ref={resultRef} tabIndex={-1} className="outline-none" aria-live="polite">
          {error && (
            <p role="alert" className="card border-2 border-signal p-5 font-semibold text-signal">
              {error}
            </p>
          )}

          {result && (
            <article className="card space-y-6 p-6 sm:p-8">
              <header>
                <p className="eyebrow">{result.category_label}</p>
                <h2 className="font-mono text-xl font-bold tracking-wider">{result.tracking_id}</h2>
                <p className="text-sm text-fg-muted">
                  Sent {formatDate(result.created_at)}. Last updated {formatDate(result.updated_at)}.
                </p>
              </header>

              <StatusSteps current={result.status} />

              {result.public_response ? (
                <div className="rounded-2xl bg-canvas p-5">
                  <p className="mb-2 flex items-center gap-2 font-bold text-success">
                    <MessageSquareQuote size={ICON.md} aria-hidden /> BASSA's Reply
                  </p>
                  <p className="max-w-prose whitespace-pre-line">{result.public_response}</p>
                </div>
              ) : (
                <p className="text-fg-muted">
                  No reply yet. BASSA aims to respond by {formatDate(result.response_due_by)}.
                </p>
              )}
            </article>
          )}
        </div>

        <p className="text-center text-fg-muted">
          Lost your ID? It cannot be recovered for anonymous messages.{' '}
          <Link to="/voice" className="inline-flex min-h-11 items-center font-semibold text-link hover:underline">
            Send a New Message
          </Link>
        </p>
      </section>
    </>
  )
}
