import { AtSign, Bell, Eye, ShieldCheck, UserPlus } from 'lucide-react'
import { useEffect } from 'react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { adminUrl } from '../../lib/adminSite'
import { timeAgo } from '../../lib/format'
import { ICON } from '../../lib/icons'
import { useAuth } from '../../lib/useAuth'
import { usePublicationNotifications } from '../../lib/usePublicationNotifications'

/** Visits, new followers and mentions, at the top of the notifications list. Seeing them marks them as read. */
export default function MentionNotices({ onOpen }: { onOpen: () => void }) {
  const { me } = useAuth()
  const { mentions, people, markMentionsRead } = usePublicationNotifications()

  useEffect(() => {
    markMentionsRead()
    // Once, when the list opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const visits = people?.visits
  const invitations = people?.invitations ?? []
  const notices = people?.notices ?? []
  const followers = people?.followers.slice(0, 5) ?? []
  const myPage = me?.authenticated && me.handle ? `/people/${me.handle}` : '/settings'
  if (mentions.length === 0 && followers.length === 0 && invitations.length === 0 && notices.length === 0 && !visits) return null
  return (
    <ul aria-label="About you" className="max-h-72 divide-y divide-line overflow-y-auto border-b border-line">
      {invitations.map((invitation) => (
        <Notice key={`i${invitation.id}`} to="/invitation" onOpen={onOpen} isRead={invitation.is_read} icon={ShieldCheck} at={invitation.created_at}>
          You are invited to be <strong>{invitation.role}</strong>. Tap to answer
        </Notice>
      ))}
      {notices.map((notice) => (
        <Notice
          key={`n${notice.id}`}
          to={notice.in_admin ? `${adminUrl}${notice.link}` : notice.link}
          leaves={notice.in_admin}
          onOpen={onOpen}
          isRead={notice.is_read}
          icon={Bell}
          at={notice.created_at}
        >
          {notice.text}
        </Notice>
      ))}
      {visits && (
        <Notice to={myPage} onOpen={onOpen} isRead={visits.is_read} icon={Eye} at={visits.last_at}>
          {visits.count === 1 ? 'Somebody viewed your profile' : `${visits.count} people viewed your profile this week`}
        </Notice>
      )}
      {followers.map((follower) => (
        <Notice
          key={follower.id}
          to={follower.handle ? `/people/${follower.handle}` : myPage}
          onOpen={onOpen}
          isRead={follower.is_read}
          icon={UserPlus}
          at={follower.created_at}
        >
          <strong>{follower.name}</strong> started following you
        </Notice>
      ))}
      {mentions.slice(0, 5).map((mention) => (
        <Notice
          key={mention.id}
          to={`/publications/${encodeURIComponent(mention.slug)}`}
          onOpen={onOpen}
          isRead={mention.is_read}
          icon={AtSign}
          at={mention.created_at}
          detail={mention.text}
        >
          <strong>{mention.by}</strong> mentioned you in a {mention.in_comment ? 'comment' : 'post'}
        </Notice>
      ))}
    </ul>
  )
}

function Notice({
  to,
  onOpen,
  isRead,
  icon: Icon,
  at,
  detail,
  leaves = false,
  children,
}: {
  to: string
  /** The admin panel is a separate page, so it needs a full load. */
  leaves?: boolean
  onOpen: () => void
  isRead: boolean
  icon: typeof Eye
  at: string
  detail?: string
  children: ReactNode
}) {
  return (
    <li>
      <Link
        to={to}
        reloadDocument={leaves}
        onClick={onOpen}
        className={`flex items-start gap-3 px-4 py-3 transition-colors hover:bg-canvas ${isRead ? '' : 'bg-link/5'}`}
      >
        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-link/15 text-link">
          <Icon size={ICON.sm} aria-hidden />
        </span>
        <span className="min-w-0 flex-1 text-sm">
          <span className="block text-fg">{children}</span>
          {detail && <span className="block truncate text-fg-muted">{detail}</span>}
          <span className="block text-xs text-fg-muted">{timeAgo(at)}</span>
        </span>
      </Link>
    </li>
  )
}
