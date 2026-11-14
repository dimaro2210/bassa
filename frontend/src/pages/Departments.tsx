import { ArrowRight, GraduationCap, Users } from 'lucide-react'
import { Link } from 'react-router-dom'
import Avatar from '../components/ui/Avatar'
import PageHero from '../components/ui/PageHero'
import { EmptyState, ErrorState, SkeletonCards } from '../components/ui/States'
import { useApi } from '../lib/api'
import type { DepartmentSummary } from '../lib/types'
import { ICON } from '../lib/icons'

export default function Departments() {
  const { data, error, loading, retry } = useApi<DepartmentSummary[]>('/departments/')

  return (
    <>
      <PageHero
        title="Departments"
        subtitle="Every department in the Faculty, with its programmes and Head of Department."
        image="/images/library.webp"
        crumbs={[{ label: 'Departments' }]}
      />
      <section className="bg-sunken px-4 py-12 sm:px-8 sm:py-16">
        <div className="mx-auto max-w-[1400px]">
          {loading && <SkeletonCards count={6} />}
          {error && <ErrorState onRetry={retry} />}
          {data && data.length === 0 && <EmptyState title="No departments have been added yet." />}
          {data && data.length > 0 && (
            <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {data.map((department) => (
                <li key={department.slug}>
                  <Link
                    to={`/departments/${department.slug}`}
                    className="card card-interactive flex h-full flex-col p-6 sm:p-8"
                  >
                    <h2 className="text-2xl font-bold text-success">{department.name}</h2>
                    <p className="mt-2 flex-1 text-fg-muted">{department.short_description}</p>

                    <div className="mt-6 flex items-center gap-4 rounded-2xl bg-canvas p-4">
                      {department.hod ? (
                        <>
                          <Avatar name={department.hod.display_name} photoUrl={department.hod.photo_url} />
                          <div className="min-w-0">
                            <p className="eyebrow">
                              Head of Department
                            </p>
                            <p className="font-semibold">{department.hod.display_name}</p>
                          </div>
                        </>
                      ) : (
                        <p className="text-sm text-fg-muted">Head of Department not yet listed.</p>
                      )}
                    </div>

                    <div className="mt-5 flex flex-wrap items-center justify-between gap-3 text-sm text-fg-muted">
                      <span className="flex items-center gap-4">
                        <span className="flex items-center gap-1">
                          <GraduationCap size={ICON.sm} aria-hidden /> {department.programme_count} programmes
                        </span>
                        <span className="flex items-center gap-1">
                          <Users size={ICON.sm} aria-hidden /> {department.staff_count} staff
                        </span>
                      </span>
                      <span className="link-underline text-base">
                        View <ArrowRight size={ICON.sm} aria-hidden />
                      </span>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </>
  )
}
