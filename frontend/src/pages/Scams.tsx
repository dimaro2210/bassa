import {
  AlertTriangle,
  ExternalLink,
  Globe,
  Landmark,
  Megaphone,
  OctagonAlert,
  ShieldCheck,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import PageHero from '../components/ui/PageHero'
import DuesDisclaimer from '../components/ui/DuesDisclaimer'
import SectionHeading from '../components/ui/SectionHeading'
import ShareButton from '../components/ui/ShareButton'
import { EmptyState, ErrorState, SkeletonCards } from '../components/ui/States'
import { useApi } from '../lib/api'
import { formatDate, formatNaira } from '../lib/format'
import { ICON } from '../lib/icons'
import type { FeeSchedule, PaymentChannel, RedFlag, ScamAwareness } from '../lib/types'

function RedFlags({ flags }: { flags: RedFlag[] }) {
  if (flags.length === 0) return null
  return (
    <section aria-labelledby="red-flags" className="mb-16">
      <SectionHeading id="red-flags" title="Red Flags" subtitle="If you see any of these, stop and check before you pay." align="left" />
      <ul className="grid gap-4 md:grid-cols-2">
        {flags.map((flag) => (
          <li key={flag.id} className="card flex gap-4 border-l-4 border-l-uat-red p-5">
            <OctagonAlert size={ICON.lg} className="mt-0.5 shrink-0 text-signal" aria-hidden />
            <div>
              <h3 className="font-bold">{flag.title}</h3>
              <p className="mt-1 text-fg-muted">{flag.explanation}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}

function FeeTable({ schedule }: { schedule: FeeSchedule }) {
  return (
    <section aria-labelledby="fees" className="mb-16">
      <SectionHeading id="fees" title="Official Fees" subtitle={`Session ${schedule.session_label}`} align="left" />

      {schedule.is_sample && (
        <div role="note" className="card mb-6 flex gap-4 border-2 border-signal p-5">
          <AlertTriangle size={ICON.lg} className="mt-0.5 shrink-0 text-signal" aria-hidden />
          <p>
            <strong className="text-signal">Sample figures.</strong> These amounts are placeholders until the
            Bursary confirms them. Do not use them to make a payment. Check your portal invoice instead.
          </p>
        </div>
      )}

      <dl className="mb-6 grid gap-x-8 gap-y-2 text-sm sm:grid-cols-2">
        <div className="flex gap-2">
          <dt className="font-semibold">Effective from:</dt>
          <dd>{formatDate(schedule.effective_date)}</dd>
        </div>
        <div className="flex gap-2">
          <dt className="font-semibold">Last checked:</dt>
          <dd>
            {formatDate(schedule.last_verified)} by {schedule.verified_by}
          </dd>
        </div>
        <div className="flex gap-2 sm:col-span-2">
          <dt className="font-semibold">Source:</dt>
          <dd>{schedule.source}</dd>
        </div>
      </dl>

      {schedule.fees.length === 0 ? (
        <EmptyState title="No fees listed for this session yet." />
      ) : (
        <>
          {/* Phones: one row per fee. */}
          <ul className="card divide-y divide-line md:hidden">
            {schedule.fees.map((fee) => (
              <li key={fee.id} className="flex items-start justify-between gap-4 p-4">
                <div className="min-w-0">
                  <p className="font-semibold">{fee.name}</p>
                  <p className="text-sm text-fg-muted">{fee.applies_to}</p>
                  {fee.notes && <p className="mt-1 text-sm text-fg-muted">{fee.notes}</p>}
                </div>
                <p className="shrink-0 font-bold tabular-nums">{formatNaira(fee.amount_naira)}</p>
              </li>
            ))}
          </ul>

          {/* Tablets and up: a real table. */}
          <div className="card hidden md:block">
            <table className="w-full text-left">
              <caption className="sr-only">
                Official fees for session {schedule.session_label}
              </caption>
              <thead className="border-b border-line">
                <tr>
                  <th scope="col" className="eyebrow px-6 py-4">Fee</th>
                  <th scope="col" className="eyebrow px-6 py-4">Applies to</th>
                  <th scope="col" className="eyebrow px-6 py-4">Notes</th>
                  <th scope="col" className="eyebrow px-6 py-4 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {schedule.fees.map((fee) => (
                  <tr key={fee.id}>
                    <th scope="row" className="px-6 py-4 font-semibold">{fee.name}</th>
                    <td className="px-6 py-4 text-fg-muted">{fee.applies_to}</td>
                    <td className="px-6 py-4 text-fg-muted">{fee.notes}</td>
                    <td className="px-6 py-4 text-right font-bold tabular-nums">{formatNaira(fee.amount_naira)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  )
}

function Channels({ channels }: { channels: PaymentChannel[] }) {
  if (channels.length === 0) return null
  return (
    <section aria-labelledby="channels" className="mb-16">
      <SectionHeading id="channels" title="Where to Pay" subtitle="These are the only official payment channels." align="left" />
      <ul className="grid gap-4 md:grid-cols-2">
        {channels.map((channel) => {
          const Icon = channel.url ? Globe : Landmark
          return (
            <li key={channel.id} className="card flex flex-col p-6">
              <div className="mb-3 flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-strong text-white">
                  <Icon size={ICON.md} aria-hidden />
                </span>
                <h3 className="text-lg font-bold text-success">{channel.name}</h3>
              </div>
              <p className="flex-1 text-fg-muted">{channel.description}</p>
              {channel.url && (
                <a
                  href={channel.url}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-outline mt-5 self-start"
                >
                  Open {new URL(channel.url).hostname}
                  <ExternalLink size={ICON.sm} aria-hidden />
                  <span className="sr-only">(opens in a new tab)</span>
                </a>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

export default function Scams() {
  const { data, error, loading, retry } = useApi<ScamAwareness>('/scams/')

  return (
    <>
      <PageHero
        title="Scam Alert"
        subtitle="Know what you should pay and where, before anyone asks you for money."
        tone="danger"
        crumbs={[{ label: 'Scam Alert' }]}
      />

      <div className="mx-auto max-w-[1100px] px-4 py-12 sm:py-16">
        <div className="mb-8">
          <DuesDisclaimer />
        </div>
        <div className="card mb-16 flex flex-col gap-5 p-6 sm:flex-row sm:items-center sm:p-8">
          <span className="icon-disc h-16 w-16">
            <ShieldCheck size={ICON.xl} aria-hidden />
          </span>
          <div className="flex-1">
            <h2 className="text-2xl font-bold text-heading">The One Rule</h2>
            <p className="mt-1 max-w-prose text-lg">
              Pay only through your UAT portal invoice or at the Bursary.{' '}
              <strong>Never pay into a personal account</strong>, however official the person seems.
            </p>
          </div>
        </div>

        {loading && <SkeletonCards count={4} />}
        {error && <ErrorState onRetry={retry} />}

        {data && (
          <>
            <RedFlags flags={data.red_flags} />
            {data.schedule ? (
              <FeeTable schedule={data.schedule} />
            ) : (
              <section aria-labelledby="fees" className="mb-16">
                <SectionHeading id="fees" title="Official Fees" align="left" />
                <EmptyState title="The official fees have not been published here yet.">
                  Check the invoice on your UAT portal for the exact amount.
                </EmptyState>
              </section>
            )}
            <Channels channels={data.channels} />
          </>
        )}

        <section
          aria-labelledby="report"
          className="bg-footer flex flex-col items-start gap-5 rounded-card p-6 text-white sm:flex-row sm:items-center sm:justify-between sm:p-10"
        >
          <div>
            <h2 id="report" className="text-2xl font-bold">
              Seen a Scam?
            </h2>
            <p className="mt-1 max-w-prose">
              Tell BASSA. Reports can be anonymous, and they help us warn other students quickly.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link to="/voice?category=COMPLAINT&ref=scam" className="btn-white">
              <Megaphone size={ICON.md} aria-hidden />
              Report a Scam
            </Link>
            <ShareButton
              title="Scam Alert | Bassa"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border-2 border-white px-6 py-2.5 font-semibold text-white transition-colors duration-150 hover:bg-white/15 active:bg-white/25"
            />
          </div>
        </section>
      </div>
    </>
  )
}
