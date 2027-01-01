import { Bookmark, EyeOff, ImagePlus, Search } from 'lucide-react'
import { useCallback, useDeferredValue, useEffect, useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import PostComposer from '../components/publications/PostComposer'
import Avatar from '../components/ui/Avatar'
import PublicationCard from '../components/ui/PublicationCard'
import { EmptyState, ErrorState, SkeletonCards } from '../components/ui/States'
import { useApi } from '../lib/api'
import { ICON } from '../lib/icons'
import { useRealtimeRefresh } from '../lib/realtime'
import type { PublicationListResponse, PublicPublication } from '../lib/types'
import { useAuth } from '../lib/useAuth'
import { usePublicationNotifications } from '../lib/usePublicationNotifications'

type Tab = 'all' | 'following' | 'official' | 'business' | 'general' | 'mine' | 'saved' | 'hidden'

const TAB_QUERY: Record<Tab, string> = {
  all: '',
  following: 'view=following',
  official: 'type=OFFICIAL',
  business: 'type=BRAND',
  general: 'type=STUDENT',
  mine: 'view=mine',
  saved: 'view=saved',
  hidden: 'view=hidden',
}

const EMPTY: Record<Tab, string> = {
  all: 'No posts yet. Be the first.',
  following: 'Follow people to see their posts here.',
  official: 'No official information yet.',
  business: 'No business posts yet.',
  general: 'No general posts yet.',
  mine: 'You have not posted yet.',
  saved: 'Nothing saved yet. Tap the bookmark on a post to keep it.',
  hidden: 'No hidden posts.',
}

const PAGE = 15

/** The faculty's social feed. */
export default function Publications() {
  const { me } = useAuth()
  const [params, setParams] = useSearchParams()
  const highlightSlug = params.get('highlight') ?? ''
  const { markAllRead, prependPublication } = usePublicationNotifications()

  const [tab, setTab] = useState<Tab>('all')
  const [search, setSearch] = useState('')
  const query = useDeferredValue(search.trim())
  const [limit, setLimit] = useState(PAGE)
  const [composing, setComposing] = useState(false)

  // Opened from a #tag or an @name: only those posts.
  const tag = params.get('tag')
  const by = params.get('by')
  const only = tag ? `tag=${encodeURIComponent(tag)}` : by ? `by=${encodeURIComponent(by)}` : ''
  const feed = `${only || TAB_QUERY[tab]}&q=${encodeURIComponent(query)}`
  const { data, error, loading, retry, refreshSilent } = useApi<PublicationListResponse>(
    `/publications/?${feed}&limit=${limit}`,
  )
  useRealtimeRefresh('publication', refreshSilent)

  // While a longer page loads, keep showing the posts already on screen.
  const [previous, setPrevious] = useState<{ feed: string; data: PublicationListResponse } | null>(null)
  if (data && previous?.data !== data) setPrevious({ feed, data })
  const shown = data ?? (previous?.feed === feed ? previous.data : null)
  const hasMore = shown?.has_more ?? false

  useEffect(() => {
    if (data && data.results.length > 0) markAllRead()
  }, [data, markAllRead])

  const watchEnd = useCallback(
    (node: HTMLElement | null) => {
      if (!node) return
      const observer = new IntersectionObserver(
        ([entry]) => {
          if (entry.isIntersecting && data?.has_more) setLimit((n) => n + PAGE)
        },
        { rootMargin: '800px' },
      )
      observer.observe(node)
      return () => observer.disconnect()
    },
    [data],
  )

  function openTab(next: Tab) {
    if (only) setParams({})
    setTab(next)
    setLimit(PAGE)
  }

  function posted(pub: PublicPublication) {
    if (pub.is_official) prependPublication(pub)
    setComposing(false)
    setSearch('')
    openTab('all')
    refreshSilent()
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  // A new tag or person starts from the top.
  useEffect(() => {
    if (!only) return
    setLimit(PAGE)
    setSearch('')
    window.scrollTo(0, 0)
  }, [only])

  // Links shared before each notice had its own page.
  if (highlightSlug) return <Navigate to={`/publications/${encodeURIComponent(highlightSlug)}`} replace />

  const tabs: { value: Tab; label: string; icon?: typeof Bookmark }[] = [
    { value: 'all', label: 'All' },
    ...(me?.authenticated ? [{ value: 'following' as const, label: 'Following' }] : []),
    { value: 'official', label: 'Official' },
    { value: 'business', label: 'Business' },
    { value: 'general', label: 'General' },
    ...(me?.authenticated
      ? [
          { value: 'mine' as const, label: 'My posts' },
          { value: 'saved' as const, label: 'Saved', icon: Bookmark },
        ]
      : []),
    ...(shown?.can_manage ? [{ value: 'hidden' as const, label: 'Hidden', icon: EyeOff }] : []),
  ]

  return (
    <div className="mx-auto sm:max-w-[470px] sm:pt-4">
      <h1 className="sr-only">Public Information</h1>

      <section aria-label="Filter public information" className="space-y-3 px-4 pt-2 sm:px-0">
        <div className="flex items-center gap-2 rounded-full bg-card pl-4 shadow-card focus-within:ring-2 focus-within:ring-link">
          <Search size={ICON.md} className="shrink-0 text-fg-muted" aria-hidden />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setLimit(PAGE)
            }}
            aria-label="Search posts"
            placeholder="Search posts"
            className="min-h-11 w-full min-w-0 bg-transparent pr-4 text-base text-fg outline-none placeholder:text-fg-muted"
          />
        </div>
        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          {tabs.map(({ value, label, icon: Icon }) => (
            <button
              key={value}
              type="button"
              aria-pressed={!only && tab === value}
              onClick={() => openTab(value)}
              className={`inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-bold transition-colors ${
                !only && tab === value ? 'bg-brand-strong text-white' : 'bg-card text-fg-muted shadow-card hover:text-fg'
              }`}
            >
              {Icon && <Icon size={ICON.sm} aria-hidden />}
              {label}
            </button>
          ))}
        </div>
      </section>

      {only && (
        <div className="flex items-center justify-between gap-3 px-4 pt-4 sm:px-0">
          <h2 className="min-w-0 truncate text-2xl font-bold text-heading">{tag ? `#${tag}` : `@${by}`}</h2>
          <button
            type="button"
            onClick={() => setParams({})}
            className="min-h-11 shrink-0 rounded-full px-4 font-semibold text-link hover:bg-link/10"
          >
            Show all posts
          </button>
        </div>
      )}

      <div className="px-4 py-4 sm:px-0">
        {me?.authenticated ? (
          <button
            type="button"
            onClick={() => setComposing(true)}
            className="flex w-full items-center gap-3 rounded-card bg-card p-3 text-left text-fg-muted shadow-card transition-colors hover:text-fg"
          >
            <Avatar name={me.name} photoUrl={me.avatar_url ?? null} size="sm" />
            <span className="min-w-0 flex-1 truncate">What's happening? Write a post</span>
            <ImagePlus size={ICON.lg} className="mr-1 shrink-0 text-link" aria-hidden />
          </button>
        ) : (
          me && (
            <p className="rounded-card bg-card px-4 py-2 text-fg-muted shadow-card">
              <Link to="/login?next=%2Fpublications" className="inline-flex min-h-11 items-center font-bold text-link underline">
                Sign in
              </Link>{' '}
              to post, like and comment.
            </p>
          )
        )}
      </div>

      {loading && !shown && (
        <div className="px-4 sm:px-0">
          <SkeletonCards count={2} />
        </div>
      )}
      {error && !shown && <ErrorState onRetry={retry} />}
      {shown?.results.length === 0 && <EmptyState title={query ? 'No posts match your search.' : only ? 'No posts here yet.' : EMPTY[tab]} />}

      {shown && shown.results.length > 0 && (
        <ul className="space-y-4 sm:space-y-6">
          {shown.results.map((pub) => (
            <li key={pub.id} className="sm:rounded-card">
              <PublicationCard pub={pub} canManage={shown.can_manage} onChanged={refreshSilent} />
            </li>
          ))}
        </ul>
      )}
      {hasMore && (
        <p ref={watchEnd} className="py-8 text-center text-fg-muted">
          Loading more…
        </p>
      )}

      {composing && (
        <PostComposer canManage={shown?.can_manage ?? false} onClose={() => setComposing(false)} onPosted={posted} />
      )}
    </div>
  )
}
