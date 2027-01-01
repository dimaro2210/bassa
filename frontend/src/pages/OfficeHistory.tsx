import { ArrowLeft } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import Avatar from '../components/ui/Avatar'
import PageHero from '../components/ui/PageHero'
import SectionHeading from '../components/ui/SectionHeading'
import ShareButton from '../components/ui/ShareButton'
import { EmptyState, ErrorState, SkeletonText } from '../components/ui/States'
import { ApiError, useApi } from '../lib/api'
import { formatTenure } from '../lib/format'
import { ICON } from '../lib/icons'
import type { OfficeHistory as OfficeHistoryData } from '../lib/types'
import NotFound from './NotFound'

/** S10: every tenure of one office, newest first. */
export default function OfficeHistory() {
  const { office = '' } = useParams()
  const { data, error, loading, retry } = useApi<OfficeHistoryData>(`/leadership/offices/${encodeURIComponent(office)}/`)

  if (error instanceof ApiError && error.status === 404) return <NotFound />

  return (
    <>
      <PageHero
        title={data?.name ?? 'Office'}
        subtitle={data?.description || undefined}
        image="/images/uat_studt2.webp"
        crumbs={[{ to: '/leadership/students', label: 'Student Leaders' }, { label: data?.name ?? '...' }]}
      />

      <div className="mx-auto max-w-3xl px-4 py-12 sm:py-16">
        <div className="mb-10 flex flex-wrap gap-3">
          <Link to="/leadership/students" className="max-md:hidden btn-outline">
            <ArrowLeft size={ICON.md} aria-hidden /> All Leaders
          </Link>
          {data && <ShareButton title={`${data.name} | Bassa`} />}
        </div>

        {loading && <SkeletonText lines={6} />}
        {error && <ErrorState onRetry={retry} />}

        {data && (
          <section aria-labelledby="history">
            <SectionHeading id="history" title="Every Holder" subtitle="Newest first. Past holders always stay on record." align="left" />
            {data.history.length === 0 ? (
              <EmptyState title="Nobody has held this office yet." />
            ) : (
              <ol className="relative ml-3 border-l-4 border-brand/40">
                {data.history.map((tenure) => (
                  <li key={tenure.id} className="relative mb-8 pl-8 last:mb-0">
                    <span
                      className={`absolute -left-[14px] top-5 h-6 w-6 rounded-full border-4 border-canvas ${
                        tenure.is_current ? 'bg-brand' : 'bg-line'
                      }`}
                      aria-hidden
                    />
                    <div className="card p-5">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-xl font-bold text-heading">{tenure.session_label}</p>
                        {tenure.is_current && (
                          <span className="rounded-full bg-brand-strong px-3 py-0.5 text-xs font-semibold text-white">
                            Current
                          </span>
                        )}
                      </div>
                      <div className="mt-3 flex items-center gap-4">
                        <Avatar
                          name={tenure.leader.full_name}
                          photoUrl={tenure.leader.photo_url}
                          zoomable
                          subtitle={[data.name, tenure.session_label, tenure.leader.department].filter(Boolean).join(' · ')}
                        />
                        <div className="min-w-0">
                          <Link
                            to={`/leadership/students/people/${tenure.leader.id}`}
                            className="inline-flex min-h-11 items-center font-bold text-success hover:underline"
                          >
                            {tenure.leader.full_name}
                          </Link>
                          <p className="text-sm text-fg-muted">{formatTenure(tenure.start_date, tenure.end_date)}</p>
                        </div>
                      </div>
                      {tenure.philosophy && <p className="mt-3 max-w-prose text-fg-muted">{tenure.philosophy}</p>}
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>
        )}
      </div>
    </>
  )
}
