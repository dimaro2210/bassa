import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useApi } from '../../lib/api'
import { formatDate } from '../../lib/format'
import { useRealtimeRefresh } from '../../lib/realtime'
import type { ProfileSummaryResponse } from '../../lib/types'
import { ErrorState, SkeletonText } from '../ui/States'

function useSummary() {
  const summary = useApi<ProfileSummaryResponse>('/auth/profile/')
  useRealtimeRefresh(['voice', 'blog', 'election', 'showcase'], summary.refreshSilent)
  return summary
}

function Group({ title, link, empty, children }: { title: string; link: { to: string; label: string }; empty: string | null; children: ReactNode }) {
  return (
    <section>
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-lg font-bold text-heading">{title}</h3>
        <Link to={link.to} className="inline-flex min-h-11 items-center font-semibold text-link hover:underline">
          {link.label}
        </Link>
      </div>
      {empty ? <p className="text-fg-muted">{empty}</p> : <ul className="divide-y divide-line">{children}</ul>}
    </section>
  )
}

function Row({ title, note, status }: { title: ReactNode; note: string; status: string }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <p className="font-semibold text-fg [overflow-wrap:anywhere]">{title}</p>
        <p className="text-sm text-fg-muted">{note}</p>
      </div>
      <p className="shrink-0 text-sm font-semibold text-fg-muted">{status}</p>
    </div>
  )
}

/** What this person sent to Student Voice, with the replies, and their blog posts. */
export function MyVoice() {
  const { data, error, retry } = useSummary()
  if (error && !data) return <ErrorState onRetry={retry} />
  if (!data) return <SkeletonText lines={6} />
  return (
    <div className="space-y-8">
      <Group
        title="Student Voice"
        link={{ to: '/voice', label: 'Send another' }}
        empty={data.voice_posts.length === 0 ? 'Nothing sent while signed in. Anonymous messages are never listed here.' : null}
      >
        {data.voice_posts.map((post) => (
          <li key={post.id} className="space-y-3 py-4">
            <Row title={post.category_label} note={`${post.tracking_id}, ${formatDate(post.created_at)}`} status={post.status_label} />
            <p className="whitespace-pre-line text-fg [overflow-wrap:anywhere]">{post.message}</p>
            {post.image_url && <img src={post.image_url} alt="What you attached" loading="lazy" className="max-h-60 rounded-2xl object-cover" />}
            {post.public_response && (
              <div className="rounded-2xl bg-canvas p-4">
                <p className="text-sm font-semibold text-fg-muted">Reply from BASSA</p>
                <p className="mt-1 text-fg">{post.public_response}</p>
              </div>
            )}
            {post.blog_slug && (
              <Link to={`/blog/${post.blog_slug}`} className="inline-flex min-h-11 items-center font-semibold text-link hover:underline">
                See it on the blog
              </Link>
            )}
          </li>
        ))}
      </Group>
      <Group title="Blog posts" link={{ to: '/blog', label: 'Open the blog' }} empty={data.blog_posts.length === 0 ? 'No blog posts yet.' : null}>
        {data.blog_posts.map((post) => (
          <li key={post.id} className="py-4">
            <Row
              title={
                <Link to={`/blog/${post.slug}`} className="hover:underline">
                  {post.title}
                </Link>
              }
              note={post.category_name}
              status={post.status_label}
            />
          </li>
        ))}
      </Group>
    </div>
  )
}

/** Votes cast, nominations and showcase entries. */
export function MyActivity() {
  const { data, error, retry } = useSummary()
  if (error && !data) return <ErrorState onRetry={retry} />
  if (!data) return <SkeletonText lines={6} />
  const votes = data.summary.votes_cast
  const entries = [
    ...data.projects.map((p) => ({ id: `p${p.id}`, title: p.title, note: `App, ${p.category_label}`, status: p.status_label })),
    ...data.creatives.map((c) => ({ id: `c${c.id}`, title: c.brand_name, note: `Creative, ${c.craft_label}`, status: c.status_label })),
  ]
  return (
    <div className="space-y-8">
      <Group title="Voting" link={{ to: '/voting', label: 'Open voting' }} empty={null}>
        <li className="pb-3 text-fg">
          {votes === 0 ? 'You have not voted yet.' : votes === 1 ? 'You have cast 1 vote.' : `You have cast ${votes} votes.`}
        </li>
        {data.applications.map((a) => (
          <li key={a.id} className="py-4">
            <Row title={`Candidate for ${a.position_title}`} note={`${a.election_title}. Payment: ${a.payment_status.toLowerCase()}`} status={a.screening_status} />
          </li>
        ))}
      </Group>
      <Group title="Apps and creatives" link={{ to: '/showcase', label: 'Open apps' }} empty={entries.length === 0 ? 'Nothing submitted yet.' : null}>
        {entries.map((entry) => (
          <li key={entry.id} className="py-4">
            <Row title={entry.title} note={entry.note} status={entry.status} />
          </li>
        ))}
      </Group>
    </div>
  )
}
