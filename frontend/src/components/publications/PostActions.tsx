import { Bookmark, Check, Heart, MessageCircle, Send } from 'lucide-react'
import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { ApiError } from '../../lib/api'
import { formatCount } from '../../lib/format'
import { ICON } from '../../lib/icons'
import { setMark, usePublicationSocial } from '../../lib/publicationSocial'
import { shareLink } from '../../lib/share'
import type { PublicPublication } from '../../lib/types'
import { useAuth } from '../../lib/useAuth'

const button =
  'inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full px-2 text-sm font-bold text-fg transition-[transform,color,background-color] duration-200 hover:bg-fg/5 active:scale-90'

/** Like, comment, share and save. The numbers change live for everyone looking. */
export default function PostActions({ pub, onComment }: { pub: PublicPublication; onComment: () => void }) {
  const { me } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const social = usePublicationSocial(pub)
  const [note, setNote] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const signedIn = me?.authenticated === true
  const liked = signedIn && social.liked
  const saved = signedIn && social.saved

  async function mark(field: 'liked' | 'saved', on: boolean) {
    if (me === null) return
    if (!signedIn) {
      navigate(`/login?next=${encodeURIComponent(location.pathname + location.search)}`)
      return
    }
    setNote(null)
    try {
      await setMark(pub, field, on)
    } catch (error) {
      setNote(
        error instanceof ApiError && error.status === 429
          ? 'Too many taps. Wait a minute and try again.'
          : 'That did not go through. Check your connection and try again.',
      )
    }
  }

  async function share() {
    if (!(await shareLink(pub.title, `${window.location.origin}/publications/${pub.slug}`))) return
    setCopied(true)
    window.setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div>
      <div className="-ml-2 flex items-center gap-1">
        <button
          type="button"
          onClick={() => mark('liked', !liked)}
          aria-pressed={liked}
          aria-label={`Like, ${social.like_count} so far`}
          className={button}
        >
          <Heart
            key={String(liked)}
            size={ICON.lg}
            aria-hidden
            className={liked ? 'like-pop fill-uat-red text-uat-red' : undefined}
          />
          <span className="tabular-nums">{formatCount(social.like_count)}</span>
        </button>
        <button
          type="button"
          onClick={onComment}
          aria-label={`Comments, ${social.comment_count} so far`}
          className={button}
        >
          <MessageCircle size={ICON.lg} aria-hidden />
          <span className="tabular-nums">{formatCount(social.comment_count)}</span>
        </button>
        <button type="button" onClick={share} aria-label="Share" className={button}>
          {copied ? <Check size={ICON.lg} aria-hidden /> : <Send size={ICON.lg} aria-hidden />}
          <span role="status">{copied ? 'Link copied' : ''}</span>
        </button>
        <button
          type="button"
          onClick={() => mark('saved', !saved)}
          aria-pressed={saved}
          aria-label="Save"
          className={`${button} -mr-2 ml-auto`}
        >
          <Bookmark size={ICON.lg} aria-hidden className={saved ? 'fill-current' : undefined} />
        </button>
      </div>
      {note && (
        <p role="alert" className="mt-1 text-sm font-semibold text-signal">
          {note}
        </p>
      )}
    </div>
  )
}
