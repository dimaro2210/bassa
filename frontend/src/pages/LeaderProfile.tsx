import { ArrowLeft, MessageCircle, Phone } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import Avatar from '../components/ui/Avatar'
import PageHero from '../components/ui/PageHero'
import ShareButton from '../components/ui/ShareButton'
import { ErrorState, SkeletonText } from '../components/ui/States'
import { ApiError, useApi } from '../lib/api'
import { toTelHref, toWhatsappUrl } from '../lib/contact'
import { formatTenure } from '../lib/format'
import { ICON } from '../lib/icons'
import type { LeaderDetail } from '../lib/types'
import NotFound from './NotFound'

/** S11: one student leader and every office they have held. */
export default function LeaderProfile() {
  const { id = '' } = useParams()
  const validId = /^\d+$/.test(id)
  const { data, error, loading, retry } = useApi<LeaderDetail>(validId ? `/leadership/people/${id}/` : null)

  if (!validId || (error instanceof ApiError && error.status === 404)) return <NotFound />

  const current = data?.tenures.find((tenure) => tenure.is_current)
  const whatsappUrl = data ? toWhatsappUrl(data.whatsapp || data.phone) : null
  const telHref = data ? toTelHref(data.phone || data.whatsapp) : null

  return (
    <>
      <PageHero
        title={data?.full_name ?? 'Leader'}
        subtitle={current ? `${current.office.name}, ${current.session_label}` : data ? 'Former BASSA leader' : undefined}
        image="/images/newds.webp"
        crumbs={[{ to: '/leadership/students', label: 'Student Leaders' }, { label: data?.full_name ?? '...' }]}
      />

      <div className="mx-auto max-w-3xl px-4 py-12 sm:py-16">
        <div className="mb-8 flex flex-wrap gap-3">
          <Link to="/executives" className="max-md:hidden btn-outline">
            <ArrowLeft size={ICON.md} aria-hidden /> Meet the Executives
          </Link>
          {data && <ShareButton title={`${data.full_name} | Bassa`} />}
        </div>

        {loading && <SkeletonText lines={5} />}
        {error && <ErrorState onRetry={retry} />}

        {data && (
          <article className="card p-6 sm:p-10">
            <div className="flex flex-col items-center gap-5 text-center sm:flex-row sm:text-left">
              <Avatar
                name={data.full_name}
                photoUrl={data.photo_url}
                size="lg"
                zoomable
                subtitle={[current ? current.office.name : 'BASSA Leader', data.level, data.department].filter(Boolean).join(' · ')}
              />
              <div>
                <h2 className="text-2xl font-bold text-success">{data.full_name}</h2>
                {(data.level || data.department) && (
                  <p className="mt-1 font-medium text-fg-muted">
                    {[data.level, data.department].filter(Boolean).join(' · ')}
                  </p>
                )}
                {(whatsappUrl || telHref) && (
                  <div className="mt-3 flex flex-wrap justify-center gap-2 sm:justify-start">
                    {whatsappUrl && (
                      <a href={whatsappUrl} target="_blank" rel="noreferrer" className="btn-maroon px-4 py-2 text-sm">
                        <MessageCircle size={ICON.sm} aria-hidden /> WhatsApp
                      </a>
                    )}
                    {telHref && (
                      <a href={telHref} className="btn-outline px-4 py-2 text-sm">
                        <Phone size={ICON.sm} aria-hidden /> Call
                      </a>
                    )}
                  </div>
                )}
              </div>
            </div>

            <dl className="mt-6 grid gap-4 rounded-2xl bg-canvas p-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <dt className="eyebrow">Name</dt>
                <dd className="mt-1 font-semibold text-fg">{data.full_name}</dd>
              </div>
              <div>
                <dt className="eyebrow">Level</dt>
                <dd className="mt-1 font-semibold text-fg">{data.level || 'Not specified'}</dd>
              </div>
              <div>
                <dt className="eyebrow">Department</dt>
                <dd className="mt-1 font-semibold text-fg">{data.department || 'Not specified'}</dd>
              </div>
              <div>
                <dt className="eyebrow">Phone</dt>
                <dd className="mt-1 font-mono text-sm font-semibold text-fg">{data.phone || data.whatsapp || 'Not listed'}</dd>
              </div>
            </dl>

            {data.bio && <p className="mt-6 max-w-prose leading-relaxed">{data.bio}</p>}

            <h3 className="mb-4 mt-8 border-t border-line pt-6 text-xl font-bold text-heading">Offices Held</h3>
            <ul className="space-y-4">
              {data.tenures.map((tenure) => (
                <li key={tenure.id} className="rounded-2xl bg-canvas p-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to={`/leadership/students/${tenure.office.slug}`}
                      className="inline-flex min-h-11 items-center text-lg font-bold text-link hover:underline"
                    >
                      {tenure.office.name}
                    </Link>
                    {tenure.is_current && (
                      <span className="rounded-full bg-brand-strong px-3 py-0.5 text-xs font-semibold text-white">Current</span>
                    )}
                  </div>
                  <p className="mt-1 text-sm font-medium text-fg-muted">
                    <span className="font-semibold text-fg">Year:</span> {tenure.session_label} ({formatTenure(tenure.start_date, tenure.end_date)})
                  </p>
                  {tenure.philosophy && (
                    <div className="mt-3 rounded-xl border border-line bg-card p-3.5">
                      <p className="eyebrow">Administration Goal</p>
                      <p className="mt-1 max-w-prose text-fg">{tenure.philosophy}</p>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </article>
        )}
      </div>
    </>
  )
}
