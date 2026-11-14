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
import type { PostDetail } from '../lib/types'
import NotFound from './NotFound'

/** S20: one blog post and related posts from the same category. */
export default function BlogPost() {
  const { slug = '' } = useParams()
  const { data, error, loading, retry } = useApi<PostDetail>(`/blog/${encodeURIComponent(slug)}/`)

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
          <Link to="/blog" className="btn-outline">
            <ArrowLeft size={ICON.md} aria-hidden /> All Posts
          </Link>
          {data && <ShareButton title={`${data.title} | Bassa`} />}
        </div>

        {loading && <SkeletonText lines={8} />}
        {error && <ErrorState onRetry={retry} />}

        {data && (
          <article className="card p-6 sm:p-10">
            <p className="flex flex-wrap items-center gap-2 text-sm text-fg-muted">
              <Link to={`/blog?category=${data.category.slug}`} className="eyebrow inline-flex min-h-11 items-center hover:underline">
                {data.category.name}
              </Link>
              <span aria-hidden>·</span>
              <span>{data.author}</span>
              {data.published_at && (
                <>
                  <span aria-hidden>·</span>
                  <time dateTime={data.published_at}>{formatDate(data.published_at)}</time>
                </>
              )}
              {data.is_sample && (
                <span className="rounded-full bg-link/10 px-3 py-0.5 text-xs font-bold text-link">Sample post</span>
              )}
            </p>

            {data.cover_url && (
              <img src={data.cover_url} alt={data.cover_alt} className="mt-6 w-full rounded-xl" />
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
