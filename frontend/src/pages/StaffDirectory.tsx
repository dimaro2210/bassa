import { Search } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import Avatar from '../components/ui/Avatar'
import PageHero from '../components/ui/PageHero'
import { EmptyState, ErrorState, SkeletonCards } from '../components/ui/States'
import { useApi } from '../lib/api'
import type { DepartmentSummary, StaffSummary } from '../lib/types'
import { ICON } from '../lib/icons'

export default function StaffDirectory() {
  const [params, setParams] = useSearchParams()
  const department = params.get('department') ?? ''
  const urlQuery = params.get('q') ?? ''
  const [query, setQuery] = useState(urlQuery)

  // Wait until typing pauses before updating the URL and searching.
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
  const staff = useApi<StaffSummary[]>(`/staff/?${apiParams.toString()}`)
  const departments = useApi<DepartmentSummary[]>('/departments/')

  function chooseDepartment(slug: string) {
    const next = new URLSearchParams(params)
    if (slug) next.set('department', slug)
    else next.delete('department')
    setParams(next, { replace: true })
  }

  const chip = (active: boolean) =>
    `min-h-11 shrink-0 rounded-full px-5 text-sm font-semibold transition-colors ${
      active ? 'bg-uat-blue text-white' : 'bg-card text-fg shadow-sm hover:bg-link/10'
    }`

  return (
    <>
      <PageHero
        title="Staff Directory"
        subtitle="Find a lecturer or officer by name, office or department."
        image="/images/academic-staff.webp"
        crumbs={[{ label: 'Staff Directory' }]}
      />

      <section className="bg-sunken px-4 py-10 sm:px-8 sm:py-14">
        <div className="mx-auto max-w-[1400px]">
          <div className="mb-5 flex items-center gap-2 rounded-full bg-card p-2 shadow-card sm:max-w-xl">
            <Search size={ICON.md} className="ml-3 shrink-0 text-link" aria-hidden />
            <label htmlFor="staff-search" className="sr-only">
              Search staff
            </label>
            <input
              id="staff-search"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search by name or office"
              className="min-h-11 min-w-0 flex-1 bg-transparent outline-none placeholder:text-fg-muted"
            />
          </div>

          <div className="-mx-4 mb-8 no-scrollbar flex gap-2 overflow-x-auto md:flex-wrap px-4 pb-2" role="group" aria-label="Filter by department">
            <button type="button" className={chip(!department)} aria-pressed={!department} onClick={() => chooseDepartment('')}>
              All Departments
            </button>
            {departments.data?.map((item) => (
              <button
                key={item.slug}
                type="button"
                className={chip(department === item.slug)}
                aria-pressed={department === item.slug}
                onClick={() => chooseDepartment(item.slug)}
              >
                {item.name}
              </button>
            ))}
          </div>

          {staff.loading && <SkeletonCards count={6} />}
          {staff.error && <ErrorState onRetry={staff.retry} />}
          {staff.data && staff.data.length === 0 && (
            <EmptyState title="No staff match your search.">Try another name or clear the filter.</EmptyState>
          )}
          {staff.data && staff.data.length > 0 && (
            <>
              <p className="mb-4 text-sm text-fg-muted" aria-live="polite">
                {staff.data.length} {staff.data.length === 1 ? 'person' : 'people'}
              </p>
              <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {staff.data.map((member) => (
                  <li key={member.id}>
                    <Link
                      to={`/leadership/staff/${member.id}`}
                      className="card card-interactive flex h-full items-center gap-4 p-5"
                    >
                      <Avatar name={member.display_name} photoUrl={member.photo_url} />
                      <div className="min-w-0">
                        <p className="font-bold text-success">{member.display_name}</p>
                        <p className="text-sm">{member.position}</p>
                        {member.department && (
                          <p className="text-sm text-fg-muted">{member.department.name}</p>
                        )}
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </section>
    </>
  )
}
