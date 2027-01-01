import { ExternalLink, Heart, MessageCircle, Plus, Search } from 'lucide-react'
import { useDeferredValue, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { field } from '../components/control/styles'
import PostComposer from '../components/publications/PostComposer'
import PostMenu from '../components/publications/PostMenu'
import { EmptyState, ErrorState, SkeletonText } from '../components/ui/States'
import { siteUrl } from '../lib/adminSite'
import { useApi } from '../lib/api'
import { timeAgo } from '../lib/format'
import { ICON } from '../lib/icons'
import { useRealtimeRefresh } from '../lib/realtime'
import type { PublicationListResponse } from '../lib/types'

const SHOWS = [
  { value: '', label: 'All posts', query: '' },
  { value: 'official', label: 'Official', query: 'type=OFFICIAL' },
  { value: 'business', label: 'Business', query: 'type=BRAND' },
  { value: 'general', label: 'General', query: 'type=STUDENT' },
  { value: 'hidden', label: 'Hidden', query: 'view=hidden' },
]

/** Every post in Public Information, for the content manager. */
export default function FeedPanel({ startCreating }: { startCreating: boolean }) {
  const [params, setParams] = useSearchParams()
  const show = SHOWS.find((s) => s.value === params.get('show')) ?? SHOWS[0]
  const [search, setSearch] = useState('')
  const query = useDeferredValue(search.trim())
  const [limit, setLimit] = useState(30)
  const [creating, setCreating] = useState(startCreating)
  const { data, error, retry, refreshSilent } = useApi<PublicationListResponse>(
    `/publications/?${show.query}&q=${encodeURIComponent(query)}&limit=${limit}`,
  )
  useRealtimeRefresh('publication', refreshSilent)
  const [last, setLast] = useState<PublicationListResponse | null>(null)
  if (data && data !== last) setLast(data)
  const list = data ?? last

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3">
        <div className="relative min-w-0 flex-1 basis-56">
          <Search size={ICON.md} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-fg-muted" aria-hidden />
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search posts" placeholder="Search posts" className={`${field} !bg-card !pl-11`} />
        </div>
        <select
          aria-label="Show"
          value={show.value}
          onChange={(e) => setParams(e.target.value ? { show: e.target.value } : {}, { replace: true })}
          className={`${field} !w-auto !bg-card`}
        >
          {SHOWS.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
        <button type="button" onClick={() => setCreating(true)} className="btn-maroon max-sm:w-full">
          <Plus size={ICON.md} aria-hidden /> New post
        </button>
      </div>

      {!list && !error && <SkeletonText lines={6} />}
      {error && !list && <ErrorState onRetry={retry} />}
      {list?.results.length === 0 && <EmptyState title={query ? 'No posts match.' : show.value === 'hidden' ? 'No hidden posts.' : 'No posts yet.'} />}
      {list && list.results.length > 0 && (
        <ul className="divide-y divide-line rounded-[24px] bg-card">
          {list.results.map((pub) => (
            <li key={pub.id} className="flex items-center gap-4 px-4 py-3 sm:px-5">
              {pub.image_url ? (
                <img src={pub.image_url} alt="" loading="lazy" className="h-14 w-14 shrink-0 rounded-2xl object-cover" />
              ) : (
                <span aria-hidden className="h-14 w-14 shrink-0 rounded-2xl bg-canvas" />
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-fg">{pub.title}</p>
                <p className="truncate text-sm text-fg-muted">
                  {[pub.publisher_name, pub.is_official ? 'Official' : pub.publisher_type === 'BRAND' ? 'Business' : 'General', timeAgo(pub.published_at)].join(', ')}
                </p>
                <p className="flex items-center gap-4 text-sm text-fg-muted">
                  <span className="inline-flex items-center gap-1">
                    <Heart size={14} aria-label="Likes" /> {pub.social.like_count}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MessageCircle size={14} aria-label="Comments" /> {pub.social.comment_count}
                  </span>
                  {pub.is_pinned && <span className="font-semibold text-fg">Pinned</span>}
                </p>
              </div>
              {pub.is_published && (
                <a
                  href={siteUrl(`/publications/${pub.slug}`)}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`Open ${pub.title} on the site`}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-fg-muted hover:bg-canvas hover:text-fg"
                >
                  <ExternalLink size={ICON.md} aria-hidden />
                </a>
              )}
              <PostMenu pub={pub} canManage onChanged={refreshSilent} />
            </li>
          ))}
        </ul>
      )}
      {list?.has_more && (
        <button type="button" onClick={() => setLimit(limit + 30)} className="btn-outline mx-auto flex !bg-card">
          Show more
        </button>
      )}

      {creating && (
        <PostComposer
          canManage
          onClose={() => setCreating(false)}
          onPosted={() => {
            setCreating(false)
            refreshSilent()
          }}
        />
      )}
    </div>
  )
}
