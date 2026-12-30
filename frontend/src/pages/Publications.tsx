import {
  BellRing,
  ExternalLink,
  FileImage,
  Film,
  Maximize2,
  Pin,
  Plus,
  Search,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import ImageLightbox from '../components/ui/ImageLightbox'
import PageHero from '../components/ui/PageHero'
import ShareButton from '../components/ui/ShareButton'
import { EmptyState, ErrorState, SkeletonCards } from '../components/ui/States'
import { ApiError, apiPostForm, useApi } from '../lib/api'
import { formatDate } from '../lib/format'
import { ICON } from '../lib/icons'
import { useRealtimeRefresh } from '../lib/realtime'
import { usePublicationNotifications } from '../lib/usePublicationNotifications'
import type {
  PublicationListResponse,
  PublicationMediaKind,
  PublicPublication,
  PublisherType,
} from '../lib/types'
import { useAuth } from '../lib/useAuth'

const PUBLISHER_FILTERS: { value: PublisherType | 'ALL'; label: string }[] = [
  { value: 'ALL', label: 'All Publications' },
  { value: 'SCHOOL', label: 'School / University' },
  { value: 'ASSOCIATION', label: 'BASSA / Associations' },
  { value: 'ORGANISATION', label: 'Student Organisations' },
  { value: 'BRAND', label: 'Brands & Events' },
  { value: 'STUDENT', label: 'Student Notices' },
]

const inputClass =
  'w-full rounded-xl border-2 border-line bg-card px-4 text-base text-fg outline-none transition-colors duration-150 placeholder:text-fg-muted focus:border-link'

export default function Publications() {
  const { me } = useAuth()
  const [params] = useSearchParams()
  const highlightSlug = params.get('highlight') ?? ''
  const { markAllRead, prependPublication } = usePublicationNotifications()

  const [typeFilter, setTypeFilter] = useState<PublisherType | 'ALL'>('ALL')
  const [searchQuery, setSearchQuery] = useState('')
  const [lightboxItem, setLightboxItem] = useState<{ src: string; name: string; subtitle?: string } | null>(null)

  // Software admin-only upload modal state
  const isSoftwareAdmin = Boolean(me?.authenticated && me.roles?.includes('Super admin'))
  const [uploadOpen, setUploadOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [publisherType, setPublisherType] = useState<PublisherType>('SCHOOL')
  const [publisherName, setPublisherName] = useState('')
  const [summary, setSummary] = useState('')
  const [mediaKind, setMediaKind] = useState<PublicationMediaKind>('IMAGE')
  const [mediaFile, setMediaFile] = useState<File | null>(null)
  const [externalLink, setExternalLink] = useState('')
  const [isPinned, setIsPinned] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [localAdded, setLocalAdded] = useState<PublicPublication[]>([])

  const { data, error, loading, retry, refreshSilent } = useApi<PublicationListResponse>('/publications/')
  useRealtimeRefresh('publication', refreshSilent)

  useEffect(() => {
    if (data && data.results.length > 0) {
      markAllRead()
    }
  }, [data, markAllRead])

  const allItems = useMemo(() => {
    const base = data?.results ?? []
    const existingIds = new Set(base.map((p) => p.id))
    const merged = [...localAdded.filter((p) => !existingIds.has(p.id)), ...base]
    return merged.sort((a, b) => Number(b.is_pinned) - Number(a.is_pinned))
  }, [data, localAdded])

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return allItems.filter((pub) => {
      if (typeFilter !== 'ALL' && pub.publisher_type !== typeFilter) return false
      if (!q) return true
      return (
        pub.title.toLowerCase().includes(q) ||
        pub.publisher_name.toLowerCase().includes(q) ||
        pub.summary.toLowerCase().includes(q)
      )
    })
  }, [allItems, typeFilter, searchQuery])

  useEffect(() => {
    if (!highlightSlug || filtered.length === 0) return
    const target = document.getElementById(`pub-${highlightSlug}`)
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }
  }, [highlightSlug, filtered])

  async function handleAdminUpload(event: FormEvent) {
    event.preventDefault()
    setUploadError(null)
    if (!title.trim() || !publisherName.trim()) {
      setUploadError('Enter both a title and the publisher / organisation name.')
      return
    }
    if (!mediaFile) {
      setUploadError(`Select ${mediaKind === 'IMAGE' ? 'an image/poster' : 'a video'} file to upload.`)
      return
    }

    const body = new FormData()
    body.append('title', title.trim())
    body.append('publisher_type', publisherType)
    body.append('publisher_name', publisherName.trim())
    body.append('summary', summary.trim())
    body.append('media_kind', mediaKind)
    body.append(mediaKind === 'IMAGE' ? 'image' : 'video', mediaFile)
    if (externalLink.trim()) body.append('external_link', externalLink.trim())
    body.append('is_pinned', String(isPinned))

    setUploading(true)
    try {
      const created = await apiPostForm<PublicPublication>('/publications/upload/', body)
      setLocalAdded((prev) => [created, ...prev])
      prependPublication(created)
      setTitle('')
      setPublisherName('')
      setSummary('')
      setMediaFile(null)
      setExternalLink('')
      setIsPinned(false)
      setUploadOpen(false)
    } catch (err) {
      if (err instanceof ApiError) {
        const firstField = Object.values(err.fields)[0]?.[0]
        setUploadError(firstField || err.message)
      } else {
        setUploadError('Upload failed. Please check the file and try again.')
      }
    } finally {
      setUploading(false)
    }
  }

  return (
    <>
      <PageHero
        title="Public Information & Noticeboard"
        subtitle="Keep campus walls clean: view official school circulars, association bills, student club flyers, and event videos in one place with live alerts."
        image="/images/student-hub.webp"
        crumbs={[{ label: 'Public Information' }]}
      />

      <div className="mx-auto max-w-[1320px] space-y-8 px-4 py-10 sm:px-8 sm:py-14">
        {/* Intro & Admin-only Policy Banner */}
        <section className="card flex flex-col gap-5 border-l-4 border-l-brand-strong p-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-strong text-white">
              <BellRing size={ICON.lg} aria-hidden />
            </span>
            <div>
              <h2 className="text-lg font-bold text-heading sm:text-xl">
                Soft-Copy Campus Bills &amp; Real-Time Student Alerts
              </h2>
              <p className="mt-1 max-w-3xl text-sm leading-relaxed text-fg-muted sm:text-base">
                Instead of pasting paper posters on university walls, submit soft-copy images or videos to the
                software admins. Every upload sends a real-time notification directly to students in the app.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <ShareButton title="Public Information | Bassa" />
            {isSoftwareAdmin ? (
              <button
                type="button"
                onClick={() => setUploadOpen((prev) => !prev)}
                className="btn-maroon"
              >
                <Plus size={ICON.md} aria-hidden />
                {uploadOpen ? 'Close Uploader' : 'Upload Publication'}
              </button>
            ) : (
              <span className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line bg-canvas px-4 text-xs font-semibold text-fg-muted">
                <ShieldCheck size={15} className="text-success" aria-hidden />
                Uploads managed strictly by Software Admins
              </span>
            )}
          </div>
        </section>

        {/* Software Admin Upload Panel (strictly visible to Super admins; backend also enforces is_superuser) */}
        {isSoftwareAdmin && uploadOpen && (
          <section aria-label="Software admin publication uploader" className="card border-2 border-brand-strong p-6 sm:p-8">
            <div className="mb-6 flex items-center justify-between gap-4">
              <div>
                <p className="eyebrow">Software Admin Only</p>
                <h2 className="text-2xl font-bold text-heading">Upload Public Information / Flyer</h2>
              </div>
              <button
                type="button"
                onClick={() => setUploadOpen(false)}
                aria-label="Close upload form"
                className="flex h-11 w-11 items-center justify-center rounded-full border border-line hover:bg-canvas"
              >
                <X size={ICON.md} aria-hidden />
              </button>
            </div>

            <form onSubmit={handleAdminUpload} className="space-y-6">
              {uploadError && (
                <p role="alert" className="rounded-xl border-2 border-signal p-3 text-sm font-semibold text-signal">
                  {uploadError}
                </p>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="pub-title" className="mb-1.5 block text-sm font-semibold">
                    Publication Title
                  </label>
                  <input
                    id="pub-title"
                    required
                    maxLength={180}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Faculty Orientation Week Timetable"
                    className={`${inputClass} min-h-12`}
                  />
                </div>
                <div>
                  <label htmlFor="pub-publisher-type" className="mb-1.5 block text-sm font-semibold">
                    Source Category
                  </label>
                  <select
                    id="pub-publisher-type"
                    value={publisherType}
                    onChange={(e) => setPublisherType(e.target.value as PublisherType)}
                    className={`${inputClass} min-h-12`}
                  >
                    {PUBLISHER_FILTERS.filter((f) => f.value !== 'ALL').map((f) => (
                      <option key={f.value} value={f.value}>
                        {f.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="pub-publisher-name" className="mb-1.5 block text-sm font-semibold">
                    Published By (School / Association / Brand)
                  </label>
                  <input
                    id="pub-publisher-name"
                    required
                    maxLength={140}
                    value={publisherName}
                    onChange={(e) => setPublisherName(e.target.value)}
                    placeholder="e.g. Office of the Dean / NACOS UAT"
                    className={`${inputClass} min-h-12`}
                  />
                </div>
                <div>
                  <label htmlFor="pub-external-link" className="mb-1.5 block text-sm font-semibold">
                    Optional Link <span className="font-normal text-fg-muted">(URL)</span>
                  </label>
                  <input
                    id="pub-external-link"
                    type="url"
                    value={externalLink}
                    onChange={(e) => setExternalLink(e.target.value)}
                    placeholder="https://..."
                    className={`${inputClass} min-h-12`}
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <span className="mb-1.5 block text-sm font-semibold">Soft-Copy Format</span>
                  <div className="grid grid-cols-2 gap-3">
                    {(
                      [
                        { value: 'IMAGE', label: 'Image / Poster', icon: FileImage },
                        { value: 'VIDEO', label: 'Video Clip', icon: Film },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => {
                          setMediaKind(opt.value)
                          setMediaFile(null)
                        }}
                        className={`flex min-h-12 items-center justify-center gap-2 rounded-xl border-2 px-3 text-sm font-bold ${
                          mediaKind === opt.value
                            ? 'border-link bg-link/10 text-link'
                            : 'border-line text-fg-muted hover:border-link/40'
                        }`}
                      >
                        <opt.icon size={ICON.sm} aria-hidden />
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label htmlFor="pub-file" className="mb-1.5 block text-sm font-semibold">
                    {mediaKind === 'IMAGE' ? 'Poster Image (JPG, PNG, WebP)' : 'Video File (MP4, WebM, MOV)'}
                  </label>
                  <input
                    id="pub-file"
                    type="file"
                    accept={mediaKind === 'IMAGE' ? 'image/*' : 'video/mp4,video/webm,video/quicktime,.m4v'}
                    onChange={(e) => setMediaFile(e.target.files?.[0] ?? null)}
                    className="block min-h-12 w-full rounded-xl border-2 border-dashed border-line bg-canvas px-3 py-2 text-sm text-fg file:mr-3 file:rounded-lg file:border-0 file:bg-brand-strong file:px-3 file:py-1.5 file:font-semibold file:text-white"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="pub-summary" className="mb-1.5 block text-sm font-semibold">
                  Caption / Details <span className="font-normal text-fg-muted">(optional)</span>
                </label>
                <textarea
                  id="pub-summary"
                  rows={3}
                  maxLength={1500}
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="Key dates, venue, or instructions for students..."
                  className={`${inputClass} py-3`}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4">
                <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm font-semibold">
                  <input
                    type="checkbox"
                    checked={isPinned}
                    onChange={(e) => setIsPinned(e.target.checked)}
                    className="h-4 w-4 accent-brand-strong"
                  />
                  Pin this publication to the top
                </label>

                <div className="flex flex-wrap gap-3">
                  <a href="/admin/publications/publicpublication/" className="btn-outline text-sm">
                    Manage in Django Admin
                  </a>
                  <button type="submit" disabled={uploading} className="btn-maroon">
                    <Upload size={ICON.md} aria-hidden />
                    {uploading ? 'Publishing & Notifying…' : 'Publish & Notify Students'}
                  </button>
                </div>
              </div>
            </form>
          </section>
        )}

        {/* Filter & Search Bar */}
        <section aria-label="Filter public information" className="space-y-4">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="flex flex-1 items-center gap-2 rounded-full border border-line bg-card p-1.5 shadow-card md:max-w-md">
              <Search size={ICON.md} className="ml-3 shrink-0 text-link" aria-hidden />
              <label htmlFor="pub-search" className="sr-only">
                Search publications
              </label>
              <input
                id="pub-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search posters, clubs, or school circulars…"
                className="min-h-10 w-full bg-transparent pr-4 text-sm text-fg outline-none placeholder:text-fg-muted"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              {PUBLISHER_FILTERS.map((filter) => {
                const active = typeFilter === filter.value
                return (
                  <button
                    key={filter.value}
                    type="button"
                    onClick={() => setTypeFilter(filter.value)}
                    className={`min-h-10 rounded-full px-4 text-xs font-bold transition-colors sm:text-sm ${
                      active
                        ? 'bg-brand-strong text-white shadow-sm'
                        : 'border border-line bg-card text-fg-muted hover:border-link/50 hover:text-fg'
                    }`}
                  >
                    {filter.label}
                  </button>
                )
              })}
            </div>
          </div>
        </section>

        {/* Publications Grid */}
        {loading && <SkeletonCards count={4} />}
        {error && <ErrorState onRetry={retry} />}
        {!loading && !error && filtered.length === 0 && (
          <EmptyState title="No publications match this filter yet." />
        )}

        {!loading && !error && filtered.length > 0 && (
          <ul className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map((pub) => {
              const highlighted = highlightSlug === pub.slug
              return (
                <li
                  key={pub.id}
                  id={`pub-${pub.slug}`}
                  className={`card flex flex-col overflow-hidden transition-shadow ${
                    highlighted ? 'ring-4 ring-brand shadow-float' : ''
                  }`}
                >
                  {/* Media preview: Image poster or Video */}
                  <div className="relative aspect-[16/10] bg-canvas">
                    {pub.media_kind === 'VIDEO' && pub.video_url ? (
                      <video
                        src={pub.video_url}
                        controls
                        playsInline
                        preload="metadata"
                        className="h-full w-full object-cover"
                      />
                    ) : pub.image_url ? (
                      <button
                        type="button"
                        onClick={() =>
                          setLightboxItem({
                            src: pub.image_url!,
                            name: pub.title,
                            subtitle: `${pub.publisher_name} · ${pub.publisher_type_label}`,
                          })
                        }
                        aria-label={`View full poster: ${pub.title}`}
                        className="group relative block h-full w-full overflow-hidden text-left"
                      >
                        <img
                          src={pub.image_url}
                          alt={pub.title}
                          loading="lazy"
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                        <span className="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-full bg-black/70 px-3 py-1 text-xs font-semibold text-white backdrop-blur-sm">
                          <Maximize2 size={12} aria-hidden />
                          Expand Flyer
                        </span>
                      </button>
                    ) : (
                      <div className="flex h-full items-center justify-center text-fg-muted">
                        <FileImage size={ICON.xxl} aria-hidden />
                      </div>
                    )}

                    <div className="pointer-events-none absolute left-3 top-3 flex flex-wrap gap-1.5">
                      {pub.is_pinned && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-uat-red px-2.5 py-0.5 text-xs font-bold text-white shadow-sm">
                          <Pin size={11} aria-hidden />
                          Pinned
                        </span>
                      )}
                      {pub.is_sample && (
                        <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-bold text-uat-blue shadow-sm">
                          Sample
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Body */}
                  <div className="flex flex-1 flex-col p-6">
                    <div className="mb-2 flex items-center justify-between gap-2 text-xs">
                      <span className="eyebrow">{pub.publisher_type_label}</span>
                      <span className="inline-flex items-center gap-1 font-semibold text-fg-muted">
                        {pub.media_kind === 'VIDEO' ? (
                          <Film size={13} aria-hidden />
                        ) : (
                          <FileImage size={13} aria-hidden />
                        )}
                        {pub.media_kind_label}
                      </span>
                    </div>

                    <h3 className="text-lg font-bold leading-snug text-heading">{pub.title}</h3>
                    <p className="mt-1 text-xs font-semibold text-success">
                      {pub.publisher_name} · <time dateTime={pub.published_at}>{formatDate(pub.published_at)}</time>
                    </p>

                    {pub.summary && (
                      <p className="mt-3 flex-1 whitespace-pre-line text-sm leading-relaxed text-fg-muted">
                        {pub.summary}
                      </p>
                    )}

                    <div className="mt-5 flex flex-wrap items-center gap-3">
                      {pub.image_url && (
                        <button
                          type="button"
                          onClick={() =>
                            setLightboxItem({
                              src: pub.image_url!,
                              name: pub.title,
                              subtitle: `${pub.publisher_name} · ${pub.publisher_type_label}`,
                            })
                          }
                          className="btn-outline px-4 py-2 text-xs sm:text-sm"
                        >
                          <Maximize2 size={14} aria-hidden />
                          View Flyer
                        </button>
                      )}
                      {pub.external_link && (
                        <a
                          href={pub.external_link}
                          target="_blank"
                          rel="noreferrer"
                          className="btn-maroon px-4 py-2 text-xs sm:text-sm"
                        >
                          Open Link
                          <ExternalLink size={14} aria-hidden />
                        </a>
                      )}
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </div>

      {lightboxItem && (
        <ImageLightbox
          src={lightboxItem.src}
          name={lightboxItem.name}
          subtitle={lightboxItem.subtitle}
          onClose={() => setLightboxItem(null)}
        />
      )}
    </>
  )
}
