import { ArrowLeft } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'
import { ICON } from '../../lib/icons'
import { useAuth } from '../../lib/useAuth'
import { publicTabNav, tabNav } from './navigation'

/** Where Back goes when the page was opened from a link, so there is no page before it. */
function parentOf(path: string): string {
  if (path.startsWith('/people/')) return '/publications'
  if (path.startsWith('/leadership/')) return '/executives'
  return path.slice(0, path.lastIndexOf('/')) || '/'
}

/**
 * The phone's back arrow, just under the header. Pages in the bottom bar have
 * none: they are where you start. On a profile it lies on the cover picture.
 */
export default function BackButton() {
  const { pathname, search } = useLocation()
  const navigate = useNavigate()
  const { me } = useAuth()
  const tabs = me?.authenticated ? tabNav : publicTabNav
  if (tabs.some((tab) => tab.to === pathname) && !/[?&](tag|by)=/.test(search)) return null
  const onPicture = pathname.startsWith('/people/')

  function back() {
    const before = (window.history.state as { idx?: number } | null)?.idx ?? 0
    if (before > 0) navigate(-1)
    else navigate(parentOf(pathname), { replace: true })
  }

  return (
    <button
      type="button"
      onClick={back}
      aria-label="Back"
      className={`flex h-11 w-11 items-center justify-center rounded-full transition-colors md:hidden ${
        onPicture ? 'absolute left-3 top-20 z-10 bg-black/50 text-white active:bg-black/70' : 'ml-2 text-fg hover:bg-fg/5 active:bg-fg/10'
      }`}
    >
      <ArrowLeft size={ICON.lg} aria-hidden />
    </button>
  )
}
