import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import {
  ArrowRight,
  Award,
  BadgeCheck,
  Building2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  History,
  Maximize2,
  MessageCircle,
  Phone,
  Quote,
  Star,
  UserRound,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { TouchEvent } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import Avatar from '../components/ui/Avatar'
import ImageLightbox from '../components/ui/ImageLightbox'
import PageHero from '../components/ui/PageHero'
import { ScrollSection, TypewriterText } from '../components/ui/ScrollMotion'
import SectionHeading from '../components/ui/SectionHeading'
import { EmptyState, ErrorState, SkeletonCards } from '../components/ui/States'
import { useApi } from '../lib/api'
import { toTelHref, toWhatsappUrl } from '../lib/contact'
import { ICON } from '../lib/icons'
import type { CurrentOffice, LeaderRef } from '../lib/types'

function initials(name: string): string {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] ?? '')
    .join('')
    .toUpperCase()
}

const DEFAULT_OFFICE_QUOTES: Record<string, string> = {
  president: 'Transforming followers into leaders and leaders into agents of positive change.',
  'vice-president': 'Standing beside every student to turn academic challenges into shared progress.',
  'general-secretary': 'Clear records, faithful minutes, and transparent communication keep the association accountable.',
  'asst-general-secretary': 'Consistent secretariat coordination ensures no student request or notice is ever overlooked.',
  'financial-secretary': 'Every naira received is documented accurately and accounted for with student trust in mind.',
  treasurer: 'Prudent stewardship of BASSA funds turns student dues into measurable impact.',
  'public-relations-officer': 'Keeping every student informed accurately, promptly, and truthfully across all 10 departments.',
  'director-of-welfare': 'Student wellbeing comes first—listening with empathy and acting swiftly on campus concerns.',
  'director-of-socials': 'Building vibrant campus memories that unite Basic and Applied Sciences beyond the lecture hall.',
  'director-of-sports': 'Teamwork, discipline, and healthy competition bring energy and unity to our faculty.',
  provost: 'Order, respect, and protocol give every assembly and decision the dignity it deserves.',
}

function getOfficeQuote(office: CurrentOffice): string {
  return (
    office.current?.philosophy ||
    DEFAULT_OFFICE_QUOTES[office.slug] ||
    'Dedicated to serving Basic and Applied Sciences students with integrity.'
  )
}

function ConnectDropdown({ leader, label = 'Connect' }: { leader: LeaderRef; label?: string }) {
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

  const whatsappUrl = toWhatsappUrl(leader.whatsapp || leader.phone)
  const telHref = toTelHref(leader.phone || leader.whatsapp)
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
        {label}
        <ChevronDown
          size={ICON.sm}
          aria-hidden
          className={`transition-transform duration-150 ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div
          role="menu"
          aria-label={`Contact ${leader.full_name}`}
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

          <div className="my-1 border-t border-line" />

          <Link
            to={`/leadership/students/people/${leader.id}`}
            role="menuitem"
            onClick={() => setOpen(false)}
            className={menuItemClass}
          >
            <UserRound size={ICON.md} className="shrink-0 text-fg-muted" aria-hidden />
            <span>View Profile</span>
          </Link>
        </div>
      )}
    </div>
  )
}

/**
 * Portrait card matching the Executive Leadership UI mockup:
 * clickable inset rounded portrait with top-right star pill,
 * bottom mini-avatar + active dot + verified name + dark "Connect" dropdown CTA.
 */
function ExecutiveSpotlightCard({
  office,
  onSelect,
}: {
  office: CurrentOffice
  onSelect: (office: CurrentOffice) => void
}) {
  const tenure = office.current

  if (!tenure) {
    return (
      <li className="exec-card border-2 border-dashed border-line">
        <div className="exec-photo-frame flex items-center justify-center p-6 text-center">
          <span className="exec-pill absolute right-3 top-3">
            <Star size={13} className="fill-white text-white" aria-hidden />
            Vacant
          </span>
          <p className="text-lg font-bold text-white drop-shadow">{office.name}</p>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 px-1 pb-1 pt-3.5">
          <div className="min-w-0">
            <p className="font-bold text-fg">Position Open</p>
            <p className="text-xs text-fg-muted">{office.name}</p>
          </div>
          <Link to={`/leadership/students/${office.slug}`} className="btn-connect">
            History <ArrowRight size={ICON.sm} aria-hidden />
          </Link>
        </div>
      </li>
    )
  }

  return (
    <li className="exec-card">
      {/* Clickable inset portrait container */}
      <button
        type="button"
        onClick={() => onSelect(office)}
        aria-label={`Open ${tenure.leader.full_name} spotlight card`}
        className="exec-photo-frame group block cursor-pointer text-left focus-visible:outline-none"
      >
        {tenure.leader.photo_url ? (
          <img
            src={tenure.leader.photo_url}
            alt={tenure.leader.full_name}
            className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center p-6 text-center text-white">
            <span className="text-5xl font-extrabold tracking-tight drop-shadow sm:text-6xl">
              {initials(tenure.leader.full_name)}
            </span>
            <span className="mt-2 text-xs font-semibold uppercase tracking-widest text-white/85">
              {office.name}
            </span>
          </div>
        )}

        <span className="exec-pill absolute right-3 top-3">
          <Star size={13} className="fill-white text-white" aria-hidden />
          {tenure.session_label}
        </span>
      </button>

      {/* Office-specific quote */}
      <blockquote className="mt-3 flex items-start gap-2 rounded-2xl bg-sunken px-3.5 py-2.5 text-xs leading-relaxed text-fg-muted">
        <Quote size={14} className="mt-0.5 shrink-0 text-link" aria-hidden />
        <span>{getOfficeQuote(office)}</span>
      </blockquote>

      {/* Footer row: mini avatar + verified name + Contact dropdown */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-1 pb-1 pt-3.5">
        <div className="flex min-w-0 flex-[1_1_11rem] items-center gap-3">
          <button
            type="button"
            onClick={() => onSelect(office)}
            aria-label={`View ${tenure.leader.full_name} card`}
            className="relative shrink-0 rounded-full transition-transform hover:scale-105"
          >
            {tenure.leader.photo_url ? (
              <img
                src={tenure.leader.photo_url}
                alt=""
                aria-hidden
                className="h-10 w-10 rounded-full object-cover object-top"
              />
            ) : (
              <span
                aria-hidden
                className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-strong text-xs font-bold text-white"
              >
                {initials(tenure.leader.full_name)}
              </span>
            )}
            <span
              aria-hidden
              className="absolute bottom-0 right-0 h-3 w-3 rounded-full bg-success ring-2 ring-card"
            />
          </button>

          <div className="min-w-0">
            <p className="flex items-center gap-1 text-sm font-bold text-fg sm:text-base">
              <span className="min-w-0">{tenure.leader.full_name}</span>
              <BadgeCheck size={16} className="shrink-0 text-success" aria-label="Verified executive" />
            </p>
            <p className="text-xs text-fg-muted">
              {[office.name, tenure.leader.level, tenure.leader.department].filter(Boolean).join(' · ')}
            </p>
          </div>
        </div>

        <ConnectDropdown leader={tenure.leader} label="Contact" />
      </div>

      {/* Quick link to Office History for Current President & Vice President */}
      <div className="mt-2.5 flex items-center justify-between border-t border-line/70 px-1 pt-2.5">
        <Link
          to={`/leadership/students/people/${tenure.leader.id}`}
          className="inline-flex min-h-11 items-center text-xs font-semibold text-fg-muted hover:text-link hover:underline"
        >
          Full Profile
        </Link>
        <Link to={`/leadership/students/${office.slug}`} className="link-underline text-xs sm:text-sm">
          Office History <ArrowRight size={ICON.sm} aria-hidden />
        </Link>
      </div>
    </li>
  )
}

function ExecutiveCard({
  office,
  onSelect,
}: {
  office: CurrentOffice
  onSelect: (office: CurrentOffice) => void
}) {
  const tenure = office.current
  const quote = getOfficeQuote(office)

  return (
    <li
      className={`card flex flex-col p-6 sm:p-7 ${
        tenure ? '' : 'border-2 border-dashed border-line shadow-none'
      }`}
    >
      <div className="mb-4 flex items-center justify-between gap-2">
        <p className="eyebrow">{office.name}</p>
        {tenure && (
          <span className="rounded-full bg-brand-strong/10 px-3 py-1 text-xs font-bold text-success">
            {tenure.session_label}
          </span>
        )}
      </div>

      {tenure ? (
        <>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => onSelect(office)}
              aria-label={`Expand ${tenure.leader.full_name} spotlight card`}
              className="group relative shrink-0 cursor-pointer rounded-full transition-transform duration-200 hover:scale-105 focus-visible:ring-2"
            >
              <Avatar name={tenure.leader.full_name} photoUrl={tenure.leader.photo_url} size="md" />
              <span className="sr-only">Open spotlight portrait</span>
            </button>
            <div className="min-w-0">
              <Link
                to={`/leadership/students/people/${tenure.leader.id}`}
                className="inline-flex min-h-11 items-center text-xl font-bold text-success hover:underline"
              >
                {tenure.leader.full_name}
              </Link>
              <p className="text-sm text-fg-muted">
                {[tenure.leader.level, tenure.leader.department ?? 'Faculty of Basic & Applied Sciences'].filter(Boolean).join(' · ')}
              </p>
            </div>
          </div>

          {office.description && <p className="mt-4 text-sm leading-relaxed text-fg">{office.description}</p>}

          <blockquote className="mt-4 flex gap-2 rounded-xl bg-sunken p-3.5 text-sm text-fg-muted">
            <Quote size={ICON.sm} className="mt-0.5 shrink-0 text-link" aria-hidden />
            <span>{quote}</span>
          </blockquote>
        </>
      ) : (
        <>
          {office.description && <p className="mb-2 text-sm text-fg">{office.description}</p>}
          <p className="text-fg-muted">This office is currently vacant.</p>
        </>
      )}

      <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-5">
        <Link to={`/leadership/students/${office.slug}`} className="link-underline">
          Office History <ArrowRight size={ICON.sm} aria-hidden />
        </Link>
        {tenure && <ConnectDropdown leader={tenure.leader} label="Contact" />}
      </div>
    </li>
  )
}

/** Popup matching the President & Vice President spotlight card with desktop arrows, mobile swipe, and Cancel. */
function ExecutiveSpotlightModal({
  office,
  offices,
  onSelect,
  onClose,
}: {
  office: CurrentOffice
  offices: CurrentOffice[]
  onSelect: (office: CurrentOffice) => void
  onClose: () => void
}) {
  const prefersReduced = useReducedMotion()
  const [direction, setDirection] = useState(1)
  const [zoomPhoto, setZoomPhoto] = useState<string | null>(null)
  const touchStartRef = useRef<{ x: number; y: number } | null>(null)
  const tenure = office.current
  const currentIndex = offices.findIndex((o) => o.slug === office.slug)
  const total = offices.length

  const goPrev = useCallback(() => {
    if (total <= 1 || currentIndex < 0) return
    setDirection(-1)
    const prevIdx = (currentIndex - 1 + total) % total
    onSelect(offices[prevIdx])
  }, [currentIndex, offices, onSelect, total])

  const goNext = useCallback(() => {
    if (total <= 1 || currentIndex < 0) return
    setDirection(1)
    const nextIdx = (currentIndex + 1) % total
    onSelect(offices[nextIdx])
  }, [currentIndex, offices, onSelect, total])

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

  if (!tenure) return null

  return createPortal(
    <div
      className="fixed inset-0 z-[2000] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="exec-popup-name"
        className="flex w-full max-w-2xl items-center justify-center gap-4"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Desktop Left Navigation Arrow */}
        {total > 1 && (
          <button
            type="button"
            onClick={goPrev}
            aria-label="Previous executive"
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
            aria-label="Cancel and close executive popup"
            className="absolute right-6 top-6 z-20 flex h-11 w-11 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-md transition-colors hover:bg-black/80"
          >
            <X size={18} aria-hidden />
          </button>

          <AnimatePresence mode="wait" custom={direction}>
            <motion.div
              key={office.slug}
              custom={direction}
              initial={prefersReduced ? { opacity: 0 } : { opacity: 0, x: direction * 36 }}
              animate={{ opacity: 1, x: 0 }}
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0, x: direction * -36 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="exec-photo-frame group relative">
                {tenure.leader.photo_url ? (
                  <button
                    type="button"
                    onClick={() => setZoomPhoto(tenure.leader.photo_url)}
                    aria-label={`Magnify photo of ${tenure.leader.full_name}`}
                    className="block h-full w-full cursor-zoom-in focus-visible:outline-none"
                  >
                    <img
                      src={tenure.leader.photo_url}
                      alt={tenure.leader.full_name}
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
                      {initials(tenure.leader.full_name)}
                    </span>
                    <span className="mt-2 text-xs font-semibold uppercase tracking-widest text-white/85">
                      {office.name}
                    </span>
                  </div>
                )}

                <span className="exec-pill pointer-events-none absolute left-3 top-3">
                  <Star size={13} className="fill-white text-white" aria-hidden />
                  {tenure.session_label}
                </span>
              </div>

              <blockquote className="mt-3 flex items-start gap-2 rounded-2xl bg-sunken px-3.5 py-2.5 text-xs leading-relaxed text-fg-muted">
                <Quote size={14} className="mt-0.5 shrink-0 text-link" aria-hidden />
                <span>{getOfficeQuote(office)}</span>
              </blockquote>

              <div className="flex flex-wrap items-center justify-between gap-3 px-1 pb-1 pt-3.5">
                <div className="flex min-w-0 flex-[1_1_11rem] items-center gap-3">
                  <div className="relative shrink-0">
                    {tenure.leader.photo_url ? (
                      <img
                        src={tenure.leader.photo_url}
                        alt=""
                        aria-hidden
                        className="h-10 w-10 rounded-full object-cover object-top"
                      />
                    ) : (
                      <span
                        aria-hidden
                        className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-strong text-xs font-bold text-white"
                      >
                        {initials(tenure.leader.full_name)}
                      </span>
                    )}
                    <span
                      aria-hidden
                      className="absolute bottom-0 right-0 h-3 w-3 rounded-full bg-success ring-2 ring-card"
                    />
                  </div>

                  <div className="min-w-0">
                    <p id="exec-popup-name" className="flex items-center gap-1 text-base font-bold text-fg">
                      <span className="min-w-0">{tenure.leader.full_name}</span>
                      <BadgeCheck size={16} className="shrink-0 text-success" aria-label="Verified executive" />
                    </p>
                    <p className="text-xs text-fg-muted">
                      {[office.name, tenure.leader.level, tenure.leader.department].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                </div>

                <ConnectDropdown leader={tenure.leader} label="Contact" />
              </div>
            </motion.div>
          </AnimatePresence>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-line px-1 pt-3">
            <div className="flex items-center gap-3 text-xs font-medium text-fg-muted">
              <Link to={`/leadership/students/${office.slug}`} className="link-underline text-xs">
                Office History <ArrowRight size={13} aria-hidden />
              </Link>
              {total > 1 && (
                <span>
                  {currentIndex + 1} / {total}
                  <span className="ml-2 md:hidden">· Swipe</span>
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

        {/* Desktop Right Navigation Arrow */}
        {total > 1 && (
          <button
            type="button"
            onClick={goNext}
            aria-label="Next executive"
            className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-full border border-white/25 bg-black/60 text-white shadow-float backdrop-blur-md transition-transform duration-150 hover:scale-105 hover:bg-black/85 md:flex"
          >
            <ChevronRight size={22} aria-hidden />
          </button>
        )}
      </div>
      <ImageLightbox
        src={zoomPhoto}
        name={tenure.leader.full_name}
        subtitle={[office.name, tenure.leader.level, tenure.leader.department].filter(Boolean).join(' · ')}
        onClose={() => setZoomPhoto(null)}
      />
    </div>,
    document.body,
  )
}

/** Dedicated page to meet all current BASSA Faculty Executives. */
export default function Executives() {
  const { data, error, loading, retry } = useApi<CurrentOffice[]>('/leadership/current/')
  const [selectedOffice, setSelectedOffice] = useState<CurrentOffice | null>(null)

  const activeSession = data?.find((o) => o.current)?.current?.session_label
  const activeOffices = data?.filter((o) => o.current !== null) ?? []
  const leadOffices = data?.filter((o) => o.slug === 'president' || o.slug === 'vice-president') ?? []
  const councilOffices = data?.filter((o) => o.slug !== 'president' && o.slug !== 'vice-president') ?? []

  return (
    <>
      <PageHero
        title="Meet the Executives"
        subtitle={
          activeSession
            ? `The current ${activeSession} BASSA Executive Council serving students across the Faculty.`
            : 'The current BASSA Executive Council serving students across the Faculty.'
        }
        image="/images/newds.webp"
        crumbs={[{ label: 'Executives' }]}
      />

      {loading && (
        <section className="exec-stage px-4 py-12 sm:px-8 sm:py-16">
          <div className="mx-auto max-w-[1400px]">
            <SkeletonCards count={6} />
          </div>
        </section>
      )}

      {error && (
        <section className="px-4 py-12 sm:px-8 sm:py-16">
          <div className="mx-auto max-w-[1400px]">
            <ErrorState onRetry={retry} />
          </div>
        </section>
      )}

      {data && data.length === 0 && (
        <section className="px-4 py-12 sm:px-8 sm:py-16">
          <div className="mx-auto max-w-[1400px]">
            <EmptyState title="No executive offices have been published yet." />
          </div>
        </section>
      )}

      {data && data.length > 0 && (
        <>
          {leadOffices.length > 0 && (
            <ScrollSection>
            <section className="exec-stage px-4 py-12 sm:px-8 sm:py-16">
              <div className="mx-auto max-w-[1100px]">
                <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                  <div>
                    <h2 className="text-3xl font-bold tracking-tight text-heading sm:text-4xl">
                      <TypewriterText text="Executive Leadership" />
                    </h2>
                    <p className="mt-2 max-w-2xl text-fg-muted">
                      Leading the association and representing students before Faculty management
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2.5">
                    <Link to="/leadership/students?view=past" className="btn-outline px-4 py-2 text-sm">
                      <History size={ICON.sm} aria-hidden />
                      Past Executives
                    </Link>
                    <Link to="/leadership/students/president" className="btn-maroon px-4 py-2 text-sm">
                      Office History
                      <ArrowRight size={ICON.sm} aria-hidden />
                    </Link>
                  </div>
                </div>
                <ul className="mx-auto grid max-w-[820px] gap-8 sm:grid-cols-2">
                  {leadOffices.map((office) => (
                    <ExecutiveSpotlightCard
                      key={office.slug}
                      office={office}
                      onSelect={setSelectedOffice}
                    />
                  ))}
                </ul>
              </div>
            </section>
            </ScrollSection>
          )}

          {councilOffices.length > 0 && (
            <ScrollSection>
            <section className="bg-sunken px-4 py-12 sm:px-8 sm:py-16">
              <div className="mx-auto max-w-[1400px]">
                <SectionHeading
                  title="Executive Council"
                  subtitle="Secretariat, finance, publicity, student welfare, socials, sports, and protocol"
                  align="left"
                />
                <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {councilOffices.map((office) => (
                    <ExecutiveCard
                      key={office.slug}
                      office={office}
                      onSelect={setSelectedOffice}
                    />
                  ))}
                </ul>
              </div>
            </section>
            </ScrollSection>
          )}
        </>
      )}

      <section aria-label="Related leadership pages" className="mx-auto max-w-[1400px] px-4 py-12 sm:px-8 sm:py-16">
        <div className="grid gap-6 md:grid-cols-3">
          <Link to="/leadership/students?view=past" className="card card-interactive flex flex-col justify-between p-6">
            <div>
              <span className="icon-disc mb-4">
                <History size={ICON.lg} aria-hidden />
              </span>
              <h2 className="text-xl font-bold text-success">Past Executives</h2>
              <p className="mt-2 text-fg-muted">Explore every past BASSA executive session and handover history.</p>
            </div>
            <span className="link-underline mt-5">
              View Archive <ArrowRight size={ICON.sm} aria-hidden />
            </span>
          </Link>

          <Link to="/leadership/staff" className="card card-interactive flex flex-col justify-between p-6">
            <div>
              <span className="icon-disc mb-4">
                <Building2 size={ICON.lg} aria-hidden />
              </span>
              <h2 className="text-xl font-bold text-success">Faculty Staff &amp; HODs</h2>
              <p className="mt-2 text-fg-muted">Find academic staff, Heads of Department, and official contacts.</p>
            </div>
            <span className="link-underline mt-5">
              Staff Directory <ArrowRight size={ICON.sm} aria-hidden />
            </span>
          </Link>

          <Link to="/alumni" className="card card-interactive flex flex-col justify-between p-6">
            <div>
              <span className="icon-disc mb-4">
                <Award size={ICON.lg} aria-hidden />
              </span>
              <h2 className="text-xl font-bold text-success">BASSA Alumni</h2>
              <p className="mt-2 text-fg-muted">Connect with graduates from Basic &amp; Applied Sciences making an impact.</p>
            </div>
            <span className="link-underline mt-5">
              Meet Our Alumni <ArrowRight size={ICON.sm} aria-hidden />
            </span>
          </Link>
        </div>
      </section>

      {selectedOffice && (
        <ExecutiveSpotlightModal
          office={selectedOffice}
          offices={activeOffices}
          onSelect={setSelectedOffice}
          onClose={() => setSelectedOffice(null)}
        />
      )}
    </>
  )
}
