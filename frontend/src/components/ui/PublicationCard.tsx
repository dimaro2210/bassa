import { BadgeCheck, Pin } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { timeAgo } from '../../lib/format'
import { ICON } from '../../lib/icons'
import { usePublicationSocial } from '../../lib/publicationSocial'
import type { PublicPublication } from '../../lib/types'
import CommentsSheet from '../publications/CommentsSheet'
import PostActions from '../publications/PostActions'
import PostMenu from '../publications/PostMenu'
import RichText from '../publications/RichText'
import Avatar from './Avatar'

// Feed photos keep their own shape between tall (4:5) and wide (1.91:1).
const clampRatio = (ratio: number) => Math.min(1.91, Math.max(0.8, ratio))

/** The words of a post: above the buttons when there is no picture, below them as a caption. */
function TextLink({
  pub,
  page,
  Heading,
  caption = false,
}: {
  pub: PublicPublication
  page: string
  Heading: 'h2' | 'h3'
  caption?: boolean
}) {
  const long = pub.summary.length > 140 || pub.summary.split('\n').length > 3
  return (
    <div className={`group relative ${caption ? 'mt-1' : 'px-4 pb-1'}`}>
      <Link to={page} aria-label={`Open: ${pub.title}`} className="absolute inset-0 rounded-lg" />
      <Heading
        className={pub.auto_title ? 'sr-only' : 'text-lg font-bold leading-snug text-heading [overflow-wrap:anywhere]'}
      >
        {pub.title}
      </Heading>
      {pub.summary && (
        <p
          className={`mt-1 whitespace-pre-line leading-relaxed text-fg [overflow-wrap:anywhere] ${
            caption ? 'line-clamp-3 text-base' : 'line-clamp-[10] text-lg'
          }`}
        >
          <RichText text={pub.summary} mentions={pub.mentions} />
        </p>
      )}
      {long && <span className="mt-1 inline-block font-semibold text-fg-muted group-hover:text-link">Read more</span>}
    </div>
  )
}

/** One notice as a social post. The picture and the text open its page. */
export default function PublicationCard({
  pub,
  headingLevel = 'h2',
  canManage = false,
  onChanged,
}: {
  pub: PublicPublication
  headingLevel?: 'h2' | 'h3'
  canManage?: boolean
  /** Shows the post menu; called after this post is pinned, hidden or deleted. */
  onChanged?: () => void
}) {
  const Heading = headingLevel
  const page = `/publications/${pub.slug}`
  const { comment_count: commentCount } = usePublicationSocial(pub)
  const [ratio, setRatio] = useState(1)
  const [commentsOpen, setCommentsOpen] = useState(false)

  return (
    <article className="overflow-hidden rounded-[inherit] bg-card shadow-card">
      <header className="flex items-center gap-3 px-4 py-3">
        <Avatar name={pub.publisher_name} photoUrl={pub.author_avatar_url} size="sm" />
        <div className="min-w-0 flex-1 leading-tight">
          <p className="flex items-center gap-1 font-bold text-fg">
            {pub.author_handle ? (
              <Link to={`/publications?by=${pub.author_handle}`} className="truncate hover:underline">
                {pub.publisher_name}
              </Link>
            ) : (
              <span className="truncate">{pub.publisher_name}</span>
            )}
            {pub.is_official && <BadgeCheck size={ICON.sm} aria-label="Official" className="shrink-0 text-link" />}
          </p>
          <p className="truncate text-sm text-fg-muted">
            {pub.publisher_type === 'BRAND' ? 'Business · ' : pub.is_official ? `${pub.publisher_type_label} · ` : ''}
            <time dateTime={pub.published_at}>{timeAgo(pub.published_at)}</time>
          </p>
        </div>
        {pub.is_pinned && (
          <span className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-fg-muted">
            <Pin size={ICON.sm} aria-hidden />
            Pinned
          </span>
        )}
        {onChanged && <PostMenu pub={pub} canManage={canManage} onChanged={onChanged} />}
      </header>

      {pub.media_kind === 'VIDEO' && pub.video_url ? (
        <video
          src={pub.video_url}
          controls
          playsInline
          preload="metadata"
          aria-label={pub.title}
          className="max-h-[80dvh] w-full bg-black"
        />
      ) : pub.image_url ? (
        <Link to={page} tabIndex={-1} aria-hidden className="block bg-canvas" style={{ aspectRatio: ratio }}>
          <img
            src={pub.image_url}
            alt=""
            loading="lazy"
            onLoad={(e) => setRatio(clampRatio(e.currentTarget.naturalWidth / e.currentTarget.naturalHeight))}
            className="h-full w-full object-cover"
          />
        </Link>
      ) : (
        <TextLink pub={pub} page={page} Heading={Heading} />
      )}

      <div className="px-4 pb-4 pt-1.5">
        <PostActions pub={pub} onComment={() => setCommentsOpen(true)} />
        {(pub.image_url || pub.video_url) && <TextLink pub={pub} page={page} Heading={Heading} caption />}
        <button
          type="button"
          onClick={() => setCommentsOpen(true)}
          className="flex min-h-11 items-center text-fg-muted transition-colors hover:text-fg"
        >
          {commentCount === 0
            ? 'Add a comment…'
            : commentCount === 1
              ? 'View 1 comment'
              : `View all ${commentCount.toLocaleString('en-GB')} comments`}
        </button>
      </div>

      {commentsOpen && <CommentsSheet pub={pub} onClose={() => setCommentsOpen(false)} />}
    </article>
  )
}
