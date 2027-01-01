import { ArrowLeft, Building2, CalendarDays, Mail, Phone } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import Avatar from '../components/ui/Avatar'
import PageHero from '../components/ui/PageHero'
import ShareButton from '../components/ui/ShareButton'
import { ErrorState, SkeletonText } from '../components/ui/States'
import { ApiError, useApi } from '../lib/api'
import { formatDate } from '../lib/format'
import type { StaffDetail } from '../lib/types'
import NotFound from './NotFound'
import { ICON } from '../lib/icons'

export default function StaffProfile() {
  const { id = '' } = useParams()
  const validId = /^\d+$/.test(id)
  const { data, error, loading, retry } = useApi<StaffDetail>(validId ? `/staff/${id}/` : null)

  if (!validId || (error instanceof ApiError && error.status === 404)) return <NotFound />

  return (
    <>
      <PageHero
        title={data?.display_name ?? 'Staff profile'}
        subtitle={data?.position}
        image="/images/academic-staff.webp"
        crumbs={[{ to: '/leadership/staff', label: 'Staff Directory' }, { label: data?.display_name ?? '...' }]}
      />

      <div className="mx-auto max-w-3xl px-4 py-12 sm:py-16">
        <div className="mb-8 flex flex-wrap gap-3">
          <Link to="/leadership/staff" className="max-md:hidden btn-outline">
            <ArrowLeft size={ICON.md} aria-hidden /> Staff Directory
          </Link>
          {data && <ShareButton title={`${data.display_name} | Bassa`} />}
        </div>

        {loading && <SkeletonText lines={5} />}
        {error && <ErrorState onRetry={retry} />}

        {data && (
          <article className="card p-6 sm:p-10">
            <div className="flex flex-col items-center gap-5 text-center sm:flex-row sm:text-left">
              <Avatar
                name={data.display_name}
                photoUrl={data.photo_url}
                size="lg"
                zoomable
                subtitle={data.position}
              />
              <div>
                <h2 className="text-2xl font-bold text-success">{data.display_name}</h2>
                <p className="text-lg">{data.position}</p>
                {data.is_hod && (
                  <span className="mt-2 inline-block rounded-full bg-brand-strong px-3 py-1 text-xs font-semibold text-white">
                    Head of Department
                  </span>
                )}
              </div>
            </div>

            <dl className="mt-8 grid gap-4 border-t border-line pt-6 sm:grid-cols-2">
              {data.department && (
                <div>
                  <dt className="flex items-center gap-2 text-sm font-semibold text-heading">
                    <Building2 size={ICON.sm} aria-hidden /> Department
                  </dt>
                  <dd>
                    <Link to={`/departments/${data.department.slug}`} className="inline-flex min-h-11 items-center text-link hover:underline">
                      {data.department.name}
                    </Link>
                  </dd>
                </div>
              )}
              {data.tenure_start && (
                <div>
                  <dt className="flex items-center gap-2 text-sm font-semibold text-heading">
                    <CalendarDays size={ICON.sm} aria-hidden /> Tenure in office
                  </dt>
                  <dd>
                    {formatDate(data.tenure_start)} to {data.tenure_end ? formatDate(data.tenure_end) : 'present'}
                  </dd>
                </div>
              )}
            </dl>

            {data.bio && <p className="mt-6 leading-relaxed text-fg-muted">{data.bio}</p>}

            {(data.official_email || data.official_phone) && (
              <div className="mt-8 flex flex-wrap gap-3">
                {data.official_email && (
                  <a href={`mailto:${data.official_email}`} className="btn-maroon">
                    <Mail size={ICON.md} aria-hidden /> Send Email
                  </a>
                )}
                {data.official_phone && (
                  <a href={`tel:${data.official_phone.replace(/\s/g, '')}`} className="btn-outline">
                    <Phone size={ICON.md} aria-hidden /> Call Office
                  </a>
                )}
              </div>
            )}
          </article>
        )}
      </div>
    </>
  )
}
