import { CheckCircle2, Megaphone, Newspaper, Palette, Plus, Sparkles, Trash2, XCircle } from 'lucide-react'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { apiDelete, apiPatch, apiPost, useApi } from '../../lib/api'
import { formatDate } from '../../lib/format'
import { ICON } from '../../lib/icons'
import { useRealtimeRefresh } from '../../lib/realtime'
import { ErrorState, SkeletonCards } from '../ui/States'

interface BlogRow {
  id: number
  title: string
  slug: string
  excerpt: string
  category_name: string
  status: string
  status_label: string
  is_sample: boolean
  published_at: string | null
  updated_at: string
}

interface AnnouncementRow {
  id: number
  title: string
  body: string
  published_at: string
  is_published: boolean
}

interface GuideRow {
  id: number
  title: string
  summary: string
  category_label: string
  status: string
  status_label: string
  is_stale: boolean
  last_verified_at: string | null
}

interface ShowcaseProjectRow {
  id: number
  title: string
  tagline: string
  builder_name: string
  category_label: string
  status: string
  status_label: string
  is_featured: boolean
}

interface ShowcaseCreativeRow {
  id: number
  full_name: string
  brand_name: string
  craft_label: string
  status: string
  status_label: string
  is_featured: boolean
}

type CreativeTab = 'blog' | 'announcements' | 'guides' | 'showcase'

const inputClass =
  'w-full rounded-xl border-2 border-line bg-card px-4 py-2.5 text-sm text-fg outline-none transition-colors focus:border-link'

export default function CreativePanel({ onChanged }: { onChanged?: () => void }) {
  const [tab, setTab] = useState<CreativeTab>('blog')

  const blog = useApi<{ categories: { id: number; name: string }[]; results: BlogRow[] }>('/control/creative/blog/')
  const announcements = useApi<{ results: AnnouncementRow[] }>('/control/creative/announcements/')
  const guides = useApi<{ categories: { value: string; label: string }[]; results: GuideRow[] }>('/control/creative/guides/')
  const showcase = useApi<{ projects: ShowcaseProjectRow[]; creatives: ShowcaseCreativeRow[] }>('/control/creative/showcase/')
  useRealtimeRefresh(['blog', 'announcement', 'showcase'], () => {
    blog.refreshSilent()
    announcements.refreshSilent()
    showcase.refreshSilent()
  })

  // Blog compose form
  const [postTitle, setPostTitle] = useState('')
  const [postExcerpt, setPostExcerpt] = useState('')
  const [postBody, setPostBody] = useState('')
  const [postCategory, setPostCategory] = useState<string>('')
  const [postAuthor, setPostAuthor] = useState('')
  const [savingPost, setSavingPost] = useState(false)

  // Announcement compose form
  const [annTitle, setAnnTitle] = useState('')
  const [annBody, setAnnBody] = useState('')
  const [savingAnn, setSavingAnn] = useState(false)

  // Guide compose form
  const [guideTitle, setGuideTitle] = useState('')
  const [guideSummary, setGuideSummary] = useState('')
  const [guideCat, setGuideCat] = useState('REGISTRATION')
  const [guideStepTitle, setGuideStepTitle] = useState('')
  const [guideStepBody, setGuideStepBody] = useState('')
  const [savingGuide, setSavingGuide] = useState(false)

  const [notice, setNotice] = useState<string | null>(null)

  async function createBlogPost(e: FormEvent) {
    e.preventDefault()
    if (!postTitle.trim() || !postExcerpt.trim() || !postBody.trim()) return
    setSavingPost(true)
    setNotice(null)
    try {
      await apiPost('/control/creative/blog/', {
        title: postTitle.trim(),
        excerpt: postExcerpt.trim(),
        body: postBody.trim(),
        category_id: postCategory ? Number(postCategory) : undefined,
        author_display: postAuthor.trim(),
        publish: true,
      })
      setPostTitle('')
      setPostExcerpt('')
      setPostBody('')
      setNotice('Blog post published to the site.')
      blog.retry()
      onChanged?.()
    } finally {
      setSavingPost(false)
    }
  }

  async function setPostStatus(id: number, status: string) {
    await apiPatch(`/control/creative/blog/${id}/`, { status })
    blog.retry()
    onChanged?.()
  }

  async function removePost(id: number) {
    await apiDelete(`/control/creative/blog/${id}/`)
    blog.retry()
    onChanged?.()
  }

  async function createAnnouncement(e: FormEvent) {
    e.preventDefault()
    if (!annTitle.trim() || !annBody.trim()) return
    setSavingAnn(true)
    setNotice(null)
    try {
      await apiPost('/control/creative/announcements/', {
        title: annTitle.trim(),
        body: annBody.trim(),
        is_published: true,
      })
      setAnnTitle('')
      setAnnBody('')
      setNotice('Announcement published to Home.')
      announcements.retry()
      onChanged?.()
    } finally {
      setSavingAnn(false)
    }
  }

  async function toggleAnnouncement(row: AnnouncementRow) {
    await apiPatch(`/control/creative/announcements/${row.id}/`, { is_published: !row.is_published })
    announcements.retry()
    onChanged?.()
  }

  async function removeAnnouncement(id: number) {
    await apiDelete(`/control/creative/announcements/${id}/`)
    announcements.retry()
    onChanged?.()
  }

  async function createGuide(e: FormEvent) {
    e.preventDefault()
    if (!guideTitle.trim() || !guideSummary.trim()) return
    setSavingGuide(true)
    setNotice(null)
    try {
      await apiPost('/control/creative/guides/', {
        title: guideTitle.trim(),
        summary: guideSummary.trim(),
        category: guideCat,
        steps: guideStepTitle.trim() && guideStepBody.trim() ? [{ title: guideStepTitle.trim(), body: guideStepBody.trim() }] : [],
        publish: true,
      })
      setGuideTitle('')
      setGuideSummary('')
      setGuideStepTitle('')
      setGuideStepBody('')
      setNotice('Portal guide created and published.')
      guides.retry()
      onChanged?.()
    } finally {
      setSavingGuide(false)
    }
  }

  async function verifyGuide(id: number) {
    await apiPatch(`/control/creative/guides/${id}/`, { mark_verified: true, status: 'PUBLISHED' })
    guides.retry()
    onChanged?.()
  }

  async function moderateProject(id: number, payload: { status?: string; is_featured?: boolean }) {
    await apiPatch(`/control/creative/showcase/projects/${id}/`, payload)
    showcase.retry()
    onChanged?.()
  }

  async function moderateCreative(id: number, payload: { status?: string; is_featured?: boolean }) {
    await apiPatch(`/control/creative/showcase/creatives/${id}/`, payload)
    showcase.retry()
    onChanged?.()
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2 rounded-2xl border border-line bg-card p-2">
        {(
          [
            { id: 'blog', label: 'Blog & Articles', icon: Newspaper },
            { id: 'announcements', label: 'Home Announcements', icon: Megaphone },
            { id: 'guides', label: 'Portal Guides', icon: Sparkles },
            { id: 'showcase', label: 'Showcase Approvals', icon: Palette },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`inline-flex min-h-11 items-center gap-2 rounded-xl px-4 text-sm font-bold transition-colors ${
              tab === item.id ? 'bg-brand-strong text-white' : 'text-fg-muted hover:bg-canvas hover:text-fg'
            }`}
          >
            <item.icon size={ICON.sm} aria-hidden />
            {item.label}
          </button>
        ))}
      </div>

      {notice && (
        <p role="status" className="rounded-xl border border-brand-strong bg-brand-strong/10 px-4 py-3 text-sm font-semibold text-success">
          {notice}
        </p>
      )}

      {tab === 'blog' && (
        <div className="grid gap-6 lg:grid-cols-[minmax(300px,0.9fr)_1.4fr]">
          <form onSubmit={createBlogPost} className="card space-y-4 p-6 self-start">
            <h3 className="text-lg font-bold text-heading">Publish New Blog Post</h3>
            <div>
              <label htmlFor="c-post-title" className="mb-1 block text-xs font-bold uppercase text-fg-muted">
                Title
              </label>
              <input id="c-post-title" required value={postTitle} onChange={(e) => setPostTitle(e.target.value)} className={inputClass} />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="c-post-cat" className="mb-1 block text-xs font-bold uppercase text-fg-muted">
                  Category
                </label>
                <select id="c-post-cat" value={postCategory} onChange={(e) => setPostCategory(e.target.value)} className={inputClass}>
                  <option value="">Default (News)</option>
                  {blog.data?.categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="c-post-author" className="mb-1 block text-xs font-bold uppercase text-fg-muted">
                  Author Byline
                </label>
                <input
                  id="c-post-author"
                  value={postAuthor}
                  onChange={(e) => setPostAuthor(e.target.value)}
                  placeholder="BASSA Editorial"
                  className={inputClass}
                />
              </div>
            </div>
            <div>
              <label htmlFor="c-post-excerpt" className="mb-1 block text-xs font-bold uppercase text-fg-muted">
                Short Excerpt
              </label>
              <input id="c-post-excerpt" required maxLength={300} value={postExcerpt} onChange={(e) => setPostExcerpt(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label htmlFor="c-post-body" className="mb-1 block text-xs font-bold uppercase text-fg-muted">
                Article Body (plain text)
              </label>
              <textarea id="c-post-body" required rows={5} value={postBody} onChange={(e) => setPostBody(e.target.value)} className={inputClass} />
            </div>
            <button type="submit" disabled={savingPost} className="btn-maroon w-full">
              <Plus size={ICON.sm} aria-hidden />
              {savingPost ? 'Publishing…' : 'Publish Post'}
            </button>
          </form>

          <div className="space-y-3">
            {blog.loading && <SkeletonCards count={3} />}
            {blog.error && <ErrorState onRetry={blog.retry} />}
            {blog.data?.results.map((post) => (
              <article key={post.id} className="card flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="eyebrow">{post.category_name}</span>
                    <span className={`rounded-full px-2.5 py-0.5 font-bold ${post.status === 'PUBLISHED' ? 'bg-brand-strong/15 text-success' : 'bg-canvas text-fg-muted'}`}>
                      {post.status_label}
                    </span>
                    {post.is_sample && <span className="rounded-full bg-canvas px-2 py-0.5 font-semibold text-link">Sample</span>}
                  </div>
                  <h4 className="mt-1 font-bold text-fg">{post.title}</h4>
                  <p className="mt-0.5 line-clamp-2 text-xs text-fg-muted">{post.excerpt}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {post.status !== 'PUBLISHED' ? (
                    <button type="button" onClick={() => setPostStatus(post.id, 'PUBLISHED')} className="btn-outline px-3 py-1.5 text-xs">
                      Publish
                    </button>
                  ) : (
                    <button type="button" onClick={() => setPostStatus(post.id, 'ARCHIVED')} className="btn-outline px-3 py-1.5 text-xs">
                      Archive
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => removePost(post.id)}
                    aria-label={`Delete ${post.title}`}
                    className="flex h-10 w-10 items-center justify-center rounded-full border border-line text-signal hover:bg-signal/10"
                  >
                    <Trash2 size={15} aria-hidden />
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      {tab === 'announcements' && (
        <div className="grid gap-6 lg:grid-cols-[minmax(300px,0.9fr)_1.4fr]">
          <form onSubmit={createAnnouncement} className="card space-y-4 p-6 self-start">
            <h3 className="text-lg font-bold text-heading">Post Home Announcement</h3>
            <div>
              <label htmlFor="c-ann-title" className="mb-1 block text-xs font-bold uppercase text-fg-muted">
                Headline
              </label>
              <input id="c-ann-title" required value={annTitle} onChange={(e) => setAnnTitle(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label htmlFor="c-ann-body" className="mb-1 block text-xs font-bold uppercase text-fg-muted">
                Details
              </label>
              <textarea id="c-ann-body" required rows={5} value={annBody} onChange={(e) => setAnnBody(e.target.value)} className={inputClass} />
            </div>
            <button type="submit" disabled={savingAnn} className="btn-maroon w-full">
              <Megaphone size={ICON.sm} aria-hidden />
              {savingAnn ? 'Posting…' : 'Publish Announcement'}
            </button>
          </form>

          <div className="space-y-3">
            {announcements.loading && <SkeletonCards count={3} />}
            {announcements.error && <ErrorState onRetry={announcements.retry} />}
            {announcements.data?.results.map((ann) => (
              <article key={ann.id} className="card flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="text-xs text-fg-muted">{formatDate(ann.published_at)}</p>
                  <h4 className="font-bold text-fg">{ann.title}</h4>
                  <p className="mt-1 line-clamp-2 text-xs text-fg-muted">{ann.body}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button type="button" onClick={() => toggleAnnouncement(ann)} className="btn-outline px-3 py-1.5 text-xs">
                    {ann.is_published ? 'Hide' : 'Publish'}
                  </button>
                  <button
                    type="button"
                    onClick={() => removeAnnouncement(ann.id)}
                    aria-label={`Delete ${ann.title}`}
                    className="flex h-10 w-10 items-center justify-center rounded-full border border-line text-signal hover:bg-signal/10"
                  >
                    <Trash2 size={15} aria-hidden />
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      {tab === 'guides' && (
        <div className="grid gap-6 lg:grid-cols-[minmax(300px,0.9fr)_1.4fr]">
          <form onSubmit={createGuide} className="card space-y-4 p-6 self-start">
            <h3 className="text-lg font-bold text-heading">Add Portal Guide</h3>
            <div>
              <label htmlFor="c-guide-title" className="mb-1 block text-xs font-bold uppercase text-fg-muted">
                Guide Title
              </label>
              <input id="c-guide-title" required value={guideTitle} onChange={(e) => setGuideTitle(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label htmlFor="c-guide-cat" className="mb-1 block text-xs font-bold uppercase text-fg-muted">
                Topic
              </label>
              <select id="c-guide-cat" value={guideCat} onChange={(e) => setGuideCat(e.target.value)} className={inputClass}>
                {(guides.data?.categories ?? [{ value: 'REGISTRATION', label: 'Registration' }]).map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="c-guide-sum" className="mb-1 block text-xs font-bold uppercase text-fg-muted">
                Summary
              </label>
              <textarea id="c-guide-sum" required rows={2} value={guideSummary} onChange={(e) => setGuideSummary(e.target.value)} className={inputClass} />
            </div>
            <div className="rounded-xl border border-line bg-canvas p-3 space-y-2">
              <p className="text-xs font-bold uppercase text-fg-muted">Initial Step (optional)</p>
              <input
                value={guideStepTitle}
                onChange={(e) => setGuideStepTitle(e.target.value)}
                placeholder="Step 1 title"
                className={inputClass}
              />
              <textarea
                rows={2}
                value={guideStepBody}
                onChange={(e) => setGuideStepBody(e.target.value)}
                placeholder="Step 1 instructions"
                className={inputClass}
              />
            </div>
            <button type="submit" disabled={savingGuide} className="btn-maroon w-full">
              <Plus size={ICON.sm} aria-hidden />
              {savingGuide ? 'Saving…' : 'Create & Publish Guide'}
            </button>
          </form>

          <div className="space-y-3">
            {guides.loading && <SkeletonCards count={3} />}
            {guides.error && <ErrorState onRetry={guides.retry} />}
            {guides.data?.results.map((g) => (
              <article key={g.id} className="card flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="flex flex-wrap gap-2 text-xs">
                    <span className="eyebrow">{g.category_label}</span>
                    <span className="rounded-full bg-canvas px-2.5 py-0.5 font-bold text-fg-muted">{g.status_label}</span>
                    {g.is_stale && <span className="rounded-full bg-signal/15 px-2.5 py-0.5 font-bold text-signal">Needs re-check</span>}
                  </div>
                  <h4 className="mt-1 font-bold text-fg">{g.title}</h4>
                  <p className="mt-0.5 text-xs text-fg-muted">{g.summary}</p>
                </div>
                <button type="button" onClick={() => verifyGuide(g.id)} className="btn-outline shrink-0 px-3 py-1.5 text-xs">
                  <CheckCircle2 size={14} aria-hidden />
                  Verify &amp; Publish
                </button>
              </article>
            ))}
          </div>
        </div>
      )}

      {tab === 'showcase' && (
        <div className="space-y-8">
          {showcase.loading && <SkeletonCards count={3} />}
          {showcase.error && <ErrorState onRetry={showcase.retry} />}
          {showcase.data && (
            <>
              <section className="space-y-3">
                <h3 className="text-lg font-bold text-heading">Student Apps &amp; Projects Queue</h3>
                {showcase.data.projects.map((p) => (
                  <article key={p.id} className="card flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <div className="flex flex-wrap gap-2 text-xs">
                        <span className="eyebrow">{p.category_label}</span>
                        <span className="rounded-full bg-canvas px-2.5 py-0.5 font-bold text-fg-muted">{p.status_label}</span>
                        {p.is_featured && <span className="rounded-full bg-brand-strong/15 px-2.5 py-0.5 font-bold text-success">Featured</span>}
                      </div>
                      <h4 className="mt-1 font-bold text-fg">{p.title}</h4>
                      <p className="text-xs text-fg-muted">By {p.builder_name} · {p.tagline}</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button type="button" onClick={() => moderateProject(p.id, { status: 'APPROVED' })} className="btn-outline px-3 py-1.5 text-xs">
                        <CheckCircle2 size={14} aria-hidden /> Approve
                      </button>
                      <button type="button" onClick={() => moderateProject(p.id, { is_featured: !p.is_featured })} className="btn-outline px-3 py-1.5 text-xs">
                        {p.is_featured ? 'Unfeature' : 'Feature'}
                      </button>
                      <button type="button" onClick={() => moderateProject(p.id, { status: 'REJECTED', is_featured: false })} className="btn-outline px-3 py-1.5 text-xs text-signal">
                        <XCircle size={14} aria-hidden /> Reject
                      </button>
                    </div>
                  </article>
                ))}
              </section>

              <section className="space-y-3">
                <h3 className="text-lg font-bold text-heading">Meet Creatives Queue</h3>
                {showcase.data.creatives.map((c) => (
                  <article key={c.id} className="card flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <div className="flex flex-wrap gap-2 text-xs">
                        <span className="eyebrow">{c.craft_label}</span>
                        <span className="rounded-full bg-canvas px-2.5 py-0.5 font-bold text-fg-muted">{c.status_label}</span>
                        {c.is_featured && <span className="rounded-full bg-brand-strong/15 px-2.5 py-0.5 font-bold text-success">Featured</span>}
                      </div>
                      <h4 className="mt-1 font-bold text-fg">{c.brand_name || c.full_name}</h4>
                      <p className="text-xs text-fg-muted">{c.full_name}</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button type="button" onClick={() => moderateCreative(c.id, { status: 'APPROVED' })} className="btn-outline px-3 py-1.5 text-xs">
                        <CheckCircle2 size={14} aria-hidden /> Approve
                      </button>
                      <button type="button" onClick={() => moderateCreative(c.id, { is_featured: !c.is_featured })} className="btn-outline px-3 py-1.5 text-xs">
                        {c.is_featured ? 'Unfeature' : 'Feature'}
                      </button>
                      <button type="button" onClick={() => moderateCreative(c.id, { status: 'REJECTED', is_featured: false })} className="btn-outline px-3 py-1.5 text-xs text-signal">
                        <XCircle size={14} aria-hidden /> Reject
                      </button>
                    </div>
                  </article>
                ))}
              </section>
            </>
          )}
        </div>
      )}
    </div>
  )
}
