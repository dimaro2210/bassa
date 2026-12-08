import {
  ArrowRight,
  Award,
  BadgeCheck,
  Building2,
  ChevronDown,
  History,
  MessageCircle,
  Phone,
  Quote,
  Star,
  UserRound,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import Avatar from '../components/ui/Avatar'
import PageHero from '../components/ui/PageHero'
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

function ConnectDropdown({ leader }: { leader: LeaderRef }) {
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
        Connect
        <ChevronDown
          size={ICON.sm}
          aria-hidden
          className={`transition-transform duration-150 ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div
          role="menu"
          aria-label={`Connect with ${leader.full_name}`}
          className="absolute bottom-full right-0 z-20 mb-2 w-56 rounded-2xl border border-card-border bg-card p-1.5 shadow-float"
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
 * white rounded outer frame, inset rounded portrait with top-right star pill,
 * bottom mini-avatar + active dot + verified name + dark "Connect" dropdown CTA.
 */
function ExecutiveSpotlightCard({ office }: { office: CurrentOffice }) {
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
        <div className="flex items-center justify-between gap-3 px-1 pb-1 pt-3.5">
          <div className="min-w-0">
            <p className="truncate font-bold text-fg">Position Open</p>
            <p className="truncate text-xs text-fg-muted">{office.name}</p>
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
      {/* Inset portrait container */}
      <div className="exec-photo-frame">
        {tenure.leader.photo_url ? (
          <img
            src={tenure.leader.photo_url}
            alt={tenure.leader.full_name}
            className="h-full w-full object-cover object-top"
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
      </div>

      {/* Footer row: mini avatar + verified name + Connect dropdown */}
      <div className="flex items-center justify-between gap-3 px-1 pb-1 pt-3.5">
        <div className="flex min-w-0 items-center gap-3">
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
                className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-strong text-xs font-bold text-white"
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
            <p className="flex items-center gap-1 truncate text-sm font-bold text-fg sm:text-base">
              <span className="truncate">{tenure.leader.full_name}</span>
              <BadgeCheck size={16} className="shrink-0 text-success" aria-label="Verified executive" />
            </p>
            <p className="truncate text-xs text-fg-muted">
              {[office.name, tenure.leader.level, tenure.leader.department].filter(Boolean).join(' · ')}
            </p>
          </div>
        </div>

        <ConnectDropdown leader={tenure.leader} />
      </div>
    </li>
  )
}

function ExecutiveCard({ office }: { office: CurrentOffice }) {
  const tenure = office.current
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
            <Avatar name={tenure.leader.full_name} photoUrl={tenure.leader.photo_url} size="md" />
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

          {tenure.philosophy && (
            <blockquote className="mt-4 flex gap-2 rounded-xl bg-sunken p-3.5 text-sm text-fg-muted">
              <Quote size={ICON.sm} className="mt-0.5 shrink-0 text-uat-rose" aria-hidden />
              <span>{tenure.philosophy}</span>
            </blockquote>
          )}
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
        {tenure && (
          <Link to={`/leadership/students/people/${tenure.leader.id}`} className="text-sm font-semibold text-link hover:underline">
            View Profile
          </Link>
        )}
      </div>
    </li>
  )
}

/** Dedicated page to meet all current BASSA Faculty Executives. */
export default function Executives() {
  const { data, error, loading, retry } = useApi<CurrentOffice[]>('/leadership/current/')

  const activeSession = data?.find((o) => o.current)?.current?.session_label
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
            <section className="exec-stage px-4 py-12 sm:px-8 sm:py-16">
              <div className="mx-auto max-w-[1100px]">
                <SectionHeading
                  title="Executive Leadership"
                  subtitle="Leading the association and representing students before Faculty management"
                  align="left"
                />
                <ul className="mx-auto grid max-w-[820px] gap-8 sm:grid-cols-2">
                  {leadOffices.map((office) => (
                    <ExecutiveSpotlightCard key={office.slug} office={office} />
                  ))}
                </ul>
              </div>
            </section>
          )}

          {councilOffices.length > 0 && (
            <section className="bg-sunken px-4 py-12 sm:px-8 sm:py-16">
              <div className="mx-auto max-w-[1400px]">
                <SectionHeading
                  title="Executive Council"
                  subtitle="Secretariat, finance, publicity, student welfare, and sports"
                  align="left"
                />
                <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {councilOffices.map((office) => (
                    <ExecutiveCard key={office.slug} office={office} />
                  ))}
                </ul>
              </div>
            </section>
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
    </>
  )
}
