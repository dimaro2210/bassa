import { BadgeCheck, Bookmark, Check, Ellipsis, Flag, Grid3x3, ImagePlus, LifeBuoy, LogOut, RotateCcw, Settings, Share2, ShieldCheck, SquarePen } from 'lucide-react'
import { useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import FollowButton from '../components/publications/FollowButton'
import PeopleSheet from '../components/publications/PeopleSheet'
import PostTile from '../components/publications/PostTile'
import ReportSheet from '../components/publications/ReportSheet'
import Sheet from '../components/publications/Sheet'
import Avatar from '../components/ui/Avatar'
import MenuItem from '../components/ui/MenuItem'
import { ErrorState, SkeletonText } from '../components/ui/States'
import { ApiError, apiPatchForm, useApi } from '../lib/api'
import { formatCount } from '../lib/format'
import { ICON } from '../lib/icons'
import { useRealtimeRefresh } from '../lib/realtime'
import { shrinkPhoto } from '../lib/shrinkPhoto'
import { shareLink } from '../lib/share'
import type { PersonProfile as Person, PublicationListResponse } from '../lib/types'
import { adminRole } from '../lib/adminRole'
import { adminUrl } from '../lib/adminSite'
import { useAuth } from '../lib/useAuth'
import NotFound from './NotFound'

const PAGE = 30
const DEFAULT_COVER = '/images/campus.webp'
const iconButton = 'flex h-11 w-11 items-center justify-center rounded-full text-fg transition-colors hover:bg-fg/5'
const quiet =
  'inline-flex min-h-11 flex-1 items-center justify-center rounded-xl bg-fg/10 px-4 font-bold text-fg transition-colors hover:bg-fg/15 sm:flex-none'

/** Someone's page: photo, numbers, bio and posts. Contact details are never here; your own are in /settings. */
export default function PersonProfile() {
  const { handle = '' } = useParams()
  const [limit, setLimit] = useState(PAGE)
  const [saved, setSaved] = useState(false)
  const [list, setList] = useState<'followers' | 'following' | null>(null)
  const [copied, setCopied] = useState(false)
  const { me, refreshMe, logout } = useAuth()
  const navigate = useNavigate()
  const [menu, setMenu] = useState(false)
  const [reporting, setReporting] = useState(false)
  const coverRef = useRef<HTMLInputElement>(null)
  const [cover, setCover] = useState<'saving' | string | null>(null)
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

  async function changeCover(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    const form = new FormData()
    form.append('cover_image', await shrinkPhoto(file))
    await saveCover(form)
  }

  async function saveCover(form: FormData) {
    setCover('saving')
    try {
      await apiPatchForm('/auth/profile/', form)
      person.refreshSilent()
      void refreshMe()
      setCover(null)
    } catch (error) {
      setCover(error instanceof ApiError ? error.message : 'The cover was not saved. Check your connection.')
    }
  }

  async function signOut() {
    setMenu(false)
    try {
      await logout()
      navigate('/', { replace: true })
    } catch {
      setCover('You are still signed in. Check your connection and try again.')
    }
  }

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
    // The cover reaches the top of the screen, behind the floating phone header.
    <div className="mx-auto -mt-20 max-w-[935px] sm:-mt-24 md:mt-0">
      <div className="relative h-60 bg-brand-strong sm:h-72">
        <img src={data.cover_url ?? DEFAULT_COVER} alt="" className="h-full w-full object-cover" />
        <div aria-hidden className="absolute inset-0 bg-linear-to-b from-black/35 via-transparent to-black/25" />
        {cover === 'saving' && (
          <p role="status" className="absolute inset-0 flex items-center justify-center font-semibold text-white">
            Saving cover…
          </p>
        )}
      </div>
      <header className="relative -mt-6 rounded-t-3xl bg-canvas px-4 pb-5">
        <div className="flex items-end justify-between gap-3">
          <div className="-mt-10 shrink-0 rounded-full bg-canvas p-1 sm:-mt-16">
            <Avatar name={data.name} photoUrl={data.avatar_url} size="profile" zoomable />
          </div>
          <div className="grid max-w-sm flex-1 grid-cols-3 pt-3 text-center">
            <p className="flex min-h-11 flex-col justify-center">{number(data.post_count, data.post_count === 1 ? 'post' : 'posts')}</p>
            <button type="button" onClick={() => setList('followers')} className="min-h-11 rounded-xl hover:bg-fg/5">
              {number(data.follower_count, data.follower_count === 1 ? 'follower' : 'followers')}
            </button>
            <button type="button" onClick={() => setList('following')} className="min-h-11 rounded-xl hover:bg-fg/5">
              {number(data.following_count, 'following')}
            </button>
          </div>
        </div>
        {cover && cover !== 'saving' && (
          <p role="alert" className="mt-2 text-sm font-semibold text-signal">
            {cover}
          </p>
        )}

        <div className="mt-3 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="flex items-center gap-1.5 text-xl font-bold text-heading [overflow-wrap:anywhere]">
              {data.name}
              {data.is_official && <BadgeCheck size={ICON.md} aria-label="Official" className="shrink-0 text-link" />}
            </h1>
            <p className="truncate text-fg-muted">@{data.handle}</p>
          </div>
          <div className="-mr-2 flex shrink-0">
            {data.is_me && (
              <Link to="/settings/profile" aria-label="Edit profile" title="Edit profile" className={iconButton}>
                <SquarePen size={ICON.md} aria-hidden />
              </Link>
            )}
            <button type="button" onClick={share} aria-label="Share profile" title="Share profile" className={iconButton}>
              {copied ? <Check size={ICON.md} aria-hidden className="text-success" /> : <Share2 size={ICON.md} aria-hidden />}
              <span role="status" className="sr-only">
                {copied ? 'Link copied' : ''}
              </span>
            </button>
            {!data.is_official && (
              <button type="button" onClick={() => setMenu(true)} aria-haspopup="dialog" aria-label="Menu" title="Menu" className={iconButton}>
                <Ellipsis size={ICON.lg} aria-hidden />
              </button>
            )}
          </div>
        </div>

        {about && <p className="mt-2 text-fg">{about}</p>}
        {data.bio && <p className="mt-1 max-w-prose whitespace-pre-line text-fg [overflow-wrap:anywhere]">{data.bio}</p>}

        {!data.is_me && (
          <FollowButton
            handle={data.handle}
            name={data.name}
            following={data.is_following}
            followsMe={data.follows_me}
            source={data}
            className="mt-4 w-full sm:w-auto sm:px-10"
            onChanged={person.refreshSilent}
          />
        )}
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
              <PostTile
                pub={pub}
                onChanged={() => {
                  posts.refreshSilent()
                  person.refreshSilent()
                }}
              />
            </li>
          ))}
        </ul>
      )}
      {shown?.has_more && (
        <button type="button" onClick={() => setLimit(limit + PAGE)} className={`${quiet} mx-auto my-6 flex`}>
          Show more
        </button>
      )}

      {data.is_me && (
        <input ref={coverRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={changeCover} aria-label="New cover picture" className="hidden" />
      )}
      {reporting && <ReportSheet handle={data.handle} name={data.name} onClose={() => setReporting(false)} />}
      {menu && (
        <Sheet side title="Menu" onClose={() => setMenu(false)}>
          <ul className="flex-1 overflow-y-auto p-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            {!data.is_me && (
              <MenuItem
                icon={Flag}
                onClick={() => {
                  setMenu(false)
                  setReporting(true)
                }}
              >
                Report account
              </MenuItem>
            )}
            {data.is_me && (
              <>
            {me?.authenticated && me.can_open_control && (
              <MenuItem icon={ShieldCheck} href={adminUrl}>
                Switch to {adminRole(me)}
              </MenuItem>
            )}
            <MenuItem icon={Settings} to="/settings">
              Settings
            </MenuItem>
            <MenuItem icon={LifeBuoy} to="/help">
              Help and support
            </MenuItem>
            <MenuItem
              icon={ImagePlus}
              onClick={() => {
                coverRef.current?.click()
                setMenu(false)
              }}
            >
              Change cover
            </MenuItem>
            {data.cover_url && (
              <MenuItem
                icon={RotateCcw}
                onClick={() => {
                  setMenu(false)
                  const form = new FormData()
                  form.append('remove_cover', 'true')
                  void saveCover(form)
                }}
              >
                Use the default cover
              </MenuItem>
            )}
            <MenuItem icon={LogOut} onClick={() => void signOut()}>
              Log out
            </MenuItem>
              </>
            )}
          </ul>
        </Sheet>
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
