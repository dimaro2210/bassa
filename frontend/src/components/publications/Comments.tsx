import { Send, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ApiError, apiDelete, apiGet, apiPost } from '../../lib/api'
import { timeAgo } from '../../lib/format'
import { ICON } from '../../lib/icons'
import { applySocial, usePublicationSocial } from '../../lib/publicationSocial'
import type { NewCommentResponse, PublicationComment, PublicationCommentsResponse, PublicPublication } from '../../lib/types'
import { useAuth } from '../../lib/useAuth'
import Avatar from '../ui/Avatar'
import RichText from './RichText'
import TagTextarea from './TagTextarea'

const MAX_LENGTH = 500

/** The comment list and box. `fill` makes the list scroll inside a sheet with the box fixed below it. */
export default function Comments({ pub, inputId, fill = false }: { pub: PublicPublication; inputId: string; fill?: boolean }) {
  const { me } = useAuth()
  const { pathname } = useLocation()
  const social = usePublicationSocial(pub)
  const signedIn = me?.authenticated === true
  const base = `/publications/posts/${encodeURIComponent(pub.slug)}/comments/`

  const [comments, setComments] = useState<PublicationComment[] | null>(null)
  const [hasMore, setHasMore] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [loadFailed, setLoadFailed] = useState(false)
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Fetch again whenever the live numbers say someone added or removed a comment.
  useEffect(() => {
    const controller = new AbortController()
    apiGet<PublicationCommentsResponse>(base, controller.signal)
      .then((page) => {
        if (controller.signal.aborted) return
        const oldest = page.results.at(-1)?.id ?? 0
        setComments((prev) => {
          // Keep older ones already opened with "View older comments".
          const older = page.has_more ? (prev ?? []).filter((c) => c.id < oldest) : []
          if (older.length === 0) setHasMore(page.has_more)
          return [...page.results, ...older]
        })
        setLoadFailed(false)
      })
      .catch(() => {
        if (!controller.signal.aborted) setLoadFailed(true)
      })
    return () => controller.abort()
  }, [base, signedIn, social.last_comment_id, social.comment_count])

  async function loadOlder() {
    const last = comments?.at(-1)
    if (!last) return
    setLoadingMore(true)
    try {
      const page = await apiGet<PublicationCommentsResponse>(`${base}?before=${last.id}`)
      setComments((prev) => [...(prev ?? []), ...page.results.filter((c) => !prev?.some((p) => p.id === c.id))])
      setHasMore(page.has_more)
    } catch {
      setError('Older comments could not be loaded. Try again.')
    } finally {
      setLoadingMore(false)
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    const body = draft.trim()
    if (!body || sending) return
    setSending(true)
    setError(null)
    try {
      const result = await apiPost<NewCommentResponse>(`${base}add/`, { body })
      if (result) {
        setComments((prev) => [result.comment, ...(prev ?? []).filter((c) => c.id !== result.comment.id)])
        applySocial(result.social)
      }
      setDraft('')
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 429
          ? 'You are commenting very fast. Wait a minute and try again.'
          : 'Your comment was not posted. Try again.',
      )
    } finally {
      setSending(false)
    }
  }

  async function remove(comment: PublicationComment) {
    if (!window.confirm('Delete this comment?')) return
    setError(null)
    try {
      await apiDelete(`/publications/comments/${comment.id}/`)
      setComments((prev) => prev?.filter((c) => c.id !== comment.id) ?? null)
    } catch {
      setError('The comment was not deleted. Try again.')
    }
  }

  return (
    <div className={fill ? 'flex min-h-0 flex-1 flex-col' : 'flex flex-col-reverse gap-6'}>
      <div className={fill ? 'min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4' : undefined}>
        {comments === null && !loadFailed && <p className="text-fg-muted">Loading comments…</p>}
        {loadFailed && comments === null && (
          <p role="alert" className="text-signal">
            Comments could not be loaded. Check your connection.
          </p>
        )}
        {comments?.length === 0 && (
          <p className={fill ? 'py-10 text-center text-fg-muted' : 'text-fg-muted'}>
            No comments yet. Start the conversation.
          </p>
        )}
        <ul className="space-y-5">
          {comments?.map((comment) => (
            <li key={comment.id} className="flex gap-3">
              {comment.author_handle ? (
                <Link to={`/people/${comment.author_handle}`} tabIndex={-1} aria-hidden className="h-fit shrink-0">
                  <Avatar name={comment.author_name} photoUrl={comment.author_avatar_url} size="sm" />
                </Link>
              ) : (
                <Avatar name={comment.author_name} photoUrl={comment.author_avatar_url} size="sm" />
              )}
              <div className="min-w-0 flex-1">
                <p className="text-sm">
                  {comment.author_handle ? (
                    <Link to={`/people/${comment.author_handle}`} className="font-bold text-fg hover:underline">
                      {comment.author_name}
                    </Link>
                  ) : (
                    <span className="font-bold text-fg">{comment.author_name}</span>
                  )}{' '}
                  <span className="text-fg-muted">{comment.author_handle && `@${comment.author_handle} · `}</span>
                  <time dateTime={comment.created_at} className="text-fg-muted">
                    {timeAgo(comment.created_at)}
                  </time>
                </p>
                <p className="mt-0.5 whitespace-pre-line text-base leading-snug text-fg [overflow-wrap:anywhere]">
                  <RichText text={comment.body} mentions={comment.mentions} />
                </p>
              </div>
              {signedIn && comment.can_delete && (
                <button
                  type="button"
                  onClick={() => remove(comment)}
                  aria-label={`Delete comment by ${comment.author_name}`}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-fg-muted transition-colors hover:bg-fg/5 hover:text-signal"
                >
                  <Trash2 size={ICON.sm} aria-hidden />
                </button>
              )}
            </li>
          ))}
        </ul>
        {hasMore && (
          <button
            type="button"
            onClick={loadOlder}
            disabled={loadingMore}
            className="mt-4 min-h-11 font-semibold text-link hover:text-link-hover"
          >
            {loadingMore ? 'Loading…' : 'View older comments'}
          </button>
        )}
      </div>

      <div className={fill ? 'border-t border-line px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3' : undefined}>
        {error && (
          <p role="alert" className="mb-2 text-sm font-semibold text-signal">
            {error}
          </p>
        )}
        {signedIn ? (
          <form onSubmit={submit} className="flex items-end gap-2">
            <label htmlFor={inputId} className="sr-only">
              Add a comment
            </label>
            <TagTextarea
              side="above"
              wrapClassName="min-w-0 flex-1"
              id={inputId}
              rows={1}
              maxLength={MAX_LENGTH}
              value={draft}
              onValue={setDraft}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault()
                  e.currentTarget.form?.requestSubmit()
                }
              }}
              placeholder="Add a comment…"
              className="field-sizing-content max-h-32 min-h-11 block w-full resize-none rounded-3xl bg-canvas px-4 py-2.5 text-base text-fg outline-none ring-1 ring-line placeholder:text-fg-muted focus:ring-2 focus:ring-link"
            />
            <button
              type="submit"
              disabled={sending || !draft.trim()}
              aria-label="Post comment"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-strong text-white transition-[transform,opacity] active:scale-90 disabled:opacity-40"
            >
              <Send size={ICON.md} aria-hidden />
            </button>
          </form>
        ) : (
          me !== null && (
            <p className="text-fg-muted">
              <Link
                to={`/login?next=${encodeURIComponent(pathname)}`}
                className="inline-flex min-h-11 items-center font-bold text-link underline"
              >
                Sign in
              </Link>{' '}
              to join the conversation.
            </p>
          )
        )}
      </div>
    </div>
  )
}
