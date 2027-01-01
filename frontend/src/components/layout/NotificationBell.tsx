import { Bell } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { ICON } from '../../lib/icons'
import { useMediaQuery } from '../../lib/usePageScroll'
import { usePublicationNotifications } from '../../lib/usePublicationNotifications'
import NotificationList from '../notifications/NotificationList'

const iconButton =
  'relative flex h-11 w-11 items-center justify-center rounded-full text-link transition-colors duration-150 hover:bg-link/10 active:bg-link/20'

/** Phones open the notifications page. Wider screens open the same list under the bell. */
export default function NotificationBell() {
  const { unreadCount, unreadMentions, unreadPeople } = usePublicationNotifications()
  const total = unreadCount + unreadMentions + unreadPeople
  const [open, setOpen] = useState(false)
  const wide = useMediaQuery('(min-width: 768px)')
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const wrapRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('mousedown', onDown)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('mousedown', onDown)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  function press() {
    if (wide) setOpen(!open)
    else if (pathname !== '/notifications') navigate('/notifications')
  }

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={press}
        className={iconButton}
        aria-label={total > 0 ? `Notifications, ${total} unread` : 'Notifications'}
        aria-expanded={wide ? open : undefined}
        aria-haspopup={wide ? 'dialog' : undefined}
        title="Notifications"
      >
        <Bell size={ICON.lg} aria-hidden />
        {total > 0 && (
          <span className="absolute right-1 top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-uat-red px-1 text-xs font-bold leading-none text-white ring-2 ring-card">
            {total > 9 ? '9+' : total}
          </span>
        )}
      </button>

      {open && wide && (
        <div
          role="dialog"
          aria-label="Notifications"
          className="absolute right-0 top-13 z-[1200] max-h-[min(720px,calc(100dvh-7rem))] w-[400px] overflow-y-auto overscroll-contain rounded-3xl border border-line bg-card shadow-float"
        >
          <NotificationList as="h2" onOpen={() => setOpen(false)} />
        </div>
      )}
    </div>
  )
}
