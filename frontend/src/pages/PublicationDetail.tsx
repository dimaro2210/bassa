import { ArrowLeft, BadgeCheck, ExternalLink } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import Comments from '../components/publications/Comments'
import FollowButton from '../components/publications/FollowButton'
import PhotoGrid from '../components/publications/PhotoGrid'
import PostActions from '../components/publications/PostActions'
import PostMenu from '../components/publications/PostMenu'
import PostViewer from '../components/publications/PostViewer'
import RichText from '../components/publications/RichText'
import Avatar from '../components/ui/Avatar'
import PublicationCard from '../components/ui/PublicationCard'
import SectionHeading from '../components/ui/SectionHeading'
import { ErrorState, SkeletonText } from '../components/ui/States'
import { ApiError, useApi } from '../lib/api'
import { formatDate } from '../lib/format'
import { useOpened } from '../lib/seenPosts'
import { ICON } from '../lib/icons'
import { usePostViewer } from '../lib/postViewer'
import { useRealtimeRefresh } from '../lib/realtime'
import type { PublicationDetailResponse } from '../lib/types'
import NotFound from './NotFound'

/** The full page for one publication: whole poster or video, all the text, and more notices. */
export default function PublicationDetail() {
  const { slug = '' } = useParams()
  const navigate = useNavigate()
  const { data, error, loading, retry, refreshSilent } = useApi<PublicationDetailResponse>(
    `/publications/posts/${encodeURIComponent(slug)}/`,
  )
  useOpened(data)
  useRealtimeRefresh('publication', refreshSilent)
  const viewer = usePostViewer(data?.id ?? 0)

  if (error instanceof ApiError && error.status === 404) return <NotFound />

  // The box when signed in, otherwise the heading above "Sign in".
  function focusComments() {
    const target = document.getElementById('comment-box') ?? document.getElementById('comments')
    target?.focus({ preventScroll: true })
    target?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }

  const hasMedia = Boolean(data?.video_url || data?.image_url)

  return (
    <>
      <div className="mx-auto max-w-[1100px] px-4 pb-10 pt-2 sm:px-6 sm:pt-6">
        <Link
          to="/publications"
          className="max-md:hidden mb-4 inline-flex min-h-11 items-center gap-2 font-semibold text-link hover:text-link-hover"
        >
          <ArrowLeft size={ICON.md} aria-hidden /> All posts
        </Link>

        {loading && <SkeletonText lines={8} />}
        {error && <ErrorState onRetry={retry} />}

        {data && (
          <article className={`grid gap-6 lg:gap-12 ${hasMedia ? 'lg:grid-cols-2' : 'mx-auto max-w-[640px]'}`}>
            {hasMedia && (
              <div className="lg:sticky lg:top-6 lg:self-start">
                {data.video_url ? (
                  <video
                    src={data.video_url}
                    poster={data.image_url ?? undefined}
                    controls
                    playsInline
                    preload="metadata"
                    className="w-full rounded-card bg-black shadow-card"
                  />
                ) : data.images.length > 1 ? (
                  <div className="overflow-hidden rounded-card shadow-card">
                    <PhotoGrid images={data.images} grid={data.grid} onOpen={viewer.show} />
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => viewer.show()}
                    aria-label={`Open full screen: ${data.title}`}
                    className="block w-full overflow-hidden rounded-card shadow-card"
                  >
                    <img src={data.image_url!} alt="" className="h-auto w-full" />
                  </button>
                )}
              </div>
            )}

            <div className="min-w-0 max-w-prose">
              <div className="flex items-center gap-3">
                {data.author_handle ? (
                  <Link to={`/people/${data.author_handle}`} tabIndex={-1} aria-hidden className="shrink-0">
                    <Avatar name={data.publisher_name} photoUrl={data.author_avatar_url} size="sm" />
                  </Link>
                ) : (
                  <Avatar name={data.publisher_name} photoUrl={data.author_avatar_url} size="sm" />
                )}
                <div className="min-w-0 flex-1 leading-tight">
                  <p className="flex items-center gap-1 font-bold text-fg">
                    {data.author_handle ? (
                      <Link to={`/people/${data.author_handle}`} className="truncate hover:underline">
                        {data.publisher_name}
                      </Link>
                    ) : (
                      <span className="truncate">{data.publisher_name}</span>
                    )}
                    {data.is_official && (
                      <BadgeCheck size={ICON.sm} aria-label="Official" className="shrink-0 text-link" />
                    )}
                  </p>
                  <p className="truncate text-sm text-fg-muted">
                    {data.author_handle && `@${data.author_handle} · `}
                    <time dateTime={data.published_at}>{formatDate(data.published_at)}</time>
                    {data.location && ` · ${data.location}`}
                  </p>
                </div>
                {data.author_handle && !data.is_mine && (
                  <FollowButton handle={data.author_handle} name={data.publisher_name} following={data.author_followed} source={data} text />
                )}
                <PostMenu
                  pub={data}
                  canManage={data.can_manage}
                  onChanged={(deleted) => (deleted ? navigate('/publications', { replace: true }) : refreshSilent())}
                />
              </div>
              <h1
                className={
                  data.auto_title
                    ? 'sr-only'
                    : 'mt-5 text-2xl font-bold leading-tight text-heading [overflow-wrap:anywhere] sm:text-3xl'
                }
              >
                {data.title}
              </h1>
              {data.summary && (
                <div className="mt-4 whitespace-pre-line text-lg leading-relaxed text-fg [overflow-wrap:anywhere]">
                  <RichText text={data.summary} mentions={data.mentions} />
                </div>
              )}
              {data.external_link && (
                <a href={data.external_link} target="_blank" rel="noreferrer" className="btn-maroon mt-8">
                  Open Link
                  <ExternalLink size={ICON.sm} aria-hidden />
                </a>
              )}
              <div className="mt-6 border-t border-line pt-3">
                <PostActions pub={data} onComment={focusComments} />
              </div>
              <section aria-labelledby="comments" className="mt-6">
                <h2 id="comments" tabIndex={-1} className="mb-4 text-xl font-bold text-heading outline-none">
                  Comments
                </h2>
                <Comments key={data.id} pub={data} inputId="comment-box" />
              </section>
            </div>
          </article>
        )}
      </div>

      {data && data.more.length > 0 && (
        <section aria-labelledby="more-publications" className="bg-sunken px-4 py-12 sm:px-8 sm:py-16">
          <div className="mx-auto max-w-[1100px]">
            <SectionHeading id="more-publications" title="More Posts" align="left" />
            <ul className="grid items-start gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {data.more.map((pub) => (
                <li key={pub.id} className="rounded-card">
                  <PublicationCard pub={pub} headingLevel="h3" />
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {data && viewer.open && <PostViewer pub={data} photo={viewer.photo} onClose={viewer.close} />}
    </>
  )
}
