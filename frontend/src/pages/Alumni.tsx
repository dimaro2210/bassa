import { ArrowRight, Briefcase, ExternalLink, GraduationCap, MessageSquarePlus, Quote, Search } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import Avatar from '../components/ui/Avatar'
import PageHero from '../components/ui/PageHero'
import SectionHeading from '../components/ui/SectionHeading'
import { EmptyState, ErrorState, SkeletonCards } from '../components/ui/States'
import { useApi } from '../lib/api'
import { ICON } from '../lib/icons'
import type { AlumniDirectoryResponse, DepartmentSummary } from '../lib/types'

/** BASSA Alumni directory and past student-leader connection hub. */
export default function Alumni() {
  const [params, setParams] = useSearchParams()
  const department = params.get('department') ?? ''
  const year = params.get('year') ?? ''
  const urlQuery = params.get('q') ?? ''
  const [query, setQuery] = useState(urlQuery)

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (query.trim() === urlQuery) return
      const next = new URLSearchParams(params)
      if (query.trim()) next.set('q', query.trim())
      else next.delete('q')
      setParams(next, { replace: true })
    }, 300)
    return () => window.clearTimeout(timer)
  }, [query, urlQuery, params, setParams])

  const apiParams = new URLSearchParams()
  if (urlQuery) apiParams.set('q', urlQuery)
  if (department) apiParams.set('department', department)
  if (year) apiParams.set('year', year)

  const alumni = useApi<AlumniDirectoryResponse>(`/leadership/alumni/?${apiParams.toString()}`)
  const departments = useApi<DepartmentSummary[]>('/departments/')

  function setFilter(key: 'department' | 'year', value: string) {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next, { replace: true })
  }

  const chip = (active: boolean) =>
    `min-h-11 shrink-0 rounded-full px-5 text-sm font-semibold transition-colors ${
      active ? 'bg-uat-blue text-white' : 'bg-card text-fg shadow-sm hover:bg-link/10'
    }`

  const hasSample = Boolean(alumni.data?.results.some((item) => item.is_sample))

  return (
    <>
      <PageHero
        title="BASSA Alumni"
        subtitle="Graduates of the Faculty of Basic and Applied Sciences — their journeys, careers, and advice for current students."
        image="/images/campus.webp"
        crumbs={[{ label: 'Alumni' }]}
      />

      <section className="bg-sunken px-4 py-10 sm:px-8 sm:py-14">
        <div className="mx-auto max-w-[1400px]">
          <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-1 items-center gap-2 rounded-full bg-card p-2 shadow-card sm:max-w-xl">
              <Search size={ICON.md} className="ml-3 shrink-0 text-link" aria-hidden />
              <label htmlFor="alumni-search" className="sr-only">
                Search alumni
              </label>
              <input
                id="alumni-search"
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search by name, career, company, or former office"
                className="min-h-11 min-w-0 flex-1 bg-transparent outline-none placeholder:text-fg-muted"
              />
            </div>

            <Link to="/voice?category=OTHER&ref=alumni" className="btn-maroon shrink-0">
              <MessageSquarePlus size={ICON.md} aria-hidden />
              Submit Alumni Profile
            </Link>
          </div>

          <div className="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4 pb-2" role="group" aria-label="Filter by department">
            <button type="button" className={chip(!department)} aria-pressed={!department} onClick={() => setFilter('department', '')}>
              All Departments
            </button>
            {departments.data?.map((item) => (
              <button
                key={item.slug}
                type="button"
                className={chip(department === item.slug)}
                aria-pressed={department === item.slug}
                onClick={() => setFilter('department', item.slug)}
              >
                {item.name}
              </button>
            ))}
          </div>

          {alumni.data && alumni.data.years.length > 0 && (
            <div className="-mx-4 mb-8 flex gap-2 overflow-x-auto px-4 pb-2" role="group" aria-label="Filter by graduation year">
              <button type="button" className={chip(!year)} aria-pressed={!year} onClick={() => setFilter('year', '')}>
                All Classes
              </button>
              {alumni.data.years.map((y) => (
                <button
                  key={y}
                  type="button"
                  className={chip(year === String(y))}
                  aria-pressed={year === String(y)}
                  onClick={() => setFilter('year', String(y))}
                >
                  Class of {y}
                </button>
              ))}
            </div>
          )}

          {hasSample && (
            <div role="note" className="card mb-8 border-2 border-link/20 p-4 text-sm text-fg-muted">
              <strong className="text-fg">Sample alumni directory:</strong> Profiles marked below are placeholders until
              verified BASSA graduates submit or confirm their details with photo consent.
            </div>
          )}

          {alumni.loading && <SkeletonCards count={6} />}
          {alumni.error && <ErrorState onRetry={alumni.retry} />}
          {alumni.data && alumni.data.results.length === 0 && (
            <EmptyState title="No alumni match that search or filter yet." />
          )}

          {alumni.data && alumni.data.results.length > 0 && (
            <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {alumni.data.results.map((person) => (
                <li key={person.id} className="card flex flex-col p-6">
                  <div className="mb-4 flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-strong/10 px-3 py-1 text-xs font-bold text-success">
                      <GraduationCap size={ICON.sm} aria-hidden />
                      Class of {person.graduation_year}
                    </span>
                    {person.is_sample && (
                      <span className="rounded-full bg-link/10 px-2.5 py-0.5 text-xs font-semibold text-link">
                        Sample
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-4">
                    <Avatar name={person.full_name} photoUrl={person.photo_url} />
                    <div className="min-w-0">
                      <h2 className="text-lg font-bold text-success">{person.full_name}</h2>
                      {person.department && (
                        <Link
                          to={`/departments/${person.department.slug}`}
                          className="text-sm font-medium text-link hover:underline"
                        >
                          {person.department.name}
                        </Link>
                      )}
                    </div>
                  </div>

                  <p className="mt-4 flex items-start gap-2 text-sm font-semibold text-fg">
                    <Briefcase size={ICON.sm} className="mt-0.5 shrink-0 text-link" aria-hidden />
                    <span>
                      {person.current_role}
                      {person.organization ? ` · ${person.organization}` : ''}
                    </span>
                  </p>

                  {person.former_office && (
                    <p className="mt-2 text-xs font-semibold uppercase tracking-wide text-heading">
                      {person.former_office}
                    </p>
                  )}

                  {person.advice && (
                    <blockquote className="mt-4 flex gap-2 rounded-xl bg-sunken p-3.5 text-sm text-fg-muted">
                      <Quote size={ICON.sm} className="mt-0.5 shrink-0 text-uat-rose" aria-hidden />
                      <span>{person.advice}</span>
                    </blockquote>
                  )}

                  {person.linkedin_url && (
                    <div className="mt-auto pt-4">
                      <a
                        href={person.linkedin_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-link hover:underline"
                      >
                        LinkedIn Profile <ExternalLink size={ICON.sm} aria-hidden />
                      </a>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section className="mx-auto max-w-[1400px] px-4 py-12 sm:px-8 sm:py-16">
        <div className="card flex flex-col items-start justify-between gap-6 p-6 sm:flex-row sm:items-center sm:p-8">
          <div>
            <SectionHeading
              title="Past BASSA Executives"
              subtitle="Browse the official session-by-session archive of past student leaders."
              align="left"
            />
          </div>
          <Link to="/leadership/students?view=past" className="btn-outline shrink-0">
            View Executive Archive <ArrowRight size={ICON.md} aria-hidden />
          </Link>
        </div>
      </section>
    </>
  )
}
