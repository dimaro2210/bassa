import {
  AppWindow,
  ArrowUpRight,
  BadgeCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Code2,
  Download,
  ExternalLink,
  Layers,
  MessageCircle,
  Palette,
  Plus,
  Search,
  Sparkles,
  Star,
  ThumbsUp,
  X,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import Avatar from '../components/ui/Avatar'
import PageHero from '../components/ui/PageHero'
import { TikTokIcon, WhatsAppIcon } from '../components/ui/SocialIcons'
import { EmptyState, ErrorState, SkeletonCards } from '../components/ui/States'
import { ApiError, apiPost, apiPostForm, useApi } from '../lib/api'
import { toWhatsappUrl } from '../lib/contact'
import { useRealtimeRefresh } from '../lib/realtime'
import type {
  CreativeProfile,
  DepartmentSummary,
  MyShowcaseSubmissions,
  ShowcaseHubResponse,
  StudentProject,
} from '../lib/types'
import { useAuth } from '../lib/useAuth'

type HubTab = 'apps' | 'creatives'
type SubmitKind = 'project' | 'creative'

const inputClass =
  'min-h-11 w-full rounded-xl border border-line bg-canvas px-3.5 py-2 text-sm text-fg outline-none transition-colors placeholder:text-fg-muted focus:border-link'

function handleToUrl(raw: string, base: 'tiktok' | 'instagram' | 'x'): string | null {
  const val = raw.trim()
  if (!val) return null
  if (/^https?:\/\//i.test(val)) return val
  const clean = val.replace(/^@/, '')
  if (base === 'tiktok') return `https://tiktok.com/@${clean}`
  if (base === 'instagram') return `https://instagram.com/${clean}`
  return `https://x.com/${clean}`
}

function StoreAppTile({
  project,
  onSelect,
}: {
  project: StudentProject
  onSelect: (project: StudentProject) => void
}) {
  const hasDownload = Boolean(project.download_file_url || project.download_url)
  const badgeLabel = hasDownload && !project.live_url ? 'APK' : 'Free'

  return (
    <button
      type="button"
      onClick={() => onSelect(project)}
      className="group relative flex w-full items-center gap-3.5 rounded-xl border border-transparent bg-canvas/70 p-3 text-left transition-colors duration-150 hover:border-line hover:bg-canvas focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-link"
    >
      {/* Optional corner status tag matching Microsoft Store tile style */}
      {project.is_featured ? (
        <span className="absolute left-2 top-1.5 z-10 rounded px-1.5 py-0.5 text-xs font-bold uppercase tracking-wide text-white bg-brand-strong">
          Featured
        </span>
      ) : project.category === 'SCIENCE' ? (
        <span className="absolute left-2 top-1.5 z-10 rounded bg-uat-red px-1.5 py-0.5 text-xs font-bold uppercase tracking-wide text-white">
          Science
        </span>
      ) : null}

      {/* Rounded square icon on the left */}
      <div className="relative mt-1 flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-line bg-card">
        {project.icon_url ? (
          <img
            src={project.icon_url}
            alt={`${project.title} icon`}
            className="h-full w-full object-cover"
            loading="lazy"
          />
        ) : (
          <span className="flex h-full w-full items-center justify-center bg-[#0f172a] text-white">
            <Code2 size={24} aria-hidden />
          </span>
        )}
      </div>

      {/* App Title, Builder & bottom-right Free/Tag badge */}
      <div className="flex min-w-0 flex-1 flex-col justify-between self-stretch py-0.5">
        <div>
          <h3 className="text-sm font-bold text-fg group-hover:text-link sm:text-[15px]">
            {project.title}
          </h3>
          <p className="mt-0.5 text-xs text-fg-muted">
            {project.builder_name} · {project.category_label}
          </p>
        </div>

        <div className="mt-2 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 text-xs font-medium text-fg-muted">
            <ThumbsUp size={11} aria-hidden />
            {project.recommend_count}
          </span>
          <span className="rounded-md border border-line bg-card px-2 py-0.5 text-xs font-semibold text-fg">
            {badgeLabel}
          </span>
        </div>
      </div>
    </button>
  )
}

function StoreShelfPanel({
  title,
  items,
  onSelect,
  onViewAll,
}: {
  title: string
  items: StudentProject[]
  onSelect: (project: StudentProject) => void
  onViewAll: () => void
}) {
  const PAGE_SIZE = 6
  const [page, setPage] = useState(0)
  const totalPages = Math.max(1, Math.ceil(items.length / PAGE_SIZE))
  const safePage = page % totalPages
  const visible = items.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE)

  return (
    <section className="rounded-2xl border border-card-border bg-card p-5 shadow-card sm:p-6">
      <div className="flex items-center justify-between gap-3 border-b border-line pb-3.5">
        <button
          type="button"
          onClick={onViewAll}
          className="inline-flex min-h-11 items-center gap-1.5 text-lg font-bold text-heading transition-colors hover:text-link sm:text-xl"
        >
          <span>{title}</span>
          <ChevronRight size={18} className="text-fg-muted" aria-hidden />
        </button>

        {totalPages > 1 && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPage((p) => (p - 1 + totalPages) % totalPages)}
              aria-label={`Previous ${title}`}
              className="flex h-11 w-11 items-center justify-center rounded-full border border-line bg-canvas text-fg transition-colors hover:border-link hover:text-link"
            >
              <ChevronLeft size={15} aria-hidden />
            </button>
            <button
              type="button"
              onClick={() => setPage((p) => (p + 1) % totalPages)}
              aria-label={`Next ${title}`}
              className="flex h-11 w-11 items-center justify-center rounded-full border border-line bg-canvas text-fg transition-colors hover:border-link hover:text-link"
            >
              <ChevronRight size={15} aria-hidden />
            </button>
          </div>
        )}
      </div>

      {visible.length === 0 ? (
        <p className="py-8 text-center text-sm text-fg-muted">No apps listed in this shelf yet.</p>
      ) : (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {visible.map((project) => (
            <StoreAppTile key={project.id} project={project} onSelect={onSelect} />
          ))}
        </div>
      )}
    </section>
  )
}

export default function Showcase() {
  const { me } = useAuth()
  const [activeTab, setActiveTab] = useState<HubTab>('apps')
  const [query, setQuery] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('')
  const [craftFilter, setCraftFilter] = useState('')

  const [selectedProject, setSelectedProject] = useState<StudentProject | null>(null)
  const [spotlightIndex, setSpotlightIndex] = useState(0)
  const [showAllApps, setShowAllApps] = useState(false)
  const [submitOpen, setSubmitOpen] = useState(false)
  const [submitKind, setSubmitKind] = useState<SubmitKind>('project')

  const [recommendOverrides, setRecommendOverrides] = useState<
    Record<number, { recommended: boolean; count: number }>
  >({})
  const [recommendingId, setRecommendingId] = useState<number | null>(null)

  // Submission form fields
  const [submitting, setSubmitting] = useState(false)
  const [submitMsg, setSubmitMsg] = useState<{ error?: boolean; text: string } | null>(null)

  // Project submission fields
  const [pTitle, setPTitle] = useState('')
  const [pTagline, setPTagline] = useState('')
  const [pDesc, setPDesc] = useState('')
  const [pCat, setPCat] = useState('WEB')
  const [pBuilder, setPBuilder] = useState(me?.authenticated ? me.name : '')
  const [pDept, setPDept] = useState(me?.authenticated ? me.student?.department ?? '' : '')
  const [pLevel, setPLevel] = useState(me?.authenticated ? me.student?.level ?? '300L' : '300L')
  const [pTech, setPTech] = useState('')
  const [pLiveUrl, setPLiveUrl] = useState('')
  const [pDownloadUrl, setPDownloadUrl] = useState('')
  const [pSourceUrl, setPSourceUrl] = useState('')
  const [pWhatsapp, setPWhatsapp] = useState('')
  const [pIcon, setPIcon] = useState<File | null>(null)
  const [pDownloadFile, setPDownloadFile] = useState<File | null>(null)

  // Creative submission fields
  const [cName, setCName] = useState(me?.authenticated ? me.name : '')
  const [cBrand, setCBrand] = useState('')
  const [cCraft, setCCraft] = useState('GRAPHIC_DESIGN')
  const [cDept, setCDept] = useState(me?.authenticated ? me.student?.department ?? '' : '')
  const [cLevel, setCLevel] = useState(me?.authenticated ? me.student?.level ?? '300L' : '300L')
  const [cBio, setCBio] = useState('')
  const [cTiktok, setCTiktok] = useState('')
  const [cInstagram, setCInstagram] = useState('')
  const [cYoutube, setCYoutube] = useState('')
  const [cX, setCX] = useState('')
  const [cPortfolio, setCPortfolio] = useState('')
  const [cWhatsapp, setCWhatsapp] = useState('')
  const [cAvatar, setCAvatar] = useState<File | null>(null)
  const [consent, setConsent] = useState(true)

  const hub = useApi<ShowcaseHubResponse>('/showcase/')
  const mySubmissions = useApi<MyShowcaseSubmissions>(
    me?.authenticated ? '/showcase/my-submissions/' : null,
  )
  useRealtimeRefresh('showcase', () => {
    hub.refreshSilent()
    if (me?.authenticated) mySubmissions.refreshSilent()
  })
  const mySubs = mySubmissions.data
  const departments = useApi<DepartmentSummary[]>('/departments/')

  const projectsState = useMemo(
    () =>
      (hub.data?.projects ?? []).map((item) => {
        const over = recommendOverrides[item.id]
        return over
          ? { ...item, user_recommended: over.recommended, recommend_count: over.count }
          : item
      }),
    [hub.data?.projects, recommendOverrides],
  )

  const filteredProjects = useMemo(() => {
    const q = query.trim().toLowerCase()
    return projectsState.filter((p) => {
      if (categoryFilter && p.category !== categoryFilter) return false
      if (!q) return true
      return (
        p.title.toLowerCase().includes(q) ||
        p.tagline.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.builder_name.toLowerCase().includes(q) ||
        p.tech_stack.toLowerCase().includes(q)
      )
    })
  }, [categoryFilter, projectsState, query])

  const filteredCreatives = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = hub.data?.creatives ?? []
    return list.filter((c) => {
      if (craftFilter && c.craft !== craftFilter) return false
      if (!q) return true
      return (
        c.full_name.toLowerCase().includes(q) ||
        c.brand_name.toLowerCase().includes(q) ||
        c.bio.toLowerCase().includes(q) ||
        c.craft_label.toLowerCase().includes(q)
      )
    })
  }, [craftFilter, hub.data?.creatives, query])

  async function handleRecommend(project: StudentProject) {
    setRecommendingId(project.id)
    try {
      const res = await apiPost<{ recommended: boolean; recommend_count: number }>(
        `/showcase/projects/${project.id}/recommend/`,
      )
      if (!res) return
      setRecommendOverrides((prev) => ({
        ...prev,
        [project.id]: { recommended: res.recommended, count: res.recommend_count },
      }))
      setSelectedProject((prev) =>
        prev && prev.id === project.id
          ? {
              ...prev,
              user_recommended: res.recommended,
              recommend_count: res.recommend_count,
            }
          : prev,
      )
    } finally {
      setRecommendingId(null)
    }
  }

  async function handleProjectSubmit(e: FormEvent) {
    e.preventDefault()
    setSubmitMsg(null)
    setSubmitting(true)
    try {
      const fd = new FormData()
      fd.append('title', pTitle.trim())
      fd.append('tagline', pTagline.trim())
      fd.append('description', pDesc.trim())
      fd.append('category', pCat)
      fd.append('builder_name', pBuilder.trim())
      fd.append('department_slug', pDept)
      fd.append('student_level', pLevel)
      fd.append('tech_stack', pTech.trim())
      fd.append('live_url', pLiveUrl.trim())
      fd.append('download_url', pDownloadUrl.trim())
      fd.append('source_url', pSourceUrl.trim())
      fd.append('contact_whatsapp', pWhatsapp.trim())
      fd.append('photo_consent', consent ? 'true' : 'false')
      if (pIcon) fd.append('icon', pIcon)
      if (pDownloadFile) fd.append('download_file', pDownloadFile)

      const res = await apiPostForm<{ detail: string }>('/showcase/projects/submit/', fd)
      setSubmitMsg({ text: res.detail })
      setPTitle('')
      setPTagline('')
      setPDesc('')
      setPTech('')
      setPLiveUrl('')
      setPDownloadUrl('')
      setPSourceUrl('')
      setPIcon(null)
      setPDownloadFile(null)
      mySubmissions.retry()
    } catch (err) {
      if (err instanceof ApiError) {
        const firstField = Object.values(err.fields)[0]?.[0]
        setSubmitMsg({ error: true, text: firstField || err.message })
      } else {
        setSubmitMsg({ error: true, text: 'Could not submit project right now.' })
      }
    } finally {
      setSubmitting(false)
    }
  }

  async function handleCreativeSubmit(e: FormEvent) {
    e.preventDefault()
    setSubmitMsg(null)
    setSubmitting(true)
    try {
      const fd = new FormData()
      fd.append('full_name', cName.trim())
      fd.append('brand_name', cBrand.trim())
      fd.append('craft', cCraft)
      fd.append('department_slug', cDept)
      fd.append('student_level', cLevel)
      fd.append('bio', cBio.trim())
      fd.append('tiktok_handle', cTiktok.trim())
      fd.append('instagram_handle', cInstagram.trim())
      fd.append('youtube_url', cYoutube.trim())
      fd.append('x_handle', cX.trim())
      fd.append('portfolio_url', cPortfolio.trim())
      fd.append('whatsapp', cWhatsapp.trim())
      fd.append('photo_consent', consent ? 'true' : 'false')
      if (cAvatar) fd.append('avatar', cAvatar)

      const res = await apiPostForm<{ detail: string }>('/showcase/creatives/submit/', fd)
      setSubmitMsg({ text: res.detail })
      setCBrand('')
      setCBio('')
      setCTiktok('')
      setCInstagram('')
      setCYoutube('')
      setCX('')
      setCPortfolio('')
      setCAvatar(null)
      mySubmissions.retry()
    } catch (err) {
      if (err instanceof ApiError) {
        const firstField = Object.values(err.fields)[0]?.[0]
        setSubmitMsg({ error: true, text: firstField || err.message })
      } else {
        setSubmitMsg({ error: true, text: 'Could not submit creative profile right now.' })
      }
    } finally {
      setSubmitting(false)
    }
  }

  const totalPending =
    (mySubs?.projects.filter((p) => p.status === 'PENDING').length ?? 0) +
    (mySubs?.creatives.filter((c) => c.status === 'PENDING').length ?? 0)

  const chipBtn = (active: boolean) =>
    `min-h-11 shrink-0 rounded-full px-4 text-xs font-semibold transition-colors duration-150 sm:text-sm ${
      active
        ? 'bg-uat-blue text-white'
        : 'border border-line bg-card text-fg hover:border-link/50'
    }`

  const spotlightApps = useMemo(() => {
    const list = projectsState
    const featured = list.filter((p) => p.is_featured)
    return featured.length > 0 ? featured : list.slice(0, 4)
  }, [projectsState])

  const trendingApps = useMemo(
    () =>
      [...projectsState].sort(
        (a, b) => Number(b.is_featured) - Number(a.is_featured) || b.recommend_count - a.recommend_count,
      ),
    [projectsState],
  )

  const toolApps = useMemo(() => {
    const tools = projectsState.filter((p) => p.category !== 'WEB')
    return tools.length > 0 ? tools : projectsState
  }, [projectsState])

  const isFiltered = Boolean(query.trim() || categoryFilter || showAllApps)
  const activeSpotlight = spotlightApps.length > 0 ? spotlightApps[spotlightIndex % spotlightApps.length] : null

  return (
    <>
      <PageHero
        title="BASSA Apps & Creatives"
        subtitle="Explore apps & websites built by FBAS students, download student tools directly, or connect with verified campus creatives on their social handles."
        image="/images/apps-creatives.webp"
        crumbs={[{ label: 'Apps & Creatives' }]}
      />

      <div className="mx-auto max-w-[1360px] space-y-10 px-4 py-10 sm:px-8 sm:py-14">
        {/* Top Controls: Mode Tabs, Search, Submit Button */}
        <section data-tour="showcase-bar" className="card p-4 sm:p-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="inline-flex rounded-2xl border border-line bg-canvas p-1.5">
              <button
                type="button"
                onClick={() => setActiveTab('apps')}
                className={`inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl px-3 text-sm sm:px-5 font-bold transition-all ${
                  activeTab === 'apps'
                    ? 'bg-brand-strong text-white shadow-sm'
                    : 'text-fg-muted hover:text-fg'
                }`}
              >
                <AppWindow size={17} className="shrink-0" aria-hidden />
                Student App Store
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('creatives')}
                className={`inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl px-3 text-sm sm:px-5 font-bold transition-all ${
                  activeTab === 'creatives'
                    ? 'bg-brand-strong text-white shadow-sm'
                    : 'text-fg-muted hover:text-fg'
                }`}
              >
                <Palette size={17} className="shrink-0" aria-hidden />
                Meet the Creatives
              </button>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <label className="relative flex-1 sm:min-w-[260px]">
                <span className="sr-only">Search apps, websites, or creatives</span>
                <Search
                  size={16}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-fg-muted"
                  aria-hidden
                />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={
                    activeTab === 'apps'
                      ? 'Search student apps or tools...'
                      : 'Search designers, photographers, creators...'
                  }
                  className="min-h-11 w-full rounded-full border border-line bg-canvas pl-10 pr-4 text-sm text-fg outline-none focus:border-link"
                />
              </label>

              <button
                type="button"
                data-tour="showcase-submit"
                onClick={() => {
                  setSubmitKind(activeTab === 'apps' ? 'project' : 'creative')
                  setSubmitMsg(null)
                  setSubmitOpen(true)
                }}
                className="btn-maroon shrink-0 px-5 py-2 text-sm"
              >
                <Plus size={16} aria-hidden />
                Submit to BASSA
              </button>
            </div>
          </div>

          {mySubs && (mySubs.projects.length > 0 || mySubs.creatives.length > 0) && (
            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-4 text-xs text-fg-muted">
              <span className="font-bold text-heading">Your Submissions:</span>
              {totalPending > 0 && (
                <span className="rounded-full bg-uat-blue/15 px-3 py-1 font-semibold text-link">
                  {totalPending} Pending Admin Approval
                </span>
              )}
              {mySubs.projects.map((p) => (
                <span key={`mp-${p.id}`} className="rounded-full border border-line bg-canvas px-3 py-1">
                  {p.title} ({p.status_label})
                </span>
              ))}
              {mySubs.creatives.map((c) => (
                <span key={`mc-${c.id}`} className="rounded-full border border-line bg-canvas px-3 py-1">
                  {c.full_name} ({c.status_label})
                </span>
              ))}
            </div>
          )}
        </section>

        {hub.loading && <SkeletonCards count={6} />}
        {hub.error && <ErrorState onRetry={hub.retry} />}

        {/* TAB 1: STUDENT APP STORE (MICROSOFT STORE INSPIRED CLEAN GRID) */}
        {hub.data && activeTab === 'apps' && (
          <section aria-labelledby="apps-store-heading" className="space-y-6">
            <h2 id="apps-store-heading" className="sr-only">
              Faculty Student App Store
            </h2>

            {/* Category filter chips */}
            <div className="-mx-2 no-scrollbar flex items-center gap-2 overflow-x-auto md:flex-wrap px-2 pb-1" role="group" aria-label="Filter apps by category">
              <button
                type="button"
                data-tour="showcase-submit"
                onClick={() => {
                  setCategoryFilter('')
                  setShowAllApps(false)
                }}
                className={chipBtn(categoryFilter === '' && !showAllApps)}
              >
                Featured Store
              </button>
              <button
                type="button"
                data-tour="showcase-submit"
                onClick={() => {
                  setCategoryFilter('')
                  setShowAllApps(true)
                }}
                className={chipBtn(categoryFilter === '' && showAllApps)}
              >
                All Student Apps
              </button>
              {hub.data.app_categories.map((cat) => (
                <button
                  key={cat.value}
                  type="button"
                  onClick={() => {
                    setCategoryFilter(cat.value)
                    setShowAllApps(false)
                  }}
                  className={chipBtn(categoryFilter === cat.value)}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            {!isFiltered && activeSpotlight && (
              <div className="space-y-3">
                {/* Spotlight Top Carousel Strip */}
                <div className="grid gap-4 lg:grid-cols-[1.65fr_1fr]">
                  {/* Primary Spotlight Banner */}
                  <div className="relative flex min-h-[220px] flex-col justify-between overflow-hidden rounded-2xl border border-card-border bg-[#0f172a] p-6 text-white sm:p-8">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-center gap-3.5">
                        {activeSpotlight.icon_url ? (
                          <img
                            src={activeSpotlight.icon_url}
                            alt={`${activeSpotlight.title} icon`}
                            className="h-14 w-14 rounded-2xl border border-white/15 object-cover"
                          />
                        ) : (
                          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-uat-blue text-white">
                            <Code2 size={26} aria-hidden />
                          </span>
                        )}
                        <div>
                          <span className="inline-flex items-center gap-1 rounded bg-brand-strong px-2 py-0.5 text-xs font-bold uppercase tracking-wider text-white">
                            <Star size={10} className="fill-white" aria-hidden />
                            Spotlight
                          </span>
                          <h3 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">
                            {activeSpotlight.title}
                          </h3>
                          <p className="text-xs text-white/75">
                            {activeSpotlight.builder_name} · {activeSpotlight.category_label}
                          </p>
                        </div>
                      </div>

                      {spotlightApps.length > 1 && (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setSpotlightIndex((i) => (i - 1 + spotlightApps.length) % spotlightApps.length)
                            }
                            aria-label="Previous spotlight app"
                            className="flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white hover:bg-white/20"
                          >
                            <ChevronLeft size={16} aria-hidden />
                          </button>
                          <button
                            type="button"
                            onClick={() => setSpotlightIndex((i) => (i + 1) % spotlightApps.length)}
                            aria-label="Next spotlight app"
                            className="flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white hover:bg-white/20"
                          >
                            <ChevronRight size={16} aria-hidden />
                          </button>
                        </div>
                      )}
                    </div>

                    <p className="mt-4 line-clamp-2 max-w-2xl text-sm text-white/85">
                      {activeSpotlight.tagline || activeSpotlight.description}
                    </p>

                    <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedProject(activeSpotlight)}
                          className="btn-white px-5 py-2 text-xs sm:text-sm"
                        >
                          Open Details
                        </button>
                        {(activeSpotlight.live_url || activeSpotlight.download_file_url || activeSpotlight.download_url) && (
                          <a
                            href={
                              activeSpotlight.live_url ||
                              activeSpotlight.download_file_url ||
                              activeSpotlight.download_url
                            }
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-4 py-2 text-xs font-semibold text-white hover:bg-white/20 sm:text-sm"
                          >
                            {activeSpotlight.live_url ? 'Launch App' : 'Download'}
                            <ArrowUpRight size={14} aria-hidden />
                          </a>
                        )}
                      </div>
                      <span className="rounded-md bg-white/15 px-2.5 py-1 text-xs font-semibold text-white">
                        Free
                      </span>
                    </div>
                  </div>

                  {/* Two Side Spotlight Promo Cards (matching reference top-right tiles) */}
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
                    {spotlightApps.slice(1, 3).map((item, idx) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setSelectedProject(item)}
                        className={`flex items-center justify-between gap-4 rounded-2xl border p-5 text-left transition-colors ${
                          idx === 0
                            ? 'border-card-border bg-card text-fg hover:border-link'
                            : 'border-uat-blue/40 bg-uat-blue text-white hover:bg-[#144374]'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-3.5">
                          {item.icon_url ? (
                            <img
                              src={item.icon_url}
                              alt=""
                              className="h-12 w-12 shrink-0 rounded-xl border border-line object-cover"
                            />
                          ) : (
                            <span
                              className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${
                                idx === 0 ? 'bg-canvas text-link' : 'bg-white/15 text-white'
                              }`}
                            >
                              <Code2 size={20} aria-hidden />
                            </span>
                          )}
                          <div className="min-w-0">
                            <p className="font-bold">{item.title}</p>
                            <p className={`text-xs ${idx === 0 ? 'text-fg-muted' : 'text-white/80'}`}>
                              {item.builder_name} · {item.category_label}
                            </p>
                          </div>
                        </div>
                        <span
                          className={`shrink-0 rounded-md px-2.5 py-1 text-xs font-semibold ${
                            idx === 0 ? 'border border-line bg-canvas text-fg' : 'bg-white/15 text-white'
                          }`}
                        >
                          Free
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Pagination dots */}
                {spotlightApps.length > 1 && (
                  <div className="flex items-center justify-center gap-1.5 pt-1">
                    {spotlightApps.map((app, idx) => (
                      <button
                        key={app.id}
                        type="button"
                        aria-label={`Spotlight ${app.title}`}
                        onClick={() => setSpotlightIndex(idx)}
                        className="flex min-h-11 min-w-8 items-center justify-center"
                      >
                        <span className={`h-1.5 rounded-full transition-all ${
                          spotlightIndex % spotlightApps.length === idx
                            ? 'w-5 bg-link'
                            : 'w-1.5 bg-fg-muted/40 hover:bg-fg-muted'
                        }`} />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Main Side-by-Side Store Sections OR Filtered View */}
            {filteredProjects.length === 0 ? (
              <EmptyState title={isFiltered ? 'No student apps match your filter.' : 'No student apps yet. Yours could be the first.'} />
            ) : isFiltered ? (
              <section className="rounded-2xl border border-card-border bg-card p-5 shadow-card sm:p-6">
                <div className="flex items-center justify-between border-b border-line pb-3.5">
                  <h3 className="inline-flex items-center gap-1.5 text-lg font-bold text-heading sm:text-xl">
                    {categoryFilter
                      ? hub.data.app_categories.find((c) => c.value === categoryFilter)?.label ?? 'Filtered Apps'
                      : 'All Student Apps'}
                    <ChevronRight size={18} className="text-fg-muted" aria-hidden />
                  </h3>
                  <span className="text-xs font-semibold text-fg-muted">
                    {filteredProjects.length} app{filteredProjects.length === 1 ? '' : 's'}
                  </span>
                </div>
                <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredProjects.map((project) => (
                    <StoreAppTile key={project.id} project={project} onSelect={setSelectedProject} />
                  ))}
                </div>
              </section>
            ) : (
              <div data-tour="showcase-shelves" className="grid gap-6 lg:grid-cols-2">
                <StoreShelfPanel
                  title="Trending student apps"
                  items={trendingApps}
                  onSelect={setSelectedProject}
                  onViewAll={() => setShowAllApps(true)}
                />
                <StoreShelfPanel
                  title="Science, mobile & study tools"
                  items={toolApps}
                  onSelect={setSelectedProject}
                  onViewAll={() => setShowAllApps(true)}
                />
              </div>
            )}
          </section>
        )}

        {/* TAB 2: MEET THE CREATIVES (SOCIAL HANDLES HUB — NO SERVER VIDEOS) */}
        {hub.data && activeTab === 'creatives' && (
          <section aria-labelledby="creatives-heading" className="space-y-6">
            <div>
              <h2 id="creatives-heading" className="text-3xl font-bold tracking-tight text-heading sm:text-4xl">
                Meet FBAS Creatives
              </h2>
              <p className="mt-1.5 max-w-2xl text-fg-muted">
                Connect directly with graphic designers, photographers, video editors, content creators, and fashion stylists across the Faculty via their verified social media handles.
              </p>
            </div>

            <div className="-mx-2 no-scrollbar flex gap-2 overflow-x-auto md:flex-wrap px-2 pb-1" role="group" aria-label="Filter creatives by craft">
              <button
                type="button"
                onClick={() => setCraftFilter('')}
                className={chipBtn(craftFilter === '')}
              >
                All Crafts
              </button>
              {hub.data.creative_crafts.map((cr) => (
                <button
                  key={cr.value}
                  type="button"
                  onClick={() => setCraftFilter(cr.value)}
                  className={chipBtn(craftFilter === cr.value)}
                >
                  {cr.label}
                </button>
              ))}
            </div>

            {filteredCreatives.length === 0 ? (
              <EmptyState title="No approved creative profiles match your filter yet." />
            ) : (
              <ul className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                {filteredCreatives.map((person: CreativeProfile) => {
                  const tiktokUrl = handleToUrl(person.tiktok_handle, 'tiktok')
                  const igUrl = handleToUrl(person.instagram_handle, 'instagram')
                  const xUrl = handleToUrl(person.x_handle, 'x')
                  const waUrl = person.whatsapp ? toWhatsappUrl(person.whatsapp) : null

                  return (
                    <li key={person.id} className="exec-card p-5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-4">
                          <Avatar
                            name={person.full_name}
                            photoUrl={person.avatar_url}
                            zoomable
                            subtitle={[person.brand_name, person.craft_label, person.department?.name].filter(Boolean).join(' · ')}
                          />
                          <div className="min-w-0">
                            <h3 className="flex items-center gap-1.5 text-lg font-bold text-fg">
                              <span className="min-w-0">{person.full_name}</span>
                              <BadgeCheck size={16} className="shrink-0 text-success" aria-hidden />
                            </h3>
                            {person.brand_name && (
                              <p className="text-xs font-semibold text-link">
                                {person.brand_name}
                              </p>
                            )}
                            <p className="text-xs text-fg-muted">
                              {[person.craft_label, person.student_level, person.department?.name]
                                .filter(Boolean)
                                .join(' · ')}
                            </p>
                          </div>
                        </div>

                        {person.is_featured && (
                          <span className="shrink-0 rounded bg-brand-strong px-2 py-0.5 text-xs font-bold uppercase text-white">
                            Featured
                          </span>
                        )}
                      </div>

                      {person.bio && (
                        <p className="mt-4 rounded-xl bg-sunken px-3.5 py-3 text-sm leading-relaxed text-fg-muted">
                          {person.bio}
                        </p>
                      )}

                      <div className="mt-auto pt-4">
                        <p className="mb-2 text-xs font-bold uppercase tracking-wider text-fg-muted">
                          Connect via Social Media
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {tiktokUrl && (
                            <a
                              href={tiktokUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-line bg-canvas px-3 py-1.5 text-xs font-semibold text-fg transition-colors hover:border-link hover:text-link"
                            >
                              <TikTokIcon size={14} />
                              {person.tiktok_handle}
                            </a>
                          )}
                          {igUrl && (
                            <a
                              href={igUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-line bg-canvas px-3 py-1.5 text-xs font-semibold text-fg transition-colors hover:border-link hover:text-link"
                            >
                              <Sparkles size={13} aria-hidden />
                              IG: {person.instagram_handle.replace(/^@/, '')}
                            </a>
                          )}
                          {xUrl && (
                            <a
                              href={xUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-line bg-canvas px-3 py-1.5 text-xs font-semibold text-fg transition-colors hover:border-link hover:text-link"
                            >
                              <ExternalLink size={13} aria-hidden />
                              X: {person.x_handle.replace(/^@/, '')}
                            </a>
                          )}
                          {person.youtube_url && (
                            <a
                              href={person.youtube_url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-line bg-canvas px-3 py-1.5 text-xs font-semibold text-fg transition-colors hover:border-link hover:text-link"
                            >
                              <ArrowUpRight size={13} aria-hidden />
                              YouTube
                            </a>
                          )}
                          {person.portfolio_url && (
                            <a
                              href={person.portfolio_url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-line bg-canvas px-3 py-1.5 text-xs font-semibold text-fg transition-colors hover:border-link hover:text-link"
                            >
                              <Layers size={13} aria-hidden />
                              Portfolio
                            </a>
                          )}
                          {waUrl && (
                            <a
                              href={waUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-brand-strong px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#166534]"
                            >
                              <WhatsAppIcon size={14} />
                              WhatsApp
                            </a>
                          )}
                        </div>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        )}
      </div>

      {/* Play Store App Detail Modal */}
      {selectedProject && (
        <div
          className="fixed inset-0 z-[2000] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setSelectedProject(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="app-detail-title"
            className="card w-full max-w-lg p-6 sm:p-7"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="eyebrow">{selectedProject.category_label}</p>
                <h3 id="app-detail-title" className="mt-1 text-2xl font-bold text-heading">
                  {selectedProject.title}
                </h3>
                <p className="text-sm text-fg-muted">
                  Built by {selectedProject.builder_name}
                  {selectedProject.department ? ` · ${selectedProject.department.name}` : ''}
                  {selectedProject.student_level ? ` (${selectedProject.student_level})` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedProject(null)}
                aria-label="Close app details"
                className="flex h-11 w-11 items-center justify-center rounded-full border border-line text-fg hover:bg-line/30"
              >
                <X size={18} aria-hidden />
              </button>
            </div>

            <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-fg">
              {selectedProject.description}
            </p>

            {selectedProject.tech_stack && (
              <p className="mt-4 text-xs text-fg-muted">
                <strong className="text-fg">Tech Stack:</strong> {selectedProject.tech_stack}
              </p>
            )}

            <div className="mt-6 flex flex-wrap gap-2.5 border-t border-line pt-4">
              {selectedProject.live_url && (
                <a
                  href={selectedProject.live_url}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-maroon px-5 py-2 text-xs sm:text-sm"
                >
                  Open Live App
                  <ArrowUpRight size={15} aria-hidden />
                </a>
              )}
              {(selectedProject.download_file_url || selectedProject.download_url) && (
                <a
                  href={selectedProject.download_file_url || selectedProject.download_url}
                  target="_blank"
                  rel="noreferrer"
                  download={selectedProject.download_file_url ? true : undefined}
                  className="btn-outline px-4 py-2 text-xs sm:text-sm"
                >
                  <Download size={15} aria-hidden />
                  Download
                </a>
              )}
              {selectedProject.source_url && (
                <a
                  href={selectedProject.source_url}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-outline px-4 py-2 text-xs sm:text-sm"
                >
                  <Code2 size={15} aria-hidden />
                  Source Code
                </a>
              )}
              {selectedProject.contact_whatsapp && toWhatsappUrl(selectedProject.contact_whatsapp) && (
                <a
                  href={toWhatsappUrl(selectedProject.contact_whatsapp) ?? '#'}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-outline px-4 py-2 text-xs sm:text-sm"
                >
                  <MessageCircle size={15} aria-hidden />
                  WhatsApp Builder
                </a>
              )}
              <button
                type="button"
                disabled={recommendingId === selectedProject.id}
                onClick={() => handleRecommend(selectedProject)}
                className="btn-outline px-4 py-2 text-xs sm:text-sm"
              >
                <ThumbsUp size={15} aria-hidden />
                {selectedProject.user_recommended ? 'Recommended' : 'Say Yes'} ({selectedProject.recommend_count})
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Submit App or Creative Profile Modal */}
      {submitOpen && (
        <div
          className="fixed inset-0 z-[2000] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setSubmitOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="submit-showcase-title"
            className="card max-h-[90vh] w-full max-w-xl overflow-y-auto p-6 sm:p-7"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 id="submit-showcase-title" className="text-xl font-bold text-heading">
                  Submit to BASSA Showcase
                </h3>
                <p className="mt-1 text-xs text-fg-muted">
                  All student apps and creative profiles are reviewed in the BASSA Admin Portal before going live.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSubmitOpen(false)}
                aria-label="Close submission modal"
                className="flex h-11 w-11 items-center justify-center rounded-full border border-line text-fg hover:bg-line/30"
              >
                <X size={18} aria-hidden />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2 rounded-2xl border border-line bg-canvas p-1">
              <button
                type="button"
                data-tour="showcase-submit"
                onClick={() => {
                  setSubmitKind('project')
                  setSubmitMsg(null)
                }}
                className={`min-h-11 rounded-xl text-xs font-bold sm:text-sm ${
                  submitKind === 'project' ? 'bg-brand-strong text-white' : 'text-fg-muted hover:text-fg'
                }`}
              >
                App / Website Project
              </button>
              <button
                type="button"
                data-tour="showcase-submit"
                onClick={() => {
                  setSubmitKind('creative')
                  setSubmitMsg(null)
                }}
                className={`min-h-11 rounded-xl text-xs font-bold sm:text-sm ${
                  submitKind === 'creative' ? 'bg-brand-strong text-white' : 'text-fg-muted hover:text-fg'
                }`}
              >
                Creative Profile
              </button>
            </div>

            {submitMsg && (
              <div
                role="status"
                className={`mt-4 flex items-start gap-2 rounded-xl border p-3 text-sm font-medium ${
                  submitMsg.error
                    ? 'border-signal bg-signal/10 text-signal'
                    : 'border-success bg-brand/10 text-success'
                }`}
              >
                {!submitMsg.error && <CheckCircle2 size={18} className="mt-0.5 shrink-0" aria-hidden />}
                <span>{submitMsg.text}</span>
              </div>
            )}

            {submitKind === 'project' ? (
              <form onSubmit={handleProjectSubmit} className="mt-5 space-y-3.5">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="p-title" className="mb-1 block text-xs font-semibold">
                      App / Project Name *
                    </label>
                    <input
                      id="p-title"
                      required
                      value={pTitle}
                      onChange={(e) => setPTitle(e.target.value)}
                      placeholder="e.g. UAT Study Buddy"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="p-cat" className="mb-1 block text-xs font-semibold">
                      Category *
                    </label>
                    <select id="p-cat" value={pCat} onChange={(e) => setPCat(e.target.value)} className={inputClass}>
                      {hub.data?.app_categories.map((cat) => (
                        <option key={cat.value} value={cat.value}>
                          {cat.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="p-tagline" className="mb-1 block text-xs font-semibold">
                    Short Tagline
                  </label>
                  <input
                    id="p-tagline"
                    value={pTagline}
                    onChange={(e) => setPTagline(e.target.value)}
                    placeholder="One sentence summarizing what your app does"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label htmlFor="p-desc" className="mb-1 block text-xs font-semibold">
                    Description *
                  </label>
                  <textarea
                    id="p-desc"
                    rows={3}
                    required
                    value={pDesc}
                    onChange={(e) => setPDesc(e.target.value)}
                    placeholder="Describe features, how students use it, and what problem it solves..."
                    className={`${inputClass} py-2.5`}
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label htmlFor="p-builder" className="mb-1 block text-xs font-semibold">
                      Builder Name *
                    </label>
                    <input
                      id="p-builder"
                      required
                      value={pBuilder}
                      onChange={(e) => setPBuilder(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="p-dept" className="mb-1 block text-xs font-semibold">
                      Department
                    </label>
                    <select id="p-dept" value={pDept} onChange={(e) => setPDept(e.target.value)} className={inputClass}>
                      <option value="">Select department</option>
                      {departments.data?.map((d) => (
                        <option key={d.slug} value={d.slug}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="p-level" className="mb-1 block text-xs font-semibold">
                      Level
                    </label>
                    <select id="p-level" value={pLevel} onChange={(e) => setPLevel(e.target.value)} className={inputClass}>
                      {['100L', '200L', '300L', '400L', '500L'].map((l) => (
                        <option key={l} value={l}>
                          {l}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="p-live" className="mb-1 block text-xs font-semibold">
                      Live App / Website URL
                    </label>
                    <input
                      id="p-live"
                      type="url"
                      value={pLiveUrl}
                      onChange={(e) => setPLiveUrl(e.target.value)}
                      placeholder="https://your-app.onrender.com"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="p-dl" className="mb-1 block text-xs font-semibold">
                      Download Link (APK / Drive / Store)
                    </label>
                    <input
                      id="p-dl"
                      type="url"
                      value={pDownloadUrl}
                      onChange={(e) => setPDownloadUrl(e.target.value)}
                      placeholder="https://github.com/.../releases"
                      className={inputClass}
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="p-tech" className="mb-1 block text-xs font-semibold">
                      Tech Stack (comma separated)
                    </label>
                    <input
                      id="p-tech"
                      value={pTech}
                      onChange={(e) => setPTech(e.target.value)}
                      placeholder="React, Django, Flutter"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="p-wa" className="mb-1 block text-xs font-semibold">
                      Builder WhatsApp (optional)
                    </label>
                    <input
                      id="p-wa"
                      value={pWhatsapp}
                      onChange={(e) => setPWhatsapp(e.target.value)}
                      placeholder="+234 800 000 0000"
                      className={inputClass}
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="p-icon" className="mb-1 block text-xs font-semibold">
                      App Icon Image (optional)
                    </label>
                    <input
                      id="p-icon"
                      type="file"
                      accept="image/*"
                      onChange={(e) => setPIcon(e.target.files?.[0] ?? null)}
                      className="block w-full text-xs text-fg-muted"
                    />
                  </div>
                  <div>
                    <label htmlFor="p-file" className="mb-1 block text-xs font-semibold">
                      Upload Downloadable Package (APK, AAB, ZIP, RAR, 7Z or PDF, up to 15 MB, optional)
                    </label>
                    <input
                      id="p-file"
                      type="file"
                      accept=".apk,.aab,.zip,.rar,.7z,.pdf"
                      onChange={(e) => setPDownloadFile(e.target.files?.[0] ?? null)}
                      className="block w-full text-xs text-fg-muted"
                    />
                  </div>
                </div>

                <label className="flex items-center gap-2 text-xs text-fg-muted">
                  <input
                    type="checkbox"
                    checked={consent}
                    onChange={(e) => setConsent(e.target.checked)}
                  />
                  <span>I consent to displaying my name, links, and uploaded icon on BASSA after admin approval.</span>
                </label>

                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setSubmitOpen(false)} className="btn-outline px-4 py-2 text-xs sm:text-sm">
                    Cancel
                  </button>
                  <button type="submit" disabled={submitting} className="btn-maroon px-5 py-2 text-xs sm:text-sm">
                    {submitting ? 'Submitting...' : 'Submit App for Approval'}
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleCreativeSubmit} className="mt-5 space-y-3.5">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="c-name" className="mb-1 block text-xs font-semibold">
                      Your Name *
                    </label>
                    <input
                      id="c-name"
                      required
                      value={cName}
                      onChange={(e) => setCName(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="c-brand" className="mb-1 block text-xs font-semibold">
                      Brand / Studio Name
                    </label>
                    <input
                      id="c-brand"
                      value={cBrand}
                      onChange={(e) => setCBrand(e.target.value)}
                      placeholder="e.g. Pixel Craft Studio"
                      className={inputClass}
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label htmlFor="c-craft" className="mb-1 block text-xs font-semibold">
                      Creative Craft *
                    </label>
                    <select id="c-craft" value={cCraft} onChange={(e) => setCCraft(e.target.value)} className={inputClass}>
                      {hub.data?.creative_crafts.map((cr) => (
                        <option key={cr.value} value={cr.value}>
                          {cr.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="c-dept" className="mb-1 block text-xs font-semibold">
                      Department
                    </label>
                    <select id="c-dept" value={cDept} onChange={(e) => setCDept(e.target.value)} className={inputClass}>
                      <option value="">Select department</option>
                      {departments.data?.map((d) => (
                        <option key={d.slug} value={d.slug}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="c-level" className="mb-1 block text-xs font-semibold">
                      Level
                    </label>
                    <select id="c-level" value={cLevel} onChange={(e) => setCLevel(e.target.value)} className={inputClass}>
                      {['100L', '200L', '300L', '400L', '500L'].map((l) => (
                        <option key={l} value={l}>
                          {l}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="c-bio" className="mb-1 block text-xs font-semibold">
                    Short Bio &amp; Services
                  </label>
                  <textarea
                    id="c-bio"
                    rows={2}
                    value={cBio}
                    onChange={(e) => setCBio(e.target.value)}
                    placeholder="Tell students what you create or shoot and how to book you..."
                    className={`${inputClass} py-2`}
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="c-tiktok" className="mb-1 block text-xs font-semibold">
                      TikTok Handle or URL
                    </label>
                    <input
                      id="c-tiktok"
                      value={cTiktok}
                      onChange={(e) => setCTiktok(e.target.value)}
                      placeholder="@yourhandle"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="c-ig" className="mb-1 block text-xs font-semibold">
                      Instagram Handle or URL
                    </label>
                    <input
                      id="c-ig"
                      value={cInstagram}
                      onChange={(e) => setCInstagram(e.target.value)}
                      placeholder="@yourhandle"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="c-x" className="mb-1 block text-xs font-semibold">
                      X (Twitter) Handle or URL
                    </label>
                    <input
                      id="c-x"
                      value={cX}
                      onChange={(e) => setCX(e.target.value)}
                      placeholder="@yourhandle"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="c-wa" className="mb-1 block text-xs font-semibold">
                      WhatsApp Contact
                    </label>
                    <input
                      id="c-wa"
                      value={cWhatsapp}
                      onChange={(e) => setCWhatsapp(e.target.value)}
                      placeholder="+234 800 000 0000"
                      className={inputClass}
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="c-yt" className="mb-1 block text-xs font-semibold">
                      YouTube Channel URL (optional)
                    </label>
                    <input
                      id="c-yt"
                      type="url"
                      value={cYoutube}
                      onChange={(e) => setCYoutube(e.target.value)}
                      placeholder="https://youtube.com/@..."
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="c-port" className="mb-1 block text-xs font-semibold">
                      Portfolio Website (optional)
                    </label>
                    <input
                      id="c-port"
                      type="url"
                      value={cPortfolio}
                      onChange={(e) => setCPortfolio(e.target.value)}
                      placeholder="https://behance.net/..."
                      className={inputClass}
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="c-avatar" className="mb-1 block text-xs font-semibold">
                    Profile Photo / Brand Logo (optional)
                  </label>
                  <input
                    id="c-avatar"
                    type="file"
                    accept="image/*"
                    onChange={(e) => setCAvatar(e.target.files?.[0] ?? null)}
                    className="block w-full text-xs text-fg-muted"
                  />
                </div>

                <label className="flex items-center gap-2 text-xs text-fg-muted">
                  <input
                    type="checkbox"
                    checked={consent}
                    onChange={(e) => setConsent(e.target.checked)}
                  />
                  <span>I consent to displaying my photo and social handles on BASSA after admin approval.</span>
                </label>

                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setSubmitOpen(false)} className="btn-outline px-4 py-2 text-xs sm:text-sm">
                    Cancel
                  </button>
                  <button type="submit" disabled={submitting} className="btn-maroon px-5 py-2 text-xs sm:text-sm">
                    {submitting ? 'Submitting...' : 'Submit Creative Profile'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  )
}
