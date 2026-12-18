import { Check, CircleCheck, Copy, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import PageHero from '../components/ui/PageHero'
import { daysText } from '../lib/feedback'
import { formatDate } from '../lib/format'
import { ICON } from '../lib/icons'
import type { FeedbackReceipt } from '../lib/types'

function isReceipt(value: unknown): value is FeedbackReceipt {
  return typeof value === 'object' && value !== null && 'tracking_id' in value
}

/** S16: shows the tracking ID once, right after a message is sent. */
export default function VoiceSubmitted() {
  const { state } = useLocation()
  const receipt = isReceipt(state) ? state : null
  const [copied, setCopied] = useState(false)

  async function copy() {
    if (!receipt) return
    try {
      await navigator.clipboard.writeText(receipt.tracking_id)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2500)
    } catch {
      // Clipboard blocked: the ID stays visible and selectable.
    }
  }

  return (
    <>
      <PageHero title="Message Sent" subtitle="Thank you for speaking up." image="/images/student-voice.webp" crumbs={[{ to: '/voice', label: 'Student Voice' }, { label: 'Sent' }]} />

      <section className="mx-auto max-w-xl px-4 py-10 sm:py-14">
        {receipt ? (
          <div className="card space-y-6 p-6 text-center sm:p-10">
            <CircleCheck size={ICON.xxl} className="mx-auto text-success" aria-hidden />
            <div>
              <p className="eyebrow">Your tracking ID</p>
              <p className="mt-2 select-all break-all font-mono text-3xl font-bold tracking-wider sm:text-4xl" aria-live="polite">
                {receipt.tracking_id}
              </p>
            </div>
            <button type="button" onClick={copy} className="btn-outline mx-auto">
              {copied ? <Check size={ICON.md} aria-hidden /> : <Copy size={ICON.md} aria-hidden />}
              {copied ? 'Copied' : 'Copy ID'}
            </button>

            <div className="flex gap-3 rounded-xl border-2 border-signal p-4 text-left">
              <TriangleAlert size={ICON.lg} className="mt-0.5 shrink-0 text-signal" aria-hidden />
              <p>
                <strong>Save this ID now.</strong> It is the only way to check your {receipt.category_label.toLowerCase()},
                and BASSA cannot look it up for you if you sent it anonymously.
              </p>
            </div>

            <p className="text-fg-muted">
              We aim to reply within {daysText(receipt.target_hours)}, by {formatDate(receipt.response_due_by)}.
            </p>

            <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
              <Link to="/voice/status" state={{ tracking_id: receipt.tracking_id }} className="btn-maroon">
                Check Status
              </Link>
              <Link to="/" className="btn-outline">
                Back to Home
              </Link>
            </div>
          </div>
        ) : (
          <div className="card space-y-5 p-6 text-center sm:p-10">
            <p className="text-lg">
              This page shows your tracking ID once, straight after you send a message. If you saved your ID, check
              your status now.
            </p>
            <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
              <Link to="/voice/status" className="btn-maroon">
                Check Status
              </Link>
              <Link to="/voice" className="btn-outline">
                Send a Message
              </Link>
            </div>
          </div>
        )}
      </section>
    </>
  )
}
