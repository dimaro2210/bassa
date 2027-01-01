import { ArrowLeft, GraduationCap, Mail, MapPin, Phone } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import Avatar from '../components/ui/Avatar'
import PageHero from '../components/ui/PageHero'
import SectionHeading from '../components/ui/SectionHeading'
import ShareButton from '../components/ui/ShareButton'
import { EmptyState, ErrorState, SkeletonText } from '../components/ui/States'
import { ApiError, useApi } from '../lib/api'
import type { DepartmentDetail as Department } from '../lib/types'
import NotFound from './NotFound'
import { ICON } from '../lib/icons'

export default function DepartmentDetail() {
  const { slug = '' } = useParams()
  const { data, error, loading, retry } = useApi<Department>(`/departments/${encodeURIComponent(slug)}/`)

  if (error instanceof ApiError && error.status === 404) return <NotFound />

  return (
    <>
      <PageHero
        title={data?.name ?? 'Department'}
        subtitle={data?.short_description}
        image="/images/science-lab.webp"
        crumbs={[{ to: '/departments', label: 'Departments' }, { label: data?.name ?? '...' }]}
      />

      <div className="mx-auto max-w-[1100px] px-4 py-12 sm:py-16">
        <div className="mb-8 flex flex-wrap gap-3">
          <Link to="/departments" className="max-md:hidden btn-outline">
            <ArrowLeft size={ICON.md} aria-hidden /> All Departments
          </Link>
          {data && <ShareButton title={`${data.name} | Bassa`} />}
        </div>

        {loading && <SkeletonText lines={6} />}
        {error && <ErrorState onRetry={retry} />}

        {data && (
          <div className="grid gap-10 lg:grid-cols-[1fr_320px]">
            <div className="space-y-12">
              <section aria-labelledby="dept-overview">
                <SectionHeading id="dept-overview" title="Overview" align="left" />
                <p className="max-w-prose text-lg leading-relaxed">{data.overview}</p>
              </section>

              <section aria-labelledby="dept-programmes">
                <SectionHeading id="dept-programmes" title="Programmes" align="left" />
                {data.programmes.length === 0 ? (
                  <EmptyState title="No programmes listed yet." />
                ) : (
                  <ul className="grid gap-4 sm:grid-cols-2">
                    {data.programmes.map((programme) => (
                      <li key={programme.id} className="card flex items-center gap-4 p-5">
                        <span className="icon-disc h-12 w-12">
                          <GraduationCap size={ICON.lg} aria-hidden />
                        </span>
                        <div>
                          <p className="font-bold text-success">
                            {programme.award} {programme.name}
                          </p>
                          <p className="text-sm text-fg-muted">{programme.duration_years} years</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section aria-labelledby="dept-staff">
                <SectionHeading id="dept-staff" title="Staff" align="left" />
                {data.staff.length === 0 ? (
                  <EmptyState title="No staff have been approved for listing yet.">
                    Staff appear here once their details are approved.
                  </EmptyState>
                ) : (
                  <ul className="grid gap-4 sm:grid-cols-2">
                    {data.staff.map((member) => (
                      <li key={member.id}>
                        <Link
                          to={`/leadership/staff/${member.id}`}
                          className="card card-interactive flex items-center gap-4 p-5"
                        >
                          <Avatar name={member.display_name} photoUrl={member.photo_url} />
                          <div className="min-w-0">
                            <p className="font-bold">{member.display_name}</p>
                            <p className="text-sm text-fg-muted">{member.position}</p>
                          </div>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>

            <aside className="space-y-6">
              <div className="card p-6">
                <p className="mb-4 eyebrow">
                  Head of Department
                </p>
                {data.hod ? (
                  <Link to={`/leadership/staff/${data.hod.id}`} className="flex items-center gap-4">
                    <Avatar name={data.hod.display_name} photoUrl={data.hod.photo_url} />
                    <div>
                      <p className="font-bold text-link hover:underline">{data.hod.display_name}</p>
                      <p className="text-sm text-fg-muted">{data.hod.position}</p>
                    </div>
                  </Link>
                ) : (
                  <p className="text-fg-muted">Not yet listed.</p>
                )}
              </div>

              <div className="card p-6">
                <p className="mb-4 eyebrow">Contact</p>
                <ul className="space-y-3">
                  {data.contact_email && (
                    <li>
                      <a href={`mailto:${data.contact_email}`} className="flex min-h-11 items-center gap-3 break-all text-link hover:underline">
                        <Mail size={ICON.md} className="shrink-0" aria-hidden /> {data.contact_email}
                      </a>
                    </li>
                  )}
                  {data.contact_phone && (
                    <li>
                      <a href={`tel:${data.contact_phone.replace(/\s/g, '')}`} className="flex min-h-11 items-center gap-3 text-link hover:underline">
                        <Phone size={ICON.md} className="shrink-0" aria-hidden /> {data.contact_phone}
                      </a>
                    </li>
                  )}
                  {data.office_location && (
                    <li className="flex gap-3 text-fg-muted">
                      <MapPin size={ICON.md} className="mt-0.5 shrink-0" aria-hidden /> {data.office_location}
                    </li>
                  )}
                </ul>
              </div>
            </aside>
          </div>
        )}
      </div>
    </>
  )
}
