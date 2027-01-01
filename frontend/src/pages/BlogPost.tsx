import { ArrowLeft } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import PageHero from '../components/ui/PageHero'
import PostCard from '../components/ui/PostCard'
import SectionHeading from '../components/ui/SectionHeading'
import ShareButton from '../components/ui/ShareButton'
import { ErrorState, SkeletonText } from '../components/ui/States'
import { ApiError, useApi } from '../lib/api'
import { formatDate } from '../lib/format'
import { ICON } from '../lib/icons'
import { useRealtimeRefresh } from '../lib/realtime'
import type { PostDetail } from '../lib/types'
import NotFound from './NotFound'

/** S20: one blog post and related posts from the same category. */
export default function BlogPost() {
  const { slug = '' } = useParams()
  const { data, error, loading, retry, refreshSilent } = useApi<PostDetail>(`/blog/${encodeURIComponent(slug)}/`)
  useRealtimeRefresh('blog', refreshSilent)

  if (error instanceof ApiError && error.status === 404) return <NotFound />

  return (
    <>
      <PageHero
        title={data?.title ?? 'Blog'}
        subtitle={data?.excerpt}
        image="/images/newds.webp"
        crumbs={[{ to: '/blog', label: 'Blog' }, { label: data?.title ?? '...' }]}
      />

      <div className="mx-auto max-w-3xl px-4 py-10 sm:py-14">
        <div className="mb-8 flex flex-wrap gap-3">
          <Link to="/blog" className="max-md:hidden btn-outline">
            <ArrowLeft size={ICON.md} aria-hidden /> All Posts
          </Link>
          {data && <ShareButton title={`${data.title} | Bassa`} />}
        </div>

        {loading && <SkeletonText lines={8} />}
        {error && <ErrorState onRetry={retry} />}

        {data && (
          <article className="card p-6 sm:p-10">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
              <div className="flex items-center gap-3">
                {data.author_avatar_url ? (
                  <img
                    src={data.author_avatar_url}
                    alt=""
                    className="h-11 w-11 shrink-0 rounded-full object-cover ring-1 ring-line"
                  />
                ) : (
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-strong/15 text-sm font-extrabold text-success">
                    {data.author.slice(0, 2).toUpperCase()}
                  </span>
                )}
                <div>
                  <p className="flex items-center gap-2 font-bold text-fg">
                    {data.author_handle ? (
                      <Link to={`/people/${data.author_handle}`} className="hover:underline">
                        {data.author}
                      </Link>
                    ) : (
                      <span>{data.author}</span>
                    )}
                    {data.is_mine && (
                      <span className="rounded-full bg-uat-blue/15 px-2.5 py-0.5 text-xs font-bold text-link">
                        Your Post
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-fg-muted">
                    {data.author_handle && `@${data.author_handle} · `}
                    {data.author_subtitle || 'BASSA'}
                    {data.published_at && (
                      <>
                        {' · '}
                        <time dateTime={data.published_at}>{formatDate(data.published_at)}</time>
                      </>
                    )}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Link
                  to={`/blog?category=${data.category.slug}`}
                  className="eyebrow rounded-full bg-canvas px-3 py-1.5 ring-1 ring-line hover:underline"
                >
                  {data.category.name}
                </Link>
                {data.is_sample && (
                  <span className="rounded-full bg-link/10 px-3 py-1 text-xs font-bold text-link">Sample post</span>
                )}
              </div>
            </div>

            {data.cover_url && (
              <img src={data.cover_url} alt={data.cover_alt} className="mt-6 max-h-[520px] w-full rounded-xl object-cover" />
            )}

            <div className="mt-6 space-y-5 text-lg leading-relaxed">
              {data.paragraphs.map((paragraph, index) => (
                <p key={index} className="max-w-prose whitespace-pre-line">
                  {paragraph}
                </p>
              ))}
            </div>
          </article>
        )}
      </div>

      {data && data.related.length > 0 && (
        <section aria-labelledby="related" className="bg-sunken px-4 py-12 sm:px-8 sm:py-16">
          <div className="mx-auto max-w-[1100px]">
            <SectionHeading id="related" title="Related Posts" align="left" />
            <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {data.related.map((post) => (
                <li key={post.slug}>
                  <PostCard post={post} headingLevel="h3" />
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}
    </>
  )
}
