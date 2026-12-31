import {
  ArrowUpRight,
  Atom,
  Building2,
  Cpu,
  Dna,
  FlaskConical,
  GraduationCap,
  Leaf,
  Microscope,
  Sigma,
  TestTubeDiagonal,
  Users,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import PageHero from '../components/ui/PageHero'
import SectionHeading from '../components/ui/SectionHeading'
import { EmptyState, ErrorState, SkeletonCards } from '../components/ui/States'
import { useApi } from '../lib/api'
import type { DepartmentSummary } from '../lib/types'

const bannerThemes = ['blush', 'graphite', 'ice'] as const

function getDepartmentPresentation(department: DepartmentSummary, index: number) {
  const slug = department.slug.toLowerCase()
  const variant = bannerThemes[index % bannerThemes.length]

  let IconComponent = Building2

  if (slug.includes('computer')) {
    IconComponent = Cpu
  } else if (slug.includes('physics')) {
    IconComponent = Atom
  } else if (slug.includes('microbiology')) {
    IconComponent = Microscope
  } else if (slug.includes('biotech')) {
    IconComponent = Dna
  } else if (slug.includes('biochem')) {
    IconComponent = TestTubeDiagonal
  } else if (slug.includes('biology')) {
    IconComponent = Leaf
  } else if (slug.includes('chemistry')) {
    IconComponent = FlaskConical
  } else if (slug.includes('math')) {
    IconComponent = Sigma
  }

  const hodTag = department.hod?.display_name

  return {
    variant,
    IconComponent,
    hodTag,
  }
}

export default function Departments() {
  const { data, error, loading, retry } = useApi<DepartmentSummary[]>('/departments/')

  return (
    <div className="mx-auto flex max-w-[1460px] flex-col gap-5 px-2.5 py-3 sm:gap-7 sm:px-5 sm:py-5">
      <PageHero
        title="Departments"
        subtitle="Explore the departments in the Faculty of Basic & Applied Sciences, with their programmes and Heads of Department."
        image="/images/science-lab.webp"
        crumbs={[{ label: 'Departments' }]}
        className="rounded-[28px] border border-line shadow-card sm:rounded-[36px]"
      />

      <section
        aria-labelledby="departments-heading"
        className="announcements-static-section px-4 py-14 sm:px-8 sm:py-20"
      >
        <div className="relative z-[1] mx-auto max-w-[1260px]">
          <p className="mb-2 text-center text-xs font-semibold uppercase tracking-[0.22em] text-white/75">
            Faculty of Basic &amp; Applied Sciences
          </p>
          <SectionHeading
            id="departments-heading"
            tone="inverse"
            title={data ? `${data.length} Academic Departments` : 'Academic Departments'}
            subtitle="Choose any department to inspect B.Sc. programmes, staff, and HOD contact details"
          />

          {loading && <SkeletonCards count={6} />}
          {error && <ErrorState onRetry={retry} />}
          {data && data.length === 0 && <EmptyState title="No departments have been added yet." />}
          {data && data.length > 0 && (
            <ul className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {data.map((department, idx) => {
                const meta = getDepartmentPresentation(department, idx)
                const BannerIcon = meta.IconComponent
                const detailUrl = `/departments/${department.slug}`

                return (
                  <li key={department.slug} className="ui-notice-card">
                    {/* Top visual banner inset matching Announcements UI Card */}
                    <div className={`ui-notice-banner ui-notice-banner--${meta.variant}`}>
                      <div
                        className={`flex h-12 w-12 items-center justify-center rounded-2xl ${
                          meta.variant === 'graphite'
                            ? 'border border-white/20 bg-white/10 text-white'
                            : 'bg-current/10'
                        }`}
                      >
                        <BannerIcon size={24} strokeWidth={2.2} aria-hidden />
                      </div>
                      <div className="leading-none">
                        <span className="block font-mono text-xs font-semibold tracking-[0.26em] opacity-80">
                          DEPARTMENT OF
                        </span>
                        <span className="ui-notice-word mt-1.5 block font-black uppercase tracking-tight">
                          {department.name}
                        </span>
                      </div>
                    </div>

                    {/* Lower dark card content */}
                    <div className="flex flex-1 flex-col justify-between px-3 pb-2.5 pt-4">
                      <div>
                        <div className="flex items-start justify-between gap-3">
                          <h2 className="text-lg font-bold leading-snug tracking-tight text-fg">
                            <Link to={detailUrl} className="hover:underline">
                              {department.name}
                            </Link>
                          </h2>
                          <Link
                            to={detailUrl}
                            aria-label={`Open ${department.name} department`}
                            className="ui-notice-icon-pill shrink-0"
                          >
                            <Building2 size={15} aria-hidden />
                          </Link>
                        </div>

                        <p className="mt-2.5 line-clamp-3 text-sm leading-relaxed text-fg-muted">
                          {department.short_description}
                        </p>
                      </div>

                      <div className="mt-4">
                        {meta.hodTag && (
                          <div className="ui-notice-divider pt-3">
                            <span className="ui-notice-chip">HOD: {meta.hodTag}</span>
                          </div>
                        )}

                        {/* Bottom divider + programme/staff metrics + Explore CTA */}
                        <div className="ui-notice-divider mt-3 flex flex-wrap items-center justify-between gap-2 pt-3">
                          <div className="flex items-center gap-1.5">
                            <span className="ui-notice-chip">
                              <GraduationCap size={12} aria-hidden />
                              {department.programme_count} prog
                            </span>
                            {department.staff_count > 0 && (
                              <span className="ui-notice-chip">
                              <Users size={12} aria-hidden />
                              {department.staff_count} staff
                              </span>
                            )}
                          </div>

                          <Link to={detailUrl} className="ui-notice-cta">
                            Explore dept
                            <ArrowUpRight size={14} aria-hidden />
                          </Link>
                        </div>
                      </div>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </section>
    </div>
  )
}
