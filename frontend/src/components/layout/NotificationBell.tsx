import { Bell, CheckCheck, FileImage, Film, Newspaper } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { formatDate } from '../../lib/format'
import { ICON } from '../../lib/icons'
import MentionNotices from '../publications/MentionNotices'
import { usePublicationNotifications } from '../../lib/usePublicationNotifications'

const iconButton =
  'relative flex h-11 w-11 items-center justify-center rounded-full text-link transition-colors duration-150 hover:bg-link/10 active:bg-link/20'

export default function NotificationBell() {
  const { items, unreadCount, lastReadId, markAllRead, openPublication, unreadMentions, unreadPeople } = usePublicationNotifications()
  const totalUnread = unreadCount + unreadMentions + unreadPeople
  const [open, setOpen] = useState(false)
  const [browserPerm, setBrowserPerm] = useState<NotificationPermission | 'unsupported'>(() =>
    typeof Notification === 'undefined' ? 'unsupported' : Notification.permission,
  )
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

  async function enableBrowserAlerts() {
    if (typeof Notification === 'undefined') return
    try {
      const result = await Notification.requestPermission()
      setBrowserPerm(result)
    } catch {
      // Ignore permission prompt errors.
    }
  }

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className={iconButton}
        aria-label={
          totalUnread > 0
            ? `Notifications, ${totalUnread} unread`
            : 'Notifications'
        }
        aria-expanded={open}
        aria-haspopup="true"
        title="Notifications"
      >
        <Bell size={ICON.lg} aria-hidden />
        {totalUnread > 0 && (
          <span className="absolute right-1 top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-uat-red px-1 text-xs font-bold leading-none text-white ring-2 ring-card">
            {totalUnread > 9 ? '9+' : totalUnread}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Notifications"
          className="card absolute right-0 top-13 z-[1200] w-[360px] max-sm:!fixed max-sm:inset-x-2.5 max-sm:top-20 max-sm:w-auto overflow-hidden border border-line p-0 shadow-float"
        >
          <MentionNotices onOpen={() => setOpen(false)} />
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <div>
              <p className="text-sm font-bold text-heading">Public Information</p>
              <p className="text-xs text-fg-muted">Live school &amp; campus publications</p>
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={markAllRead}
                className="inline-flex min-h-11 items-center gap-1 rounded-full px-2.5 text-xs font-semibold text-link hover:bg-link/10"
              >
                <CheckCheck size={14} aria-hidden />
                Mark read
              </button>
            )}
          </div>

          {browserPerm === 'default' && (
            <div className="flex items-center justify-between gap-2 border-b border-line bg-canvas px-4 py-2 text-xs">
              <span className="text-fg-muted">Get desktop/mobile pop-up alerts?</span>
              <button
                type="button"
                onClick={enableBrowserAlerts}
                className="font-bold text-link hover:underline"
              >
                Enable
              </button>
            </div>
          )}

          {items.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-fg-muted">No publications yet.</p>
          ) : (
            <ul className="max-h-80 divide-y divide-line overflow-y-auto">
              {items.slice(0, 8).map((pub) => {
                const unread = pub.id > lastReadId
                return (
                  <li key={pub.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false)
                        openPublication(pub)
                      }}
                      className={`flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-canvas ${
                        unread ? 'bg-link/5' : ''
                      }`}
                    >
                      <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-strong/12 text-success">
                        {pub.media_kind === 'VIDEO' ? (
                          <Film size={ICON.sm} aria-hidden />
                        ) : (
                          <FileImage size={ICON.sm} aria-hidden />
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2">
                          <span className="truncate text-xs font-bold uppercase tracking-wider text-link">
                            {pub.publisher_type_label}
                          </span>
                          {unread && <span className="h-2 w-2 shrink-0 rounded-full bg-uat-red" aria-label="Unread" />}
                        </span>
                        <span className="mt-0.5 block line-clamp-2 text-sm font-semibold text-fg">
                          {pub.title}
                        </span>
                        <span className="mt-0.5 block truncate text-xs text-fg-muted">
                          {pub.publisher_name} · {formatDate(pub.published_at)}
                        </span>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}

          <div className="border-t border-line bg-canvas px-4 py-2.5 text-center">
            <Link
              to="/publications"
              onClick={() => setOpen(false)}
              className="inline-flex min-h-11 items-center gap-1.5 text-xs font-bold text-link hover:underline"
            >
              <Newspaper size={14} aria-hidden />
              Open Public Information Wall
            </Link>
          </div>
        </div>
      )}
    </div>
  )
}
