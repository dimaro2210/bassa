import { Bookmark, Grid3x3, Settings } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import FollowButton from '../components/publications/FollowButton'
import PeopleSheet from '../components/publications/PeopleSheet'
import PostTile from '../components/publications/PostTile'
import Avatar from '../components/ui/Avatar'
import { ErrorState, SkeletonText } from '../components/ui/States'
import { ApiError, useApi } from '../lib/api'
import { formatCount } from '../lib/format'
import { ICON } from '../lib/icons'
import { useRealtimeRefresh } from '../lib/realtime'
import { shareLink } from '../lib/share'
import type { PersonProfile as Person, PublicationListResponse } from '../lib/types'
import NotFound from './NotFound'

const PAGE = 30
const quiet =
  'inline-flex min-h-11 flex-1 items-center justify-center rounded-xl bg-fg/10 px-4 font-bold text-fg transition-colors hover:bg-fg/15 sm:flex-none'

/** Someone's page: photo, numbers, bio and posts. Contact details are never here; your own are on /account. */
export default function PersonProfile() {
  const { handle = '' } = useParams()
  const [limit, setLimit] = useState(PAGE)
  const [saved, setSaved] = useState(false)
  const [list, setList] = useState<'followers' | 'following' | null>(null)
  const [copied, setCopied] = useState(false)
  const person = useApi<Person>(`/people/${encodeURIComponent(handle)}/`)
  const query = saved ? 'view=saved' : `by=${encodeURIComponent(handle)}`
  const posts = useApi<PublicationListResponse>(`/publications/?${query}&limit=${limit}`)
  useRealtimeRefresh('publication', posts.refreshSilent)
  useRealtimeRefresh('mention', person.refreshSilent)
  const [last, setLast] = useState<{ query: string; data: PublicationListResponse } | null>(null)
  if (posts.data && posts.data !== last?.data) setLast({ query, data: posts.data })
  const shown = posts.data ?? (last?.query === query ? last.data : null)

  if (person.error instanceof ApiError && person.error.status === 404) return <NotFound />
  if (person.error) return <ErrorState onRetry={person.retry} />
  const data = person.data
  if (!data)
    return (
      <div className="mx-auto max-w-[935px] px-4 py-8">
        <SkeletonText lines={5} />
      </div>
    )

  async function share() {
    if (!(await shareLink(data!.name, `${window.location.origin}/people/${data!.handle}`))) return
    setCopied(true)
    window.setTimeout(() => setCopied(false), 2000)
  }

  const number = (count: number, label: string) => (
    <>
      <span className="block text-lg font-bold leading-tight text-fg tabular-nums">{formatCount(count)}</span>
      <span className="block text-sm text-fg-muted">{label}</span>
    </>
  )
  const about = [data.department, data.level].filter(Boolean).join(', ')
  const tabs = [
    { on: !saved, label: 'Posts', icon: Grid3x3, open: () => setSaved(false) },
    { on: saved, label: 'Saved', icon: Bookmark, open: () => setSaved(true) },
  ]

  return (
    <div className="mx-auto max-w-[935px] sm:pt-6">
      <header className="px-4 pb-5 pt-2">
        <div className="flex items-center justify-between gap-3">
          <h1 className="min-w-0 truncate text-xl font-bold text-heading">{data.handle}</h1>
          {data.is_me && (
            <Link
              to="/account"
              aria-label="Account details and settings"
              className="-mr-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-fg hover:bg-fg/5"
            >
              <Settings size={ICON.lg} aria-hidden />
            </Link>
          )}
        </div>

        <div className="mt-2 flex items-center gap-4 sm:gap-10">
          <Avatar name={data.name} photoUrl={data.avatar_url} size="profile" zoomable />
          <div className="grid flex-1 grid-cols-3 text-center sm:max-w-sm">
            <p className="flex min-h-11 flex-col justify-center">{number(data.post_count, data.post_count === 1 ? 'post' : 'posts')}</p>
            <button type="button" onClick={() => setList('followers')} className="min-h-11 rounded-xl hover:bg-fg/5">
              {number(data.follower_count, data.follower_count === 1 ? 'follower' : 'followers')}
            </button>
            <button type="button" onClick={() => setList('following')} className="min-h-11 rounded-xl hover:bg-fg/5">
              {number(data.following_count, 'following')}
            </button>
          </div>
        </div>

        <p className="mt-3 font-bold text-fg [overflow-wrap:anywhere]">{data.name}</p>
        {about && <p className="text-fg-muted">{about}</p>}
        {data.bio && <p className="mt-1 max-w-prose whitespace-pre-line text-fg [overflow-wrap:anywhere]">{data.bio}</p>}

        <div className="mt-4 flex gap-2">
          {data.is_me ? (
            <Link to="/account?tab=edit" className={quiet}>
              Edit profile
            </Link>
          ) : (
            <FollowButton
              handle={data.handle}
              name={data.name}
              following={data.is_following}
              followsMe={data.follows_me}
              source={data}
              className="flex-1 sm:flex-none sm:px-10"
              onChanged={person.refreshSilent}
            />
          )}
          <button type="button" onClick={share} className={quiet}>
            <span role="status">{copied ? 'Link copied' : 'Share profile'}</span>
          </button>
        </div>
      </header>

      {data.is_me && (
        <div className="flex border-t border-line">
          {tabs.map(({ on, label, icon: Icon, open }) => (
            <button
              key={label}
              type="button"
              aria-pressed={on}
              onClick={() => {
                open()
                setLimit(PAGE)
              }}
              className={`-mt-px flex min-h-12 flex-1 items-center justify-center gap-2 border-t-2 text-sm font-semibold ${
                on ? 'border-fg text-fg' : 'border-transparent text-fg-muted hover:text-fg'
              }`}
            >
              <Icon size={ICON.sm} aria-hidden /> {label}
            </button>
          ))}
        </div>
      )}

      {posts.error && !shown && <ErrorState onRetry={posts.retry} />}
      {shown?.results.length === 0 && (
        <p className="border-t border-line px-4 py-16 text-center text-fg-muted">
          {saved ? 'Nothing saved yet.' : data.is_me ? 'You have not posted yet.' : 'No posts yet.'}
        </p>
      )}
      {shown && shown.results.length > 0 && (
        <ul className="grid grid-cols-3 gap-0.5 sm:gap-1">
          {shown.results.map((pub) => (
            <li key={pub.id}>
              <PostTile pub={pub} />
            </li>
          ))}
        </ul>
      )}
      {shown?.has_more && (
        <button type="button" onClick={() => setLimit(limit + PAGE)} className={`${quiet} mx-auto my-6 flex`}>
          Show more
        </button>
      )}

      {list && (
        <PeopleSheet
          handle={data.handle}
          list={list}
          onClose={() => {
            setList(null)
            person.refreshSilent()
          }}
        />
      )}
    </div>
  )
}
