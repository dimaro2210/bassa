import { Link } from 'react-router-dom'
import { formatDate } from '../../lib/format'
import type { PostSummary } from '../../lib/types'

// UAT campus photos used when a post has no cover image. The same post
// always gets the same photo.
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

/** Blog post card: cover photo (or brand gradient), category, title, excerpt, byline. */
export default function PostCard({ post, headingLevel = 'h2' }: { post: PostSummary; headingLevel?: 'h2' | 'h3' }) {
  const Heading = headingLevel
  return (
    <Link to={`/blog/${post.slug}`} className="card card-interactive group flex h-full flex-col">
      <div className="bg-footer relative aspect-[16/9] overflow-hidden">
        <img
          src={post.cover_url ?? fallbackCover(post.slug)}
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
      <div className="flex flex-1 flex-col p-6">
        <p className="eyebrow mb-2">{post.category.name}</p>
        <Heading className="text-xl font-bold text-success">{post.title}</Heading>
        <p className="mt-2 flex-1 text-fg-muted">{post.excerpt}</p>
        <p className="mt-4 text-sm text-fg-muted">
          {post.author}
          {post.published_at && (
            <>
              {' · '}
              <time dateTime={post.published_at}>{formatDate(post.published_at)}</time>
            </>
          )}
        </p>
      </div>
    </Link>
  )
}
