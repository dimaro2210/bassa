import { AtSign, Bell, Eye, Megaphone, Newspaper, ShieldCheck, UserPlus } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { adminUrl } from '../../lib/adminSite'
import { timeAgo } from '../../lib/format'
import { useAuth } from '../../lib/useAuth'
import { usePublicationNotifications } from '../../lib/usePublicationNotifications'

interface Row {
  key: string
  icon: LucideIcon
  colour: string
  to: string
  /** The admin panel is a separate page, so it needs a full load. */
  leaves?: boolean
  text: ReactNode
  at: string
  unread: boolean
  /** Shown to the last word, such as a warning. */
  whole?: boolean
}

const RED = 'text-[#ff5d73]'
const GREEN = 'text-[#5fd068]'
const BLUE = 'text-[#9fd0ff]'
const GOLD = 'text-[#ffc94d]'
const DAY = 86_400_000

/** Everything new, in one list: what is about you and what was published. */
function useRows(readUpTo: number): Row[] {
  const { me } = useAuth()
  const { items, mentions, people } = usePublicationNotifications()
  const myPage = me?.authenticated && me.handle ? `/people/${me.handle}` : '/settings'
  const visits = people?.visits

  const rows: Row[] = [
    ...(people?.invitations ?? []).map((i) => ({
      key: `i${i.id}`, icon: ShieldCheck, colour: BLUE, to: '/invitation', at: i.created_at, unread: !i.is_read,
      text: <>You are invited to be <strong>{i.role}</strong>. Tap to answer</>,
    })),
    ...(people?.notices ?? []).map((n) => ({
      key: `n${n.id}`, icon: Bell, colour: GOLD, to: n.in_admin ? `${adminUrl}${n.link}` : n.link, leaves: n.in_admin, at: n.created_at,
      unread: !n.is_read, text: n.text, whole: n.kind === 'WARNING' || n.kind === 'MESSAGE',
    })),
    ...(visits
      ? [{
          key: 'visits', icon: Eye, colour: GOLD, to: myPage, at: visits.last_at, unread: !visits.is_read,
          text: visits.count === 1 ? 'Somebody viewed your profile' : `${visits.count} people viewed your profile this week`,
        }]
      : []),
    ...(people?.followers ?? []).map((f) => ({
      key: `f${f.id}`, icon: UserPlus, colour: GREEN, to: f.handle ? `/people/${f.handle}` : myPage, at: f.created_at, unread: !f.is_read,
      text: <><strong>{f.name}</strong> started following you</>,
    })),
    ...mentions.map((m) => ({
      key: `m${m.id}`, icon: AtSign, colour: BLUE, to: `/publications/${encodeURIComponent(m.slug)}`, at: m.created_at, unread: !m.is_read,
      text: <><strong>{m.by}</strong> mentioned you in a {m.in_comment ? 'comment' : 'post'}: {m.text}</>,
    })),
    ...items.map((p) => ({
      key: `p${p.id}`, icon: p.is_official ? Megaphone : Newspaper, colour: p.is_official ? RED : GREEN,
      to: `/publications/${encodeURIComponent(p.slug)}`, at: p.published_at, unread: p.id > readUpTo,
      text: <><strong>{p.publisher_name}</strong> posted: {p.title}</>,
    })),
  ]
  return rows.sort((a, b) => b.at.localeCompare(a.at))
}

function groupOf(at: string): string {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const time = new Date(at).getTime()
  if (time >= today.getTime()) return 'Today'
  return time >= today.getTime() - 6 * DAY ? 'This week' : 'Earlier'
}

/**
 * Notifications, newest first. Opening the list marks everything as read; what was
 * new keeps its band and red dot until the list is closed.
 */
export default function NotificationList({ onOpen, as: Title = 'h1' }: { onOpen?: () => void; as?: 'h1' | 'h2' }) {
  const { lastReadId, unreadCount, unreadMentions, unreadPeople, markAllRead, markMentionsRead } = usePublicationNotifications()
  const [readUpTo] = useState(lastReadId)
  const rows = useRows(readUpTo)
  const [alerts, setAlerts] = useState(() => (typeof Notification === 'undefined' ? 'unsupported' : Notification.permission))

  useEffect(() => {
    if (unreadCount > 0) markAllRead()
    if (unreadMentions > 0 || unreadPeople > 0) markMentionsRead()
  }, [unreadCount, unreadMentions, unreadPeople, markAllRead, markMentionsRead])

  const unread = rows.filter((row) => row.unread).length
  const groups = ['Today', 'This week', 'Earlier']
    .map((name) => ({ name, rows: rows.filter((row) => groupOf(row.at) === name) }))
    .filter((group) => group.rows.length > 0)

  return (
    <div className="pb-4">
      <div className="flex items-center gap-3 px-5 pb-2 pt-3">
        <Title className="text-[2rem] font-bold leading-tight tracking-tight text-fg">Notifications</Title>
        {unread > 0 && (
          <span className="flex h-8 min-w-8 items-center justify-center rounded-full bg-[#d92d3a] px-2 text-sm font-bold text-white">
            {unread > 99 ? '99+' : unread}
            <span className="sr-only"> new</span>
          </span>
        )}
      </div>

      {groups.length === 0 && <p className="px-5 py-10 text-center text-fg-muted">Nothing yet. New posts and followers show here.</p>}

      {groups.map((group) => (
        <section key={group.name} aria-label={group.name}>
          <h2 className="px-5 pb-3 pt-5 font-semibold text-fg-muted">{group.name}</h2>
          <ul>
            {group.rows.map((row) => (
              <li key={row.key} className={row.unread ? 'bg-fg/[0.055]' : ''}>
                <Link
                  to={row.to}
                  reloadDocument={row.leaves}
                  onClick={onOpen}
                  className="block px-5 transition-colors hover:bg-fg/[0.04] active:bg-fg/[0.08]"
                >
                  <span className="flex items-center gap-4 border-b border-line py-4">
                    <span className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-[18px] bg-[#12110f] ring-1 ring-white/10 ${row.colour}`}>
                      <row.icon size={24} strokeWidth={2.25} aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1 leading-snug text-fg">
                      <span className={row.whole ? '[overflow-wrap:anywhere]' : 'line-clamp-3'}>{row.text}</span>
                      <span className="mt-0.5 block text-sm text-fg-muted">{timeAgo(row.at)}</span>
                    </span>
                    {row.unread && (
                      <span className="h-3 w-3 shrink-0 rounded-full bg-[#f0323f]">
                        <span className="sr-only">New</span>
                      </span>
                    )}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}

      {alerts === 'default' && (
        <div className="flex items-center justify-between gap-3 px-5 pt-4 text-sm text-fg-muted">
          Get alerts on this device too?
          <button
            type="button"
            onClick={() => void Notification.requestPermission().then(setAlerts, () => undefined)}
            className="min-h-11 rounded-full px-4 font-semibold text-link hover:bg-link/10"
          >
            Turn on
          </button>
        </div>
      )}
    </div>
  )
}
