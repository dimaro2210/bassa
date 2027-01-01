import { Search as SearchIcon } from 'lucide-react'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import Avatar from '../components/ui/Avatar'
import PageHero from '../components/ui/PageHero'
import { EmptyState, ErrorState, SkeletonText } from '../components/ui/States'
import { useApi } from '../lib/api'
import { formatDate } from '../lib/format'
import type { SearchResponse, TagSuggestion } from '../lib/types'
import { ICON } from '../lib/icons'

export default function Search() {
  const [params, setParams] = useSearchParams()
  const q = params.get('q')?.trim() ?? ''
  const [input, setInput] = useState(q)
  const { data, error, loading, retry } = useApi<SearchResponse>(
    q ? `/search/?q=${encodeURIComponent(q)}` : null,
  )

  const people = useApi<{ results: TagSuggestion[] }>(
    q.length >= 2 ? `/publications/people/?q=${encodeURIComponent(q.replace(/^@/, ''))}` : null,
  )
  const found = people.data?.results ?? []

  function submit(event: FormEvent) {
    event.preventDefault()
    setParams(input.trim() ? { q: input.trim() } : {})
  }

  const total = data
    ? data.guides.length + data.leaders.length + data.posts.length + data.departments.length + data.staff.length + data.announcements.length + found.length
    : 0

  return (
    <>
      <PageHero title="Search" subtitle="Find people, guides, leaders, posts, departments, staff and announcements." crumbs={[{ label: 'Search' }]} />
      <div className="mx-auto max-w-3xl px-4 py-10 sm:py-14">
        <form
          role="search"
          onSubmit={submit}
          className="mb-10 flex items-center gap-2 rounded-full bg-card p-2 shadow-float"
        >
          <SearchIcon size={ICON.lg} className="ml-3 shrink-0 text-link" aria-hidden />
          <label htmlFor="search-page" className="sr-only">
            Search Bassa
          </label>
          <input
            id="search-page"
            type="search"
            autoFocus
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="What are you looking for?"
            className="min-h-11 min-w-0 flex-1 bg-transparent outline-none placeholder:text-fg-muted"
          />
          <button type="submit" className="btn-maroon px-5">
            Search
          </button>
        </form>

        {!q && <p className="text-center text-fg-muted">Type a word above, for example a department or a lecturer's name.</p>}
        {loading && <SkeletonText lines={5} />}
        {error && <ErrorState onRetry={retry} />}

        {data && total === 0 && (
          <EmptyState title={`No results for "${data.query}".`}>
            New here? Try the{' '}
            <Link to="/start" className="font-semibold text-link underline">
              Student Hub
            </Link>{' '}
            resources.
          </EmptyState>
        )}

        {data && total > 0 && (
          <div className="space-y-10">
            {found.length > 0 && (
              <section aria-labelledby="results-people">
                <h2 id="results-people" className="mb-4 text-2xl font-bold text-heading">
                  People
                </h2>
                <ul className="space-y-3">
                  {found.map((person) => (
                    <li key={person.value}>
                      <Link to={`/people/${person.value}`} className="card flex items-center gap-4 p-4 hover:ring-2 hover:ring-link/30">
                        <Avatar name={person.label} photoUrl={person.avatar_url} />
                        <span className="min-w-0">
                          <span className="block truncate font-bold text-fg">{person.label}</span>
                          <span className="block truncate text-sm text-fg-muted">@{person.value}</span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {data.guides.length > 0 && (
              <section aria-labelledby="results-guides">
                <h2 id="results-guides" className="mb-4 text-2xl font-bold text-heading">
                  Guides
                </h2>
                <ul className="space-y-3">
                  {data.guides.map((guide) => (
                    <li key={guide.slug}>
                      <Link to={`/tutorials/${guide.slug}`} className="card block p-5 hover:ring-2 hover:ring-link/30">
                        <p className="font-bold text-success">{guide.title}</p>
                        <p className="text-sm text-fg-muted">{guide.summary}</p>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {data.leaders.length > 0 && (
              <section aria-labelledby="results-leaders">
                <h2 id="results-leaders" className="mb-4 text-2xl font-bold text-heading">
                  Student Leaders
                </h2>
                <ul className="space-y-3">
                  {data.leaders.map((leader) => (
                    <li key={leader.id}>
                      <Link
                        to={`/leadership/students/people/${leader.id}`}
                        className="card flex items-center gap-4 p-4 hover:ring-2 hover:ring-link/30"
                      >
                        <Avatar name={leader.full_name} photoUrl={leader.photo_url} />
                        <div>
                          <p className="font-bold">{leader.full_name}</p>
                          {leader.department && <p className="text-sm text-fg-muted">{leader.department}</p>}
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {data.posts.length > 0 && (
              <section aria-labelledby="results-posts">
                <h2 id="results-posts" className="mb-4 text-2xl font-bold text-heading">
                  Blog
                </h2>
                <ul className="space-y-3">
                  {data.posts.map((post) => (
                    <li key={post.slug}>
                      <Link to={`/blog/${post.slug}`} className="card block p-5 hover:ring-2 hover:ring-link/30">
                        <p className="font-bold text-success">{post.title}</p>
                        <p className="text-sm text-fg-muted">{post.excerpt}</p>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {data.departments.length > 0 && (
              <section aria-labelledby="results-departments">
                <h2 id="results-departments" className="mb-4 text-2xl font-bold text-heading">
                  Departments
                </h2>
                <ul className="space-y-3">
                  {data.departments.map((item) => (
                    <li key={item.slug}>
                      <Link to={`/departments/${item.slug}`} className="card block p-5 hover:ring-2 hover:ring-link/30">
                        <p className="font-bold text-success">{item.name}</p>
                        <p className="text-sm text-fg-muted">{item.short_description}</p>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {data.staff.length > 0 && (
              <section aria-labelledby="results-staff">
                <h2 id="results-staff" className="mb-4 text-2xl font-bold text-heading">
                  Staff
                </h2>
                <ul className="space-y-3">
                  {data.staff.map((member) => (
                    <li key={member.id}>
                      <Link to={`/leadership/staff/${member.id}`} className="card flex items-center gap-4 p-4 hover:ring-2 hover:ring-link/30">
                        <Avatar name={member.display_name} photoUrl={member.photo_url} />
                        <div>
                          <p className="font-bold">{member.display_name}</p>
                          <p className="text-sm text-fg-muted">
                            {member.position}
                            {member.department ? `, ${member.department.name}` : ''}
                          </p>
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {data.announcements.length > 0 && (
              <section aria-labelledby="results-announcements">
                <h2 id="results-announcements" className="mb-4 text-2xl font-bold text-heading">
                  Announcements
                </h2>
                <ul className="space-y-3">
                  {data.announcements.map((item) => (
                    <li key={item.id} className="card p-5">
                      <p className="text-sm text-link">{formatDate(item.published_at)}</p>
                      <p className="font-bold">{item.title}</p>
                      <p className="text-sm text-fg-muted">{item.body}</p>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        )}
      </div>
    </>
  )
}
