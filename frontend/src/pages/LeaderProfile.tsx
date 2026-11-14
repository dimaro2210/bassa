import { ArrowLeft } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import Avatar from '../components/ui/Avatar'
import PageHero from '../components/ui/PageHero'
import ShareButton from '../components/ui/ShareButton'
import { ErrorState, SkeletonText } from '../components/ui/States'
import { ApiError, useApi } from '../lib/api'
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
          <Link to="/leadership/students" className="btn-outline">
            <ArrowLeft size={ICON.md} aria-hidden /> All Leaders
          </Link>
          {data && <ShareButton title={`${data.full_name} | Bassa`} />}
        </div>

        {loading && <SkeletonText lines={5} />}
        {error && <ErrorState onRetry={retry} />}

        {data && (
          <article className="card p-6 sm:p-10">
            <div className="flex flex-col items-center gap-5 text-center sm:flex-row sm:text-left">
              <Avatar name={data.full_name} photoUrl={data.photo_url} size="lg" />
              <div>
                <h2 className="text-2xl font-bold text-success">{data.full_name}</h2>
                {data.department && <p className="text-fg-muted">{data.department}</p>}
              </div>
            </div>
            {data.bio && <p className="mt-6 max-w-prose leading-relaxed">{data.bio}</p>}

            <h3 className="mb-4 mt-8 border-t border-line pt-6 text-xl font-bold text-heading">Offices Held</h3>
            <ul className="space-y-4">
              {data.tenures.map((tenure) => (
                <li key={tenure.id} className="rounded-2xl bg-canvas p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to={`/leadership/students/${tenure.office.slug}`}
                      className="inline-flex min-h-11 items-center font-bold text-link hover:underline"
                    >
                      {tenure.office.name}
                    </Link>
                    {tenure.is_current && (
                      <span className="rounded-full bg-brand-strong px-3 py-0.5 text-xs font-semibold text-white">Current</span>
                    )}
                  </div>
                  <p className="text-sm text-fg-muted">
                    {tenure.session_label}: {formatTenure(tenure.start_date, tenure.end_date)}
                  </p>
                  {tenure.philosophy && <p className="mt-2 max-w-prose">{tenure.philosophy}</p>}
                </li>
              ))}
            </ul>
          </article>
        )}
      </div>
    </>
  )
}
