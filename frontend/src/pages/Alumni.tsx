import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import {
  ArrowRight,
  BadgeCheck,
  Briefcase,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  GraduationCap,
  Maximize2,
  MessageCircle,
  MessageSquarePlus,
  Phone,
  Quote,
  Search,
  Star,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { TouchEvent } from 'react'
import { createPortal } from 'react-dom'
import { Link, useSearchParams } from 'react-router-dom'
import ImageLightbox from '../components/ui/ImageLightbox'
import PageHero from '../components/ui/PageHero'
import SectionHeading from '../components/ui/SectionHeading'
import { EmptyState, ErrorState, SkeletonCards } from '../components/ui/States'
import { useApi } from '../lib/api'
import { toTelHref, toWhatsappUrl } from '../lib/contact'
import { ICON } from '../lib/icons'
import type { AlumniDirectoryResponse, Alumnus, DepartmentSummary } from '../lib/types'

function initials(name: string): string {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] ?? '')
    .join('')
    .toUpperCase()
}

function AlumniContactDropdown({ person }: { person: Alumnus }) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  const whatsappUrl = toWhatsappUrl(person.whatsapp || person.phone)
  const telHref = toTelHref(person.phone || person.whatsapp)
  const menuItemClass =
    'flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold text-fg transition-colors hover:bg-link/10 hover:text-link'
  const disabledClass =
    'flex min-h-11 w-full cursor-not-allowed items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm text-fg-muted opacity-70'

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="btn-connect"
      >
        Contact
        <ChevronDown
          size={ICON.sm}
          aria-hidden
          className={`transition-transform duration-150 ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div
          role="menu"
          aria-label={`Contact ${person.full_name}`}
          className="absolute bottom-full right-0 z-30 mb-2 w-56 rounded-2xl border border-card-border bg-card p-1.5 shadow-float"
        >
          {whatsappUrl ? (
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noreferrer"
              role="menuitem"
              onClick={() => setOpen(false)}
              className={menuItemClass}
            >
              <MessageCircle size={ICON.md} className="shrink-0 text-success" aria-hidden />
              <span>WhatsApp</span>
            </a>
          ) : (
            <span role="menuitem" aria-disabled="true" className={disabledClass}>
              <span className="flex items-center gap-2.5">
                <MessageCircle size={ICON.md} className="shrink-0" aria-hidden />
                WhatsApp
              </span>
              <span className="text-xs">Not set</span>
            </span>
          )}

          {telHref ? (
            <a
              href={telHref}
              role="menuitem"
              onClick={() => setOpen(false)}
              className={menuItemClass}
            >
              <Phone size={ICON.md} className="shrink-0 text-link" aria-hidden />
              <span>Call</span>
            </a>
          ) : (
            <span role="menuitem" aria-disabled="true" className={disabledClass}>
              <span className="flex items-center gap-2.5">
                <Phone size={ICON.md} className="shrink-0" aria-hidden />
                Call
              </span>
              <span className="text-xs">Not set</span>
            </span>
          )}

          {person.linkedin_url && (
            <>
              <div className="my-1 border-t border-line" />
              <a
                href={person.linkedin_url}
                target="_blank"
                rel="noreferrer"
                role="menuitem"
                onClick={() => setOpen(false)}
                className={menuItemClass}
              >
                <ExternalLink size={ICON.md} className="shrink-0 text-fg-muted" aria-hidden />
                <span>LinkedIn</span>
              </a>
            </>
          )}
        </div>
      )}
    </div>
  )
}

/** Spotlight popup modal matching President & Vice President cards, triggered by clicking small profile image or portrait. */
function AlumniSpotlightModal({
  person,
  alumniList,
  onSelect,
  onClose,
}: {
  person: Alumnus
  alumniList: Alumnus[]
  onSelect: (person: Alumnus) => void
  onClose: () => void
}) {
  const prefersReduced = useReducedMotion()
  const [direction, setDirection] = useState(1)
  const [zoomPhoto, setZoomPhoto] = useState<string | null>(null)
  const touchStartRef = useRef<{ x: number; y: number } | null>(null)
  const currentIndex = alumniList.findIndex((item) => item.id === person.id)
  const total = alumniList.length

  const goPrev = useCallback(() => {
    if (total <= 1 || currentIndex < 0) return
    setDirection(-1)
    onSelect(alumniList[(currentIndex - 1 + total) % total])
  }, [alumniList, currentIndex, onSelect, total])

  const goNext = useCallback(() => {
    if (total <= 1 || currentIndex < 0) return
    setDirection(1)
    onSelect(alumniList[(currentIndex + 1) % total])
  }, [alumniList, currentIndex, onSelect, total])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      else if (e.key === 'ArrowLeft') goPrev()
      else if (e.key === 'ArrowRight') goNext()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [goNext, goPrev, onClose])

  function handleTouchStart(e: TouchEvent<HTMLDivElement>) {
    const touch = e.changedTouches[0]
    if (!touch) return
    touchStartRef.current = { x: touch.clientX, y: touch.clientY }
  }

  function handleTouchEnd(e: TouchEvent<HTMLDivElement>) {
    const start = touchStartRef.current
    touchStartRef.current = null
    const touch = e.changedTouches[0]
    if (!start || !touch) return
    const dx = touch.clientX - start.x
    const dy = touch.clientY - start.y
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) goNext()
      else goPrev()
    }
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[2000] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="alumni-popup-name"
        className="flex w-full max-w-2xl items-center justify-center gap-4"
        onClick={(e) => e.stopPropagation()}
      >
        {total > 1 && (
          <button
            type="button"
            onClick={goPrev}
            aria-label="Previous alumnus"
            className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-full border border-white/25 bg-black/60 text-white shadow-float backdrop-blur-md transition-transform duration-150 hover:scale-105 hover:bg-black/85 md:flex"
          >
            <ChevronLeft size={22} aria-hidden />
          </button>
        )}

        <div
          className="exec-card relative w-full max-w-md touch-pan-y select-none overflow-hidden"
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          <button
            type="button"
            onClick={onClose}
            aria-label="Cancel and close alumni popup"
            className="absolute right-6 top-6 z-20 flex h-11 w-11 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-md transition-colors hover:bg-black/80"
          >
            <X size={18} aria-hidden />
          </button>

          <AnimatePresence mode="wait" custom={direction}>
            <motion.div
              key={person.id}
              custom={direction}
              initial={prefersReduced ? { opacity: 0 } : { opacity: 0, x: direction * 36 }}
              animate={{ opacity: 1, x: 0 }}
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0, x: direction * -36 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="exec-photo-frame group relative">
                {person.photo_url ? (
                  <button
                    type="button"
                    onClick={() => setZoomPhoto(person.photo_url)}
                    aria-label={`Magnify photo of ${person.full_name}`}
                    className="block h-full w-full cursor-zoom-in focus-visible:outline-none"
                  >
                    <img
                      src={person.photo_url}
                      alt={person.full_name}
                      draggable={false}
                      className="h-full w-full object-cover object-top"
                    />
                    <span className="exec-pill absolute bottom-3 right-3 text-xs opacity-90 transition-opacity group-hover:opacity-100">
                      <Maximize2 size={12} aria-hidden />
                      Magnify
                    </span>
                  </button>
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center p-6 text-center text-white">
                    <span className="text-6xl font-extrabold tracking-tight drop-shadow">
                      {initials(person.full_name)}
                    </span>
                    <span className="mt-2 max-w-xs text-xs font-semibold uppercase tracking-widest text-white/90">
                      {person.former_office || person.current_role}
                    </span>
                  </div>
                )}

                <span className="exec-pill pointer-events-none absolute left-3 top-3">
                  <Star size={13} className="fill-white text-white" aria-hidden />
                  Class of {person.graduation_year}
                </span>
              </div>

              <div className="mt-3 flex items-start gap-2 rounded-2xl bg-sunken px-3.5 py-2.5 text-xs text-fg-muted">
                <Briefcase size={14} className="mt-0.5 shrink-0 text-link" aria-hidden />
                <div>
                  <p className="font-semibold text-fg">
                    {person.current_role}
                    {person.organization ? ` · ${person.organization}` : ''}
                  </p>
                  {person.advice && <p className="mt-1 leading-relaxed">{person.advice}</p>}
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 px-1 pb-1 pt-3.5">
                <div className="flex min-w-0 flex-[1_1_11rem] items-center gap-3">
                  <div className="relative shrink-0">
                    {person.photo_url ? (
                      <img
                        src={person.photo_url}
                        alt=""
                        aria-hidden
                        className="h-10 w-10 rounded-full object-cover object-top"
                      />
                    ) : (
                      <span
                        aria-hidden
                        className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-strong text-xs font-bold text-white"
                      >
                        {initials(person.full_name)}
                      </span>
                    )}
                    <span
                      aria-hidden
                      className="absolute bottom-0 right-0 h-3 w-3 rounded-full bg-success ring-2 ring-card"
                    />
                  </div>

                  <div className="min-w-0">
                    <p id="alumni-popup-name" className="flex items-center gap-1 text-base font-bold text-fg">
                      <span className="min-w-0">{person.full_name}</span>
                      <BadgeCheck size={16} className="shrink-0 text-success" aria-label="Verified alumnus" />
                    </p>
                    <p className="text-xs text-fg-muted">
                      {[person.former_office, person.department?.name].filter(Boolean).join(' · ') ||
                        `Class of ${person.graduation_year}`}
                    </p>
                  </div>
                </div>

                <AlumniContactDropdown person={person} />
              </div>
            </motion.div>
          </AnimatePresence>

          <div className="mt-3 flex items-center justify-between gap-3 border-t border-line px-1 pt-3">
            <div className="text-xs font-medium text-fg-muted">
              {total > 1 && (
                <span>
                  {currentIndex + 1} / {total}
                  <span className="ml-2 md:hidden">· Swipe left or right</span>
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-line bg-canvas px-4 py-2 text-sm font-semibold text-fg transition-colors hover:bg-line/40"
            >
              Cancel
            </button>
          </div>
        </div>

        {total > 1 && (
          <button
            type="button"
            onClick={goNext}
            aria-label="Next alumnus"
            className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-full border border-white/25 bg-black/60 text-white shadow-float backdrop-blur-md transition-transform duration-150 hover:scale-105 hover:bg-black/85 md:flex"
          >
            <ChevronRight size={22} aria-hidden />
          </button>
        )}
      </div>
      <ImageLightbox
        src={zoomPhoto}
        name={person.full_name}
        subtitle={[person.former_office || person.current_role, person.department?.name].filter(Boolean).join(' · ')}
        onClose={() => setZoomPhoto(null)}
      />
    </div>,
    document.body,
  )
}

/** BASSA Alumni directory using the President & VP Spotlight card structure. */
export default function Alumni() {
  const [params, setParams] = useSearchParams()
  const department = params.get('department') ?? ''
  const year = params.get('year') ?? ''
  const urlQuery = params.get('q') ?? ''
  const [query, setQuery] = useState(urlQuery)
  const [selectedAlumnus, setSelectedAlumnus] = useState<Alumnus | null>(null)

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (query.trim() === urlQuery) return
      const next = new URLSearchParams(params)
      if (query.trim()) next.set('q', query.trim())
      else next.delete('q')
      setParams(next, { replace: true })
    }, 300)
    return () => window.clearTimeout(timer)
  }, [query, urlQuery, params, setParams])

  const apiParams = new URLSearchParams()
  if (urlQuery) apiParams.set('q', urlQuery)
  if (department) apiParams.set('department', department)
  if (year) apiParams.set('year', year)

  const alumni = useApi<AlumniDirectoryResponse>(`/leadership/alumni/?${apiParams.toString()}`)
  const departments = useApi<DepartmentSummary[]>('/departments/')

  function setFilter(key: 'department' | 'year', value: string) {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next, { replace: true })
  }

  const chip = (active: boolean) =>
    `min-h-11 shrink-0 rounded-full px-5 text-sm font-semibold transition-colors ${
      active ? 'bg-uat-blue text-white' : 'bg-card text-fg shadow-sm hover:bg-link/10'
    }`

  const hasSample = Boolean(alumni.data?.results.some((item) => item.is_sample))
  const results = alumni.data?.results ?? []

  return (
    <>
      <PageHero
        title="BASSA Alumni"
        subtitle="Past Presidents and graduates of the Faculty of Basic & Applied Sciences — click any profile picture to inspect their full card."
        image="/images/alumni-graduation.webp"
        crumbs={[{ label: 'Alumni' }]}
      />

      <section className="exec-stage px-4 py-10 sm:px-8 sm:py-14">
        <div className="mx-auto max-w-[1400px]">
          <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-1 items-center gap-2 rounded-full bg-card p-2 shadow-card sm:max-w-xl">
              <Search size={ICON.md} className="ml-3 shrink-0 text-link" aria-hidden />
              <label htmlFor="alumni-search" className="sr-only">
                Search alumni
              </label>
              <input
                id="alumni-search"
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search by name, career, company, or former office"
                className="min-h-11 min-w-0 flex-1 bg-transparent outline-none placeholder:text-fg-muted"
              />
            </div>

            <Link to="/voice?category=OTHER&ref=alumni" className="btn-maroon shrink-0">
              <MessageSquarePlus size={ICON.md} aria-hidden />
              Submit Alumni Profile
            </Link>
          </div>

          <div className="-mx-4 mb-3 no-scrollbar flex gap-2 overflow-x-auto md:flex-wrap px-4 pb-2" role="group" aria-label="Filter by department">
            <button type="button" className={chip(!department)} aria-pressed={!department} onClick={() => setFilter('department', '')}>
              All Departments
            </button>
            {departments.data?.map((item) => (
              <button
                key={item.slug}
                type="button"
                className={chip(department === item.slug)}
                aria-pressed={department === item.slug}
                onClick={() => setFilter('department', item.slug)}
              >
                {item.name}
              </button>
            ))}
          </div>

          {alumni.data && alumni.data.years.length > 0 && (
            <div className="-mx-4 mb-8 no-scrollbar flex gap-2 overflow-x-auto md:flex-wrap px-4 pb-2" role="group" aria-label="Filter by graduation year">
              <button type="button" className={chip(!year)} aria-pressed={!year} onClick={() => setFilter('year', '')}>
                All Classes
              </button>
              {alumni.data.years.map((y) => (
                <button
                  key={y}
                  type="button"
                  className={chip(year === String(y))}
                  aria-pressed={year === String(y)}
                  onClick={() => setFilter('year', String(y))}
                >
                  Class of {y}
                </button>
              ))}
            </div>
          )}

          {hasSample && (
            <div role="note" className="card mb-8 border-2 border-link/20 p-4 text-sm text-fg-muted">
              <strong className="text-fg">Verified &amp; sample profiles:</strong> Past BASSA Presidents appear first,
              alongside sample departmental profiles awaiting alumni confirmation.
            </div>
          )}

          {alumni.loading && <SkeletonCards count={6} />}
          {alumni.error && <ErrorState onRetry={alumni.retry} />}
          {alumni.data && results.length === 0 && (
            <EmptyState title="No alumni match that search or filter yet." />
          )}

          {results.length > 0 && (
            <ul className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
              {results.map((person) => (
                <li key={person.id} className="exec-card">
                  {/* Upper inset visual card matching President & VP spotlight layout */}
                  <button
                    type="button"
                    onClick={() => setSelectedAlumnus(person)}
                    aria-label={`Open ${person.full_name} alumni spotlight card`}
                    className="exec-photo-frame group block cursor-pointer text-left focus-visible:outline-none"
                  >
                    {person.photo_url ? (
                      <img
                        src={person.photo_url}
                        alt={person.full_name}
                        className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center p-6 text-center text-white">
                        <span className="text-5xl font-extrabold tracking-tight drop-shadow sm:text-6xl">
                          {initials(person.full_name)}
                        </span>
                        <span className="mt-2 max-w-[16rem] text-xs font-semibold uppercase tracking-widest text-white/90">
                          {person.former_office || person.current_role}
                        </span>
                      </div>
                    )}

                    <span className="exec-pill absolute right-3 top-3">
                      <GraduationCap size={13} aria-hidden />
                      Class of {person.graduation_year}
                    </span>

                    {person.is_sample && (
                      <span className="exec-pill absolute left-3 top-3">Sample</span>
                    )}
                  </button>

                  {/* Role & Advice quote */}
                  {person.advice && (
                    <blockquote className="mt-3 flex items-start gap-2 rounded-2xl bg-sunken px-3.5 py-2.5 text-xs leading-relaxed text-fg-muted">
                      <Quote size={14} className="mt-0.5 shrink-0 text-link" aria-hidden />
                      <span>{person.advice}</span>
                    </blockquote>
                  )}

                  {/* Bottom row: clickable small profile image + verified name + Contact dropdown */}
                  <div className="mt-auto flex flex-wrap items-center justify-between gap-3 px-1 pb-1 pt-3.5">
                    <div className="flex min-w-0 flex-[1_1_11rem] items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setSelectedAlumnus(person)}
                        aria-label={`Enlarge ${person.full_name} profile photo`}
                        className="relative shrink-0 cursor-pointer rounded-full transition-transform duration-150 hover:scale-110 focus-visible:ring-2"
                      >
                        {person.photo_url ? (
                          <img
                            src={person.photo_url}
                            alt=""
                            aria-hidden
                            className="h-10 w-10 rounded-full object-cover object-top"
                          />
                        ) : (
                          <span
                            aria-hidden
                            className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-strong text-xs font-bold text-white"
                          >
                            {initials(person.full_name)}
                          </span>
                        )}
                        <span
                          aria-hidden
                          className="absolute bottom-0 right-0 h-3 w-3 rounded-full bg-success ring-2 ring-card"
                        />
                      </button>

                      <div className="min-w-0">
                        <h2 className="flex items-center gap-1 text-sm font-bold text-fg sm:text-base">
                          <span className="min-w-0">{person.full_name}</span>
                          {!person.is_sample && (
                            <BadgeCheck size={16} className="shrink-0 text-success" aria-label="Verified alumnus" />
                          )}
                        </h2>
                        <p className="text-xs text-fg-muted">
                          {[person.former_office || person.current_role, person.department?.name]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      </div>
                    </div>

                    <AlumniContactDropdown person={person} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section className="mx-auto max-w-[1400px] px-4 py-12 sm:px-8 sm:py-16">
        <div className="card flex flex-col items-start justify-between gap-6 p-6 sm:flex-row sm:items-center sm:p-8">
          <div>
            <SectionHeading
              title="Past BASSA Executives"
              subtitle="Browse the official session-by-session archive of past student leaders."
              align="left"
            />
          </div>
          <Link to="/leadership/students?view=past" className="btn-outline shrink-0">
            View Executive Archive <ArrowRight size={ICON.md} aria-hidden />
          </Link>
        </div>
      </section>

      {selectedAlumnus && (
        <AlumniSpotlightModal
          person={selectedAlumnus}
          alumniList={results}
          onSelect={setSelectedAlumnus}
          onClose={() => setSelectedAlumnus(null)}
        />
      )}
    </>
  )
}
