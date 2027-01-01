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

/** Pages in the bottom bar have no Back: they are where you start. */
export function useHasBack(): boolean {
  const { pathname, search } = useLocation()
  const { me } = useAuth()
  const tabs = me?.authenticated ? tabNav : publicTabNav
  return !tabs.some((tab) => tab.to === pathname) || /[?&](tag|by)=/.test(search)
}

/** The phone's back arrow. */
export default function BackButton() {
  const { pathname } = useLocation()
  const navigate = useNavigate()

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
      className="-ml-1.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-fg transition-colors hover:bg-fg/5 active:bg-fg/10 md:hidden"
    >
      <ArrowLeft size={ICON.lg} aria-hidden />
    </button>
  )
}
