import { ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { formatDate } from '../../lib/format'
import type { PostSummary } from '../../lib/types'

const FALLBACK_COVERS = [
  '/images/student-hub.webp',
  '/images/science-lab.webp',
  '/images/apps-creatives.webp',
  '/images/student-voice.webp',
  '/images/newds.webp',
  '/images/library.webp',
]

function fallbackCover(slug: string): string {
  const sum = [...slug].reduce((total, char) => total + char.charCodeAt(0), 0)
  return FALLBACK_COVERS[sum % FALLBACK_COVERS.length]
}

function initialsFor(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'B'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
}

/** Social-style blog card: author header, optional photo (always shown if uploaded; editorial gets fallback), title, excerpt. */
export default function PostCard({ post, headingLevel = 'h2' }: { post: PostSummary; headingLevel?: 'h2' | 'h3' }) {
  const Heading = headingLevel
  const showImage = Boolean(post.cover_url || !post.is_student_post)
  const imageSrc = post.cover_url ?? fallbackCover(post.slug)

  return (
    // The whole card opens the post; the author's name opens their profile.
    <article className="card card-interactive group relative flex h-full flex-col overflow-hidden p-0">
      {/* Social author bar */}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-5 pb-3 pt-4">
        <div className="flex min-w-0 flex-[1_1_10rem] items-center gap-2.5">
          {post.author_avatar_url ? (
            <img
              src={post.author_avatar_url}
              alt=""
              className="h-9 w-9 shrink-0 rounded-full object-cover ring-1 ring-line"
            />
          ) : (
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-strong/15 text-xs font-extrabold text-success">
              {initialsFor(post.author)}
            </span>
          )}
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-sm font-bold text-fg">
              {post.author_handle ? (
                <Link to={`/people/${post.author_handle}`} className="relative z-10 min-w-0 hover:underline">
                  {post.author}
                </Link>
              ) : (
                <span className="min-w-0">{post.author}</span>
              )}
              {post.is_mine && (
                <span className="shrink-0 rounded-full bg-uat-blue/15 px-2 py-0.5 text-xs font-bold text-link">
                  You
                </span>
              )}
            </p>
            <p className="text-xs text-fg-muted">
              {post.author_subtitle || 'BASSA'}
              {post.published_at && ` · ${formatDate(post.published_at)}`}
            </p>
          </div>
        </div>
        <span className="shrink-0 rounded-full bg-canvas px-2.5 py-1 text-xs font-bold text-heading ring-1 ring-line">
          {post.category.name}
        </span>
      </div>

      {/* Picture / Cover */}
      {showImage && (
        <div className="bg-footer relative aspect-[16/10] overflow-hidden">
          <img
            src={imageSrc}
            alt={post.cover_url ? post.cover_alt : ''}
            loading="lazy"
            className="decorative-img h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
          {post.is_sample && (
            <span className="absolute left-3 top-3 rounded-full bg-white px-3 py-0.5 text-xs font-bold text-uat-blue">
              Sample
            </span>
          )}
        </div>
      )}

      {/* Body / Caption */}
      <div className="flex flex-1 flex-col px-5 pb-5 pt-4">
        <Heading className="text-lg font-bold leading-snug text-success group-hover:underline">
          <Link to={`/blog/${post.slug}`} className="after:absolute after:inset-0 after:content-['']">
            {post.title}
          </Link>
        </Heading>
        <p className="mt-2 line-clamp-3 flex-1 text-sm leading-relaxed text-fg-muted">
          {post.excerpt}
        </p>
        <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-link">
          Read full post <ArrowUpRight size={14} aria-hidden />
        </span>
      </div>
    </article>
  )
}
