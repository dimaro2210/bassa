import { Eye, EyeOff, Ellipsis, Images, Play } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { PointerEvent, ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { formatCount } from '../../lib/format'
import { ICON } from '../../lib/icons'
import { photoSize } from '../../lib/photoSize'
import { usePostViewer } from '../../lib/postViewer'
import type { PublicPublication } from '../../lib/types'
import { useDialog } from '../../lib/useDialog'
import FloatingMenu, { menuLook } from '../ui/FloatingMenu'
import { usePostOptions } from './PostMenu'
import PostViewer from './PostViewer'

const HOLD = 2500

/** What a square shows: the first photo, the video, or the words. */
function Face({ pub, size }: { pub: PublicPublication; size: 400 | 800 }) {
  if (pub.video_url && !pub.image_url)
    return <video src={`${pub.video_url}#t=0.1`} preload="metadata" muted playsInline tabIndex={-1} className="h-full w-full bg-black object-cover" />
  if (pub.image_url)
    return <img src={photoSize(pub.image_url, size)} alt="" loading="lazy" draggable={false} className="h-full w-full object-cover" />
  return (
    <span className={`block h-full w-full bg-card text-left text-fg ${size === 800 ? 'p-6' : 'p-3'}`}>
      <span className={`leading-snug [overflow-wrap:anywhere] ${size === 800 ? 'line-clamp-[9] text-lg' : 'line-clamp-5 text-sm'}`}>
        {pub.summary || pub.title}
      </span>
    </span>
  )
}

function Views({ count }: { count: number }) {
  return (
    <span className="flex items-center gap-1.5 font-bold text-white tabular-nums drop-shadow-[0_1px_3px_rgb(0_0_0/0.8)]">
      <Eye size={ICON.md} aria-hidden />
      {formatCount(count)}
      <span className="sr-only">{count === 1 ? ' view' : ' views'}</span>
    </span>
  )
}

const shade = 'absolute inset-x-0 bottom-0 flex items-center justify-between bg-linear-to-t from-black/75 to-transparent pl-3 pr-1 pt-10'

/** One square of a profile. Pictures and videos open full screen; words open their own page. */
export default function PostTile({ pub, onChanged }: { pub: PublicPublication; onChanged?: () => void }) {
  const viewer = usePostViewer(pub.id)
  const look = 'relative block aspect-square w-full overflow-hidden bg-card'
  const Mark = pub.video_url ? Play : pub.images.length > 1 ? Images : null
  const inside = (
    <>
      <Face pub={pub} size={400} />
      {Mark && <Mark size={20} aria-hidden className="absolute right-2 top-2 text-white drop-shadow-[0_1px_3px_rgb(0_0_0/0.7)]" />}
      {pub.hidden_by_author && (
        <span className="absolute inset-0 flex items-start bg-black/55 p-2 text-sm font-bold text-white">
          <span className="flex items-center gap-1.5">
            <EyeOff size={ICON.sm} aria-hidden /> Hidden
          </span>
        </span>
      )}
    </>
  )
  const square =
    pub.image_url || pub.video_url ? (
      <button type="button" onClick={() => viewer.show()} aria-label={`Open: ${pub.title}`} className={look}>
        {inside}
      </button>
    ) : (
      <Link to={`/publications/${pub.slug}`} draggable={false} className={look}>
        {inside}
      </Link>
    )

  return (
    <>
      {pub.is_mine && onChanged ? <Managed pub={pub} onChanged={onChanged}>{square}</Managed> : square}
      {viewer.open && <PostViewer pub={pub} photo={viewer.photo} onClose={viewer.close} />}
    </>
  )
}

/**
 * Your own post. With a mouse, pointing at it shows its views and the three dots.
 * On a touch screen, holding it for 2.5 seconds lifts it up with the same things.
 */
function Managed({ pub, onChanged, children }: { pub: PublicPublication; onChanged: () => void; children: ReactNode }) {
  const [menu, setMenu] = useState(false)
  const [lifted, setLifted] = useState<DOMRect | null>(null)
  const [holding, setHolding] = useState(false)
  const close = () => {
    setMenu(false)
    setLifted(null)
  }
  const { list, sheets } = usePostOptions({ pub, canManage: false, onChanged: () => onChanged() }, close)
  const buttonRef = useRef<HTMLButtonElement>(null)

  const press = useRef<{ x: number; y: number; timer: number } | null>(null)
  const swallowClick = useRef(false)
  function letGo() {
    if (press.current) window.clearTimeout(press.current.timer)
    press.current = null
    setHolding(false)
  }
  useEffect(() => () => window.clearTimeout(press.current?.timer), [])

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    swallowClick.current = false
    if (event.pointerType === 'mouse' || !event.isPrimary || lifted) return
    const box = event.currentTarget
    const timer = window.setTimeout(() => {
      swallowClick.current = true
      navigator.vibrate?.(15)
      setHolding(false)
      setLifted(box.getBoundingClientRect())
    }, HOLD)
    press.current = { x: event.clientX, y: event.clientY, timer }
    setHolding(true)
  }

  return (
    <div className="group relative">
      <div
        onPointerDown={onPointerDown}
        onPointerMove={(event) => {
          const start = press.current
          if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > 10) letGo()
        }}
        onPointerUp={letGo}
        onPointerCancel={letGo}
        // The phone's own hold menu would cut the 2.5 seconds short.
        onContextMenu={(event) => {
          if (press.current || lifted) event.preventDefault()
        }}
        onClickCapture={(event) => {
          if (!swallowClick.current) return
          swallowClick.current = false
          event.preventDefault()
          event.stopPropagation()
        }}
        className={`hold-target transition-transform ${holding ? 'scale-[0.94] duration-[2500ms] ease-linear' : 'duration-150'}`}
      >
        {children}
      </div>

      <div
        className={`${shade} pointer-events-none transition-opacity duration-150 [@media(hover:none)]:hidden ${
          menu ? 'opacity-100' : 'opacity-0 group-focus-within:opacity-100 group-hover:opacity-100'
        }`}
      >
        <Views count={pub.views ?? 0} />
        <div className="pointer-events-auto">
          <button
            ref={buttonRef}
            type="button"
            onClick={() => setMenu(!menu)}
            aria-expanded={menu}
            aria-label={`Manage post: ${pub.title}`}
            className="flex h-11 w-11 items-center justify-center rounded-full text-white hover:bg-white/20"
          >
            <Ellipsis size={ICON.lg} aria-hidden className="drop-shadow-[0_1px_3px_rgb(0_0_0/0.8)]" />
          </button>
          {menu && (
            <FloatingMenu button={buttonRef} onClose={() => setMenu(false)}>
              {list}
            </FloatingMenu>
          )}
        </div>
      </div>

      {lifted && <Lifted pub={pub} from={lifted} onClose={close} menu={list} />}
      {sheets}
    </div>
  )
}

/** A held post, grown to the middle of the screen over a blurred page. */
function Lifted({ pub, from, menu, onClose }: { pub: PublicPublication; from: DOMRect; menu: ReactNode; onClose: () => void }) {
  const panelRef = useRef<HTMLDivElement>(null)
  const cardRef = useRef<HTMLDivElement>(null)
  // Letting go of the hold that opened this is not a tap outside the menu.
  const freshTap = useRef(false)
  useDialog(panelRef, onClose)

  useEffect(() => {
    const card = cardRef.current
    if (!card || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const to = card.getBoundingClientRect()
    const x = from.left + from.width / 2 - (to.left + to.width / 2)
    const y = from.top + from.height / 2 - (to.top + to.height / 2)
    card.animate([{ transform: `translate(${x}px, ${y}px) scale(${from.width / to.width})` }, { transform: 'none' }], {
      duration: 280,
      easing: 'cubic-bezier(0.32, 1.3, 0.5, 1)',
    })
  }, [from])

  return createPortal(
    <div
      ref={panelRef}
      role="dialog"
      aria-modal="true"
      aria-label={`Manage post: ${pub.title}`}
      tabIndex={-1}
      onPointerDown={() => (freshTap.current = true)}
      onClick={(event) => {
        if (freshTap.current && !(event.target as Element).closest('.glass-menu')) onClose()
      }}
      onContextMenu={(event) => event.preventDefault()}
      className="lifted fixed inset-0 z-[2050] flex overflow-y-auto p-4 outline-none"
    >
      {/* On its side, a phone has room beside the post, not under it. */}
      <div className="m-auto flex w-full max-w-80 flex-col gap-3 [@media(max-height:520px)]:max-w-lg [@media(max-height:520px)]:flex-row [@media(max-height:520px)]:items-end [@media(max-height:520px)]:justify-center">
        <div ref={cardRef} className="relative aspect-square w-full overflow-hidden rounded-[28px] shadow-float [@media(max-height:520px)]:w-[min(20rem,80dvh)]">
          <Face pub={pub} size={800} />
          <div className={`${shade} pb-3 pr-3`}>
            <Views count={pub.views ?? 0} />
          </div>
        </div>
        <div className={`${menuLook} shrink-0 origin-top-right animate-menu self-end`}>{menu}</div>
      </div>
    </div>,
    document.body,
  )
}
