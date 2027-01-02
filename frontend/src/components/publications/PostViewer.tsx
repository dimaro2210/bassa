import { BadgeCheck, ChevronLeft, ChevronRight, X } from 'lucide-react'
import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { useApi } from '../../lib/api'
import { timeAgo } from '../../lib/format'
import { ICON } from '../../lib/icons'
import { useSeen } from '../../lib/seenPosts'
import type { PublicationListResponse, PublicPublication } from '../../lib/types'
import { useDialog } from '../../lib/useDialog'
import Avatar from '../ui/Avatar'
import CommentsSheet from './CommentsSheet'
import FollowButton from './FollowButton'
import PostActions from './PostActions'
import RichText from './RichText'

const arrow =
  'absolute top-1/2 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80 pointer-fine:flex'

/** One post's photos side by side. Swipe, or use the arrows. */
function Photos({ pub, start }: { pub: PublicPublication; start: number }) {
  const rowRef = useRef<HTMLDivElement>(null)
  const [index, setIndex] = useState(start)
  const count = pub.images.length

  useLayoutEffect(() => {
    const row = rowRef.current
    row?.scrollTo({ left: start * row.clientWidth, behavior: 'instant' })
  }, [start])

  function step(by: number) {
    const row = rowRef.current
    row?.scrollTo({ left: (index + by) * row.clientWidth, behavior: 'smooth' })
  }

  return (
    <div className="relative min-h-0 flex-1">
      <div
        ref={rowRef}
        data-photos
        onScroll={(e) => setIndex(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
        className="no-scrollbar flex h-full snap-x snap-mandatory overflow-x-auto overscroll-x-contain"
      >
        {pub.images.map((src, i) => (
          <div key={src} className="h-full w-full shrink-0 snap-center snap-always">
            <img
              src={src}
              alt={count > 1 ? `Photo ${i + 1} of ${count}: ${pub.title}` : pub.title}
              loading={i === start ? 'eager' : 'lazy'}
              className="h-full w-full object-contain"
            />
          </div>
        ))}
      </div>
      {count > 1 && (
        <>
          <p aria-live="polite" className="absolute right-3 top-3 rounded-full bg-black/60 px-3 py-1 text-sm font-semibold tabular-nums text-white">
            {index + 1}/{count}
          </p>
          {index > 0 && (
            <button type="button" onClick={() => step(-1)} aria-label="Previous photo" className={`${arrow} left-3`}>
              <ChevronLeft size={ICON.lg} aria-hidden />
            </button>
          )}
          {index < count - 1 && (
            <button type="button" onClick={() => step(1)} aria-label="Next photo" className={`${arrow} right-3`}>
              <ChevronRight size={ICON.lg} aria-hidden />
            </button>
          )}
        </>
      )}
    </div>
  )
}

function Slide({ pub, start, onComment }: { pub: PublicPublication; start: number; onComment: () => void }) {
  const seenRef = useSeen<HTMLElement>(pub)
  return (
    <section ref={seenRef} aria-label={pub.title} className="flex h-full w-full shrink-0 snap-start snap-always flex-col">
      {pub.video_url ? (
        <video src={pub.video_url} poster={pub.image_url ?? undefined} controls playsInline preload="metadata" aria-label={pub.title} className="min-h-0 w-full flex-1" />
      ) : (
        <Photos pub={pub} start={start} />
      )}
      <div className="mx-auto w-full max-w-[640px] px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-1">
        <PostActions pub={pub} onComment={onComment} />
        {(pub.summary || !pub.auto_title) && (
          <p className="line-clamp-2 leading-snug [overflow-wrap:anywhere]">
            {pub.summary ? <RichText text={pub.summary} mentions={pub.mentions} /> : pub.title}
          </p>
        )}
        <p className="text-sm text-fg-muted">
          <time dateTime={pub.published_at}>{timeAgo(pub.published_at)}</time>
          {' · '}
          <Link to={`/publications/${pub.slug}`} className="inline-flex min-h-8 items-center font-semibold text-fg-muted hover:text-fg">
            Open post
          </Link>
        </p>
      </div>
    </section>
  )
}

/** A post over the whole screen. Sideways: its photos. Down: the same person's other photos and videos. */
export default function PostViewer({
  pub,
  photo = 0,
  onClose,
}: {
  pub: PublicPublication
  photo?: number
  onClose: () => void
}) {
  const panelRef = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const [commentsOn, setCommentsOn] = useState<PublicPublication | null>(null)
  useDialog(panelRef, onClose, commentsOn === null)

  const by = pub.author_handle ?? (pub.is_official ? 'bassa' : null)
  const { data } = useApi<PublicationListResponse>(by ? `/publications/?by=${encodeURIComponent(by)}&limit=100` : null)
  const posts = useMemo(() => {
    const same = (data?.results ?? []).filter(
      (p) => (p.images.length > 0 || p.video_url) && p.publisher_name === pub.publisher_name,
    )
    // The opened post first, then older ones, then the newer ones above it.
    const at = same.findIndex((p) => p.id === pub.id)
    return [pub, ...same.slice(at + 1), ...same.slice(0, Math.max(0, at))]
  }, [data, pub])

  function onKeyDown(event: KeyboardEvent) {
    const list = listRef.current
    if (!list || commentsOn) return
    const slide = list.children[Math.round(list.scrollTop / list.clientHeight)]
    const sideways = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
    const down = { ArrowUp: -1, ArrowDown: 1 }[event.key]
    if (sideways) {
      const row = slide?.querySelector<HTMLElement>('[data-photos]')
      row?.scrollBy({ left: sideways * row.clientWidth, behavior: 'smooth' })
    } else if (down) {
      list.scrollBy({ top: down * list.clientHeight, behavior: 'smooth' })
    } else return
    event.preventDefault()
  }

  const who = (
    <>
      <Avatar name={pub.publisher_name} photoUrl={pub.author_avatar_url} size="sm" />
      <span className="truncate">{pub.publisher_name}</span>
      {pub.is_official && <BadgeCheck size={ICON.sm} aria-label="Official" className="shrink-0 text-link" />}
    </>
  )

  return createPortal(
    <div
      ref={panelRef}
      role="dialog"
      aria-modal="true"
      aria-label={`Photos by ${pub.publisher_name}`}
      tabIndex={-1}
      onKeyDown={onKeyDown}
      className="always-dark fixed inset-0 z-[2050] flex animate-fade-in flex-col bg-black text-fg outline-none"
    >
      <div className="flex items-center gap-1 px-3 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))]">
        {pub.author_handle ? (
          <Link to={`/people/${pub.author_handle}`} className="flex min-w-0 items-center gap-3 font-bold">
            {who}
          </Link>
        ) : (
          <p className="flex min-w-0 items-center gap-3 font-bold">{who}</p>
        )}
        {pub.author_handle && !pub.is_mine && (
          <FollowButton handle={pub.author_handle} name={pub.publisher_name} following={pub.author_followed} source={pub} text />
        )}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="ml-auto flex h-11 w-11 shrink-0 items-center justify-center rounded-full hover:bg-fg/10"
        >
          <X size={ICON.lg} aria-hidden />
        </button>
      </div>
      <div ref={listRef} className="no-scrollbar min-h-0 flex-1 snap-y snap-mandatory overflow-y-auto overscroll-contain">
        {posts.map((post) => (
          <Slide key={post.id} pub={post} start={post.id === pub.id ? photo : 0} onComment={() => setCommentsOn(post)} />
        ))}
      </div>
      {commentsOn && <CommentsSheet pub={commentsOn} onClose={() => setCommentsOn(null)} />}
    </div>,
    document.body,
  )
}
