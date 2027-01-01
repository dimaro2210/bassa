import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { setFollowing, useFollowing } from '../../lib/follows'
import { useAuth } from '../../lib/useAuth'

/** Follow, or Following once done. `text` is the plain version beside a name in the feed. */
export default function FollowButton({
  handle,
  name,
  following: known,
  source,
  followsMe = false,
  text = false,
  className = '',
  onChanged,
}: {
  handle: string
  name: string
  following: boolean
  /** The API answer `following` came from. */
  source: object
  followsMe?: boolean
  text?: boolean
  className?: string
  onChanged?: () => void
}) {
  const { me } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const following = useFollowing(handle, known, source)
  const [failed, setFailed] = useState(false)

  async function tap() {
    if (me === null) return
    if (!me.authenticated) {
      navigate(`/login?next=${encodeURIComponent(location.pathname + location.search)}`)
      return
    }
    setFailed(false)
    try {
      await setFollowing(handle, !following)
      onChanged?.()
    } catch {
      setFailed(true)
    }
  }

  const label = failed ? 'Try again' : following ? 'Following' : followsMe ? 'Follow back' : 'Follow'
  const look = text
    ? `min-h-11 shrink-0 rounded-full px-3 text-sm font-bold transition-colors hover:bg-fg/5 ${following ? 'text-fg-muted' : 'text-link'}`
    : `min-h-11 rounded-xl px-5 font-bold transition-colors ${
        following ? 'bg-fg/10 text-fg hover:bg-fg/15' : 'bg-uat-blue text-white hover:bg-uat-rose'
      }`
  return (
    <button
      type="button"
      onClick={tap}
      aria-pressed={following}
      aria-label={`${label}: ${name}`}
      className={`${look} ${className}`}
    >
      {label}
    </button>
  )
}
