import { Link } from 'react-router-dom'
import { useApi } from '../../lib/api'
import type { PeopleListResponse } from '../../lib/types'
import Avatar from '../ui/Avatar'
import { ErrorState, SkeletonText } from '../ui/States'
import FollowButton from './FollowButton'
import Sheet from './Sheet'

/** Who follows someone, or who they follow. */
export default function PeopleSheet({
  handle,
  list,
  onClose,
}: {
  handle: string
  list: 'followers' | 'following'
  onClose: () => void
}) {
  const { data, error, retry } = useApi<PeopleListResponse>(`/people/${encodeURIComponent(handle)}/${list}/`)
  return (
    <Sheet title={list === 'followers' ? 'Followers' : 'Following'} onClose={onClose} className="h-[70dvh] sm:h-[min(70dvh,560px)]">
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-2">
        {!data && !error && <SkeletonText lines={5} />}
        {error && !data && <ErrorState onRetry={retry} />}
        {data?.results.length === 0 && (
          <p className="py-10 text-center text-fg-muted">{list === 'followers' ? 'No followers yet.' : 'Not following anyone yet.'}</p>
        )}
        <ul>
          {data?.results.map((person) => (
            <li key={person.handle} className="flex items-center gap-2 py-2">
              <Link to={`/people/${person.handle}`} onClick={onClose} className="flex min-w-0 flex-1 items-center gap-3">
                <Avatar name={person.name} photoUrl={person.avatar_url} size="sm" />
                <span className="min-w-0 leading-tight">
                  <span className="block truncate font-bold text-fg">{person.name}</span>
                  <span className="block truncate text-sm text-fg-muted">@{person.handle}</span>
                </span>
              </Link>
              {!person.is_me && (
                <FollowButton handle={person.handle} name={person.name} following={person.is_following} source={person} text />
              )}
            </li>
          ))}
        </ul>
      </div>
    </Sheet>
  )
}
