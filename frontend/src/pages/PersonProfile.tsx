import { ArrowLeft } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import Avatar from '../components/ui/Avatar'
import PublicationCard from '../components/ui/PublicationCard'
import { ErrorState, SkeletonCards } from '../components/ui/States'
import { ApiError, useApi } from '../lib/api'
import { ICON } from '../lib/icons'
import { useRealtimeRefresh } from '../lib/realtime'
import type { PersonProfile as Person, PublicationListResponse } from '../lib/types'
import NotFound from './NotFound'

const PAGE = 15

/** What members see of each other: name, photo, bio, department and posts. Nothing private. */
export default function PersonProfile() {
  const { handle = '' } = useParams()
  const [limit, setLimit] = useState(PAGE)
  const person = useApi<Person>(`/people/${encodeURIComponent(handle)}/`)
  const posts = useApi<PublicationListResponse>(`/publications/?by=${encodeURIComponent(handle)}&limit=${limit}`)
  useRealtimeRefresh('publication', posts.refreshSilent)
  const [last, setLast] = useState<PublicationListResponse | null>(null)
  if (posts.data && posts.data !== last) setLast(posts.data)
  const list = posts.data ?? last

  if (person.error instanceof ApiError && person.error.status === 404) return <NotFound />
  if (person.error) return <ErrorState onRetry={person.retry} />
  const data = person.data

  return (
    <div className="mx-auto sm:max-w-[470px] sm:pt-4">
      <Link to="/publications" className="ml-4 inline-flex min-h-11 items-center gap-2 font-semibold text-link sm:ml-0">
        <ArrowLeft size={ICON.md} aria-hidden /> All posts
      </Link>

      {!data && <SkeletonCards count={1} />}
      {data && (
        <section className="overflow-hidden bg-card shadow-card sm:rounded-card">
          <div
            className="h-32 bg-brand-strong bg-cover bg-center"
            style={data.cover_url ? { backgroundImage: `url("${data.cover_url}")` } : undefined}
          />
          <div className="px-5 pb-5">
            <div className="-mt-14 w-fit rounded-full bg-card p-1">
              <Avatar name={data.name} photoUrl={data.avatar_url} size="lg" />
            </div>
            <h1 className="mt-2 text-2xl font-bold text-heading [overflow-wrap:anywhere]">{data.name}</h1>
            <p className="text-fg-muted">@{data.handle}</p>
            {data.bio && <p className="mt-3 whitespace-pre-line text-fg [overflow-wrap:anywhere]">{data.bio}</p>}
            {(data.department || data.level) && (
              <p className="mt-3 text-fg">{[data.department, data.level].filter(Boolean).join(', ')}</p>
            )}
            <p className="mt-1 text-fg-muted">
              Joined {new Date(data.joined).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}
            </p>
            {data.is_me && (
              <p className="mt-4 text-sm text-fg-muted">
                This is how other members see you. Your email, phone and matric number stay private.{' '}
                <Link to="/account" className="font-semibold text-link underline">
                  Edit profile
                </Link>
              </p>
            )}
          </div>
        </section>
      )}

      {data && (
        <h2 className="px-4 pb-3 pt-6 text-xl font-bold text-heading sm:px-0">
          {data.post_count === 1 ? '1 post' : `${data.post_count.toLocaleString('en-GB')} posts`}
        </h2>
      )}
      {list && (
        <ul className="space-y-4 sm:space-y-6">
          {list.results.map((pub) => (
            <li key={pub.id} className="sm:rounded-card">
              <PublicationCard
                pub={pub}
                headingLevel="h3"
                canManage={list.can_manage}
                onChanged={() => {
                  posts.refreshSilent()
                  person.refreshSilent()
                }}
              />
            </li>
          ))}
        </ul>
      )}
      {list?.has_more && (
        <button type="button" onClick={() => setLimit(limit + PAGE)} className="btn-outline mx-auto my-6 flex">
          Show more
        </button>
      )}
    </div>
  )
}
