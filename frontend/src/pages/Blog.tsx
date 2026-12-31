import { ChevronLeft, ChevronRight, MessageSquarePlus } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import PageHero from '../components/ui/PageHero'
import PostCard from '../components/ui/PostCard'
import { EmptyState, ErrorState, SkeletonCards } from '../components/ui/States'
import { useApi } from '../lib/api'
import { ICON } from '../lib/icons'
import { useRealtimeRefresh } from '../lib/realtime'
import type { PostPage } from '../lib/types'

/** S19: blog list with category chips and pagination. */
export default function Blog() {
  const [params, setParams] = useSearchParams()
  const category = params.get('category') ?? ''
  const page = Math.max(1, Number(params.get('page')) || 1)

  const apiParams = new URLSearchParams()
  if (category) apiParams.set('category', category)
  if (page > 1) apiParams.set('page', String(page))
  const { data, error, loading, retry, refreshSilent } = useApi<PostPage>(`/blog/?${apiParams.toString()}`)
  useRealtimeRefresh('blog', refreshSilent)

  function update(next: { category?: string; page?: number }) {
    const updated = new URLSearchParams(params)
    if (next.category !== undefined) {
      if (next.category) updated.set('category', next.category)
      else updated.delete('category')
      updated.delete('page')
    }
    if (next.page !== undefined) {
      if (next.page > 1) updated.set('page', String(next.page))
      else updated.delete('page')
      window.scrollTo({ top: 0 })
    }
    setParams(updated)
  }

  const chip = (active: boolean) =>
    `min-h-11 shrink-0 rounded-full px-5 text-sm font-semibold transition-colors duration-150 ${
      active ? 'bg-uat-blue text-white' : 'bg-card text-fg shadow-sm hover:bg-link/10'
    }`

  return (
    <>
      <PageHero
        title="Campus Blog"
        subtitle="Community posts from students alongside Faculty news, events, and stories."
        image="/images/newds.webp"
        crumbs={[{ label: 'Blog' }]}
      >
        <div className="mt-5">
          <Link to="/voice" className="btn-white px-5 py-2.5 text-sm">
            <MessageSquarePlus size={16} aria-hidden />
            Share a Post or Picture
          </Link>
        </div>
      </PageHero>

      <section className="bg-sunken px-4 py-10 sm:px-8 sm:py-14">
        <div className="mx-auto max-w-[1400px]">
          <div className="-mx-4 mb-8 no-scrollbar flex gap-2 overflow-x-auto md:flex-wrap px-4 pb-2" role="group" aria-label="Filter by category">
            <button type="button" className={chip(!category)} aria-pressed={!category} onClick={() => update({ category: '' })}>
              All Posts
            </button>
            {data?.categories.map((item) => (
              <button
                key={item.slug}
                type="button"
                className={chip(category === item.slug)}
                aria-pressed={category === item.slug}
                onClick={() => update({ category: item.slug })}
              >
                {item.name}
              </button>
            ))}
          </div>

          {loading && <SkeletonCards count={6} />}
          {error && <ErrorState onRetry={retry} />}
          {data && data.results.length === 0 && <EmptyState title="No posts here yet." />}
          {data && data.results.length > 0 && (
            <>
              <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {data.results.map((post) => (
                  <li key={post.slug}>
                    <PostCard post={post} />
                  </li>
                ))}
              </ul>

              {data.pages > 1 && (
                <nav aria-label="Pages" className="mt-10 flex items-center justify-center gap-3">
                  <button
                    type="button"
                    disabled={data.page <= 1}
                    onClick={() => update({ page: data.page - 1 })}
                    className="btn-outline disabled:pointer-events-none disabled:opacity-40"
                  >
                    <ChevronLeft size={ICON.md} aria-hidden /> Previous
                  </button>
                  <p className="text-sm text-fg-muted" aria-current="page">
                    Page {data.page} of {data.pages}
                  </p>
                  <button
                    type="button"
                    disabled={data.page >= data.pages}
                    onClick={() => update({ page: data.page + 1 })}
                    className="btn-outline disabled:pointer-events-none disabled:opacity-40"
                  >
                    Next <ChevronRight size={ICON.md} aria-hidden />
                  </button>
                </nav>
              )}
            </>
          )}
        </div>
      </section>
    </>
  )
}
