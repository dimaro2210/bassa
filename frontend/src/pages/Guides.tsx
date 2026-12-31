import { ArrowRight, CalendarCheck, ListOrdered, Search, TriangleAlert } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import PortalFaq from '../components/guides/PortalFaq'
import PageHero from '../components/ui/PageHero'
import { EmptyState, ErrorState, SkeletonCards } from '../components/ui/States'
import { useApi } from '../lib/api'
import { formatDate } from '../lib/format'
import { ICON } from '../lib/icons'
import type { GuideList } from '../lib/types'

/** S12: tutorial centre, with search and category filter. */
export default function Guides() {
  const [params, setParams] = useSearchParams()
  const category = params.get('category') ?? ''
  const urlQuery = params.get('q') ?? ''
  const [query, setQuery] = useState(urlQuery)

  // Update the URL (and so the results) when typing pauses.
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
  if (category) apiParams.set('category', category)
  const { data, error, loading, retry } = useApi<GuideList>(`/guides/?${apiParams.toString()}`)

  function chooseCategory(value: string) {
    const next = new URLSearchParams(params)
    if (value) next.set('category', value)
    else next.delete('category')
    setParams(next, { replace: true })
  }

  const chip = (active: boolean) =>
    `min-h-11 shrink-0 rounded-full px-5 text-sm font-semibold transition-colors duration-150 ${
      active ? 'bg-uat-blue text-white' : 'bg-card text-fg shadow-sm hover:bg-link/10'
    }`

  return (
    <>
      <PageHero
        title="Portal Guides"
        subtitle="Step-by-step help for registration, fees and results, checked by BASSA."
        image="/images/library.webp"
        crumbs={[{ label: 'Portal Guides' }]}
      />

      <section className="bg-sunken px-4 py-10 sm:px-8 sm:py-14">
        <div className="mx-auto max-w-[1400px]">
          <div className="mb-5 flex items-center gap-2 rounded-full bg-card p-2 shadow-card sm:max-w-xl">
            <Search size={ICON.md} className="ml-3 shrink-0 text-link" aria-hidden />
            <label htmlFor="guide-search" className="sr-only">
              Search guides
            </label>
            <input
              id="guide-search"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search guides, for example fees"
              className="min-h-11 min-w-0 flex-1 bg-transparent outline-none placeholder:text-fg-muted"
            />
          </div>

          <div className="-mx-4 mb-8 no-scrollbar flex gap-2 overflow-x-auto md:flex-wrap px-4 pb-2" role="group" aria-label="Filter by topic">
            <button type="button" className={chip(!category)} aria-pressed={!category} onClick={() => chooseCategory('')}>
              All Topics
            </button>
            {data?.categories.map((item) => (
              <button
                key={item.value}
                type="button"
                className={chip(category === item.value)}
                aria-pressed={category === item.value}
                onClick={() => chooseCategory(item.value)}
              >
                {item.label}
              </button>
            ))}
          </div>

          {loading && <SkeletonCards count={4} />}
          {error && <ErrorState onRetry={retry} />}
          {data && data.guides.length === 0 && (
            <EmptyState title={urlQuery || category ? 'No guides match your search.' : 'No guides yet.'}>
              {urlQuery || category ? 'Try another word or choose All Topics.' : 'The portal questions below may help.'}
            </EmptyState>
          )}
          {data && data.guides.length > 0 && (
            <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {data.guides.map((guide) => (
                <li key={guide.slug}>
                  <Link to={`/tutorials/${guide.slug}`} className="card card-interactive group flex h-full flex-col p-6">
                    <p className="eyebrow mb-2">{guide.category_label}</p>
                    <h2 className="text-xl font-bold text-success">{guide.title}</h2>
                    <p className="mt-2 flex-1 text-fg-muted">{guide.summary}</p>
                    <div className="mt-5 space-y-1.5 text-sm text-fg-muted">
                      {guide.step_count !== null && (
                        <p className="flex items-center gap-2">
                          <ListOrdered size={ICON.sm} aria-hidden /> {guide.step_count} steps
                        </p>
                      )}
                      {guide.is_stale ? (
                        <p className="flex items-center gap-2 font-semibold text-signal">
                          <TriangleAlert size={ICON.sm} aria-hidden /> Needs re-check
                        </p>
                      ) : (
                        <p className="flex items-center gap-2">
                          <CalendarCheck size={ICON.sm} aria-hidden /> Last checked {formatDate(guide.last_verified_at)}
                        </p>
                      )}
                    </div>
                    <span className="link-underline mt-4 self-start">
                      Read Guide <ArrowRight size={ICON.sm} aria-hidden />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <PortalFaq />
    </>
  )
}
