import { BadgeCheck, Pin } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { formatDate, timeAgo } from '../../lib/format'
import { ICON } from '../../lib/icons'
import { usePostViewer } from '../../lib/postViewer'
import { useSeen } from '../../lib/seenPosts'
import { usePublicationSocial } from '../../lib/publicationSocial'
import type { PublicPublication } from '../../lib/types'
import CommentsSheet from '../publications/CommentsSheet'
import FollowButton from '../publications/FollowButton'
import PhotoGrid from '../publications/PhotoGrid'
import PostActions from '../publications/PostActions'
import PostMenu from '../publications/PostMenu'
import PostViewer from '../publications/PostViewer'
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

/** One notice as a social post. The picture opens full screen; the text opens its page. */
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
  const viewer = usePostViewer(pub.id)
  const seenRef = useSeen<HTMLElement>(pub)
  const avatar = <Avatar name={pub.publisher_name} photoUrl={pub.author_avatar_url} size="sm" />

  return (
    <article ref={seenRef} className="rounded-[inherit] bg-card shadow-card">
      <header className="flex items-center gap-3 px-4 py-3">
        {pub.author_handle ? (
          <Link to={`/people/${pub.author_handle}`} tabIndex={-1} aria-hidden className="shrink-0">
            {avatar}
          </Link>
        ) : (
          avatar
        )}
        <div className="min-w-0 flex-1 leading-tight">
          <p className="flex items-center gap-1 font-bold text-fg">
            {pub.author_handle ? (
              <Link to={`/people/${pub.author_handle}`} className="truncate hover:underline">
                {pub.publisher_name}
              </Link>
            ) : (
              <span className="truncate">{pub.publisher_name}</span>
            )}
            {pub.is_official && <BadgeCheck size={ICON.sm} aria-label="Official" className="shrink-0 text-link" />}
          </p>
          <p className="truncate text-sm text-fg-muted">
            {[
              pub.author_handle && `@${pub.author_handle}`,
              pub.publisher_type === 'BRAND' ? 'Business' : pub.is_official && pub.publisher_type !== 'ASSOCIATION' ? pub.publisher_type_label : '',
            ]
              .filter(Boolean)
              .map((part) => `${part} · `)}
            <time dateTime={pub.published_at}>{timeAgo(pub.published_at)}</time>
            {pub.edited_at && ' · Edited'}
            {pub.location && ` · ${pub.location}`}
            {pub.is_mine && pub.video_until && ` · Until ${formatDate(pub.video_until)}`}
            {pub.is_pinned && (
              <span className="ml-2 inline-flex items-center gap-1 font-semibold">
                <Pin size={14} aria-hidden />
                Pinned
              </span>
            )}
          </p>
        </div>
        {pub.author_handle && !pub.is_mine && (
          <FollowButton
            handle={pub.author_handle}
            name={pub.publisher_name}
            following={pub.author_followed}
            source={pub}
            text
            className="-mr-2"
          />
        )}
        {onChanged && <PostMenu pub={pub} canManage={canManage} onChanged={onChanged} />}
      </header>

      {pub.media_kind === 'VIDEO' && pub.video_url ? (
        <video
          src={pub.video_url}
          poster={pub.image_url ?? undefined}
          controls
          playsInline
          preload="metadata"
          aria-label={pub.title}
          className="max-h-[80dvh] w-full bg-black"
        />
      ) : pub.images.length > 1 ? (
        <PhotoGrid images={pub.images} grid={pub.grid} onOpen={viewer.show} />
      ) : pub.image_url ? (
        <button
          type="button"
          onClick={() => viewer.show()}
          aria-label={`Open full screen: ${pub.title}`}
          className="block w-full bg-canvas"
          style={{ aspectRatio: ratio }}
        >
          <img
            src={pub.image_url}
            alt=""
            loading="lazy"
            onLoad={(e) => setRatio(clampRatio(e.currentTarget.naturalWidth / e.currentTarget.naturalHeight))}
            className="h-full w-full object-cover"
          />
        </button>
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

      {viewer.open && <PostViewer pub={pub} photo={viewer.photo} onClose={viewer.close} />}
      {commentsOpen && <CommentsSheet pub={pub} onClose={() => setCommentsOpen(false)} />}
    </article>
  )
}
