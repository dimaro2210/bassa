import { AtSign } from 'lucide-react'
import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { timeAgo } from '../../lib/format'
import { ICON } from '../../lib/icons'
import { usePublicationNotifications } from '../../lib/usePublicationNotifications'

/** "Someone mentioned you", at the top of the notifications list. Seeing them marks them as read. */
export default function MentionNotices({ onOpen }: { onOpen: () => void }) {
  const { mentions, markMentionsRead } = usePublicationNotifications()

  useEffect(() => {
    markMentionsRead()
    // Once, when the list opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (mentions.length === 0) return null
  return (
    <ul aria-label="Mentions" className="max-h-56 divide-y divide-line overflow-y-auto border-b border-line">
      {mentions.slice(0, 5).map((mention) => (
        <li key={mention.id}>
          <Link
            to={`/publications/${encodeURIComponent(mention.slug)}`}
            onClick={onOpen}
            className={`flex items-start gap-3 px-4 py-3 transition-colors hover:bg-canvas ${mention.is_read ? '' : 'bg-link/5'}`}
          >
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-link/15 text-link">
              <AtSign size={ICON.sm} aria-hidden />
            </span>
            <span className="min-w-0 flex-1 text-sm">
              <span className="block text-fg">
                <strong>{mention.by}</strong> mentioned you in a {mention.in_comment ? 'comment' : 'post'}
              </span>
              <span className="block truncate text-fg-muted">{mention.text}</span>
              <span className="block text-xs text-fg-muted">{timeAgo(mention.created_at)}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}
