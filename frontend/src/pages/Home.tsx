import {
  ArrowRight,
  ArrowUpRight,
  BookOpenCheck,
  CalendarCheck2,
  CalendarDays,
  FileText,
  Hash,
  Lock,
  LogIn,
  Megaphone,
  ShieldAlert,
  Sparkles,
  Users,
  X,
} from 'lucide-react'
import { Suspense, lazy, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import HeroSection from '../components/home/HeroSection'

import { FloatingElement, ScrollSection, TypewriterText } from '../components/ui/ScrollMotion'
import SectionHeading from '../components/ui/SectionHeading'
import { EmptyState, ErrorState, SkeletonCards } from '../components/ui/States'
import type { TiltStackCard } from '../components/ui/tilt-stack-scroll'
import type { WarpCard } from '../components/ui/warp-carousel'
import { useApi } from '../lib/api'
import { formatDate } from '../lib/format'
import { useRealtimeRefresh } from '../lib/realtime'
import type { Announcement, HubStats } from '../lib/types'
import { ICON } from '../lib/icons'
import { useAuth } from '../lib/useAuth'

// Both bring heavy animation code, so they load after the page itself.
const TiltStackScroll = lazy(() => import('../components/ui/tilt-stack-scroll'))
const WarpCarousel = lazy(() => import('../components/ui/warp-carousel'))

const quickAccessCards: TiltStackCard[] = [
  {
    title: 'Student Hub',
    kicker: 'Downloads · Portal · IT Defense',
    description: 'Download portal slides & guides, watch video walkthroughs, and learn from past IT & SIWES defense students.',
    image: '/images/student-hub.webp',
    alt: 'African university students walking across campus',
    tags: ['Download Point', 'Slides & Videos', 'IT Defense'],
    cta: 'Open Student Hub',
    href: '/start',
    accent: '#1a5490',
  },
  {
    title: 'Portal Guides',
    kicker: 'Registration · Fees',
    description: 'Step-by-step help for registration, fees and results on the university portal.',
    image: '/images/library.webp',
    alt: 'University library study space',
    tags: ['Course Form', 'School Fees', 'Results'],
    cta: 'Read the Guides',
    href: '/tutorials',
    accent: '#2563eb',
  },
  {
    title: 'Public Information',
    kicker: 'Digital Wall · Flyers & Videos',
    description: 'Official school circulars, association bills, student club posters, and event videos with live alerts.',
    image: '/images/student-hub.webp',
    alt: 'University students reading public campus announcements',
    tags: ['School Bills', 'Posters & Video', 'Live Alerts'],
    cta: 'Open Noticeboard',
    href: '/publications',
    accent: '#15803d',
  },
  {
    title: 'Safety Alert',
    kicker: 'Bullying · Threats · Misconduct',
    description: 'Confidentially report physical or cyber bullying, threats, cheating, or lecturer harassment.',
    image: '/images/safety-support.webp',
    alt: 'Campus welfare counselor supporting a student with a protective shield',
    tags: ['Anonymous', 'Anti-Bullying', 'Tracking ID'],
    cta: 'Report Safely',
    href: '/alert',
    accent: '#dc2626',
  },
  {
    title: 'Student Voice',
    kicker: 'Feedback · Welfare',
    description: 'Send an idea, suggestion or complaint and follow it with a tracking ID.',
    image: '/images/student-voice.webp',
    alt: 'African university students sharing ideas and speaking up on campus',
    tags: ['Anonymous Option', 'Tracking ID', 'Direct Reply'],
    cta: 'Speak Up',
    href: '/voice',
    accent: '#1a5490',
  },
  {
    title: 'Current Executives',
    kicker: '2026/2027 Council',
    description: 'Meet the students currently leading BASSA and serving the Faculty.',
    image: '/images/newds.webp',
    alt: 'BASSA executive leadership at ceremony',
    tags: ['President & Exco', 'WhatsApp & Call', 'Manifestos'],
    cta: 'Meet the Executives',
    href: '/executives',
    accent: '#111827',
  },
  {
    title: 'Voting Portal',
    kicker: 'Elections · Nominations',
    description: 'Vote in Faculty, Departmental, Senate and Class Rep elections, or apply for office.',
    image: '/images/voting-ballot.webp',
    alt: 'Casting a ballot during a student election',
    tags: ['Matric Login', 'One-Time Ballot', 'System Tally'],
    cta: 'Go to Voting',
    href: '/voting',
    accent: '#1a5490',
  },
  {
    title: 'Apps & Creatives',
    kicker: 'Faculty App Store · Creatives',
    description: 'Discover & download apps built by FBAS students or connect with designers, photographers & creators.',
    image: '/images/apps-creatives.webp',
    alt: 'University students building software and projects in a computer lab',
    tags: ['App Store', 'Downloads', 'Social Handles'],
    cta: 'Explore Showcase',
    href: '/showcase',
    accent: '#15803d',
  },
  {
    title: 'BASSA Alumni',
    kicker: 'Graduates Network',
    description: 'Discover graduates from the Faculty, their careers, and advice.',
    image: '/images/alumni-graduation.webp',
    alt: 'University graduates celebrating in academic gowns and caps',
    tags: ['Career Paths', 'Alumni Advice', 'Class Archive'],
    cta: 'Explore Alumni',
    href: '/alumni',
    accent: '#111827',
  },
  {
    title: 'Departments',
    kicker: 'Basic & Applied Sciences',
    description: 'Programmes, Heads of Department and staff for every department.',
    image: '/images/science-lab.webp',
    alt: 'African science students conducting laboratory research',
    tags: ['10 Departments', 'HOD Info', 'Curriculum'],
    cta: 'Explore Departments',
    href: '/departments',
    accent: '#1a5490',
  },
  {
    title: 'Staff Directory',
    kicker: 'Academic Faculty',
    description: 'Find a lecturer by name or department, with official contact details.',
    image: '/images/academic-staff.webp',
    alt: 'University lecturer teaching students in a lecture hall',
    tags: ['Lecturers', 'HOD Contacts', 'Departments'],
    cta: 'Find Staff',
    href: '/leadership/staff',
    accent: '#2563eb',
  },
  {
    title: 'Constitution',
    kicker: 'Governance · PDF',
    description: 'Read or download the current BASSA constitution and its version date.',
    image: '/images/constitution-gavel.webp',
    alt: 'Governance gavel resting beside a constitution book',
    tags: ['Read Online', 'PDF Download', 'Student Rights'],
    cta: 'Read the Constitution',
    href: '/constitution',
    accent: '#111827',
  },
]


function StatsBand() {
  const { data, refreshSilent } = useApi<HubStats>('/stats/')
  useRealtimeRefresh(['announcement', 'publication'], refreshSilent)
  const stageBg = '#0f172a'

  const cards: WarpCard[] | null = useMemo(() => {
    if (!data) return null
    return [
      {
        title: 'Faculty\nDepartments',
        value: String(data.departments),
        footer: 'Basic & Applied Sciences',
        detail: 'ring',
        numeral: ['#ffffff', '#93c5fd'],
        accent: '#60a5fa',
        mesh: ['#0b1220', '#0f1b33', '#152a52', '#1a5490'],
      },
      {
        title: 'Degree\nProgrammes',
        value: String(data.programmes),
        footer: 'Accredited B.Sc. tracks',
        detail: 'slider',
        labels: ['100L', '400L'],
        numeral: ['#ffffff', '#cbd5e1'],
        accent: '#93c5fd',
        mesh: ['#111827', '#1e293b', '#27364d', '#334155'],
      },
      {
        title: 'Academic\nStaff',
        value: String(data.staff),
        footer: 'Lecturers & HOD contacts',
        detail: 'cross',
        labels: ['Directory', 'HOD', 'Staff'],
        numeral: ['#ffffff', '#fca5a5'],
        accent: '#dc2626',
        mesh: ['#111827', '#1f2937', '#3f1d24', '#7f1d1d'],
      },
      {
        title: 'Recent\nNotices',
        value: String(data.announcements),
        footer: 'Faculty & BASSA updates',
        detail: 'wave',
        numeral: ['#ffffff', '#86efac'],
        accent: '#16a34a',
        mesh: ['#0b0f17', '#111827', '#143326', '#166534'],
      },
    ]
  }, [data])

  return (
    <section
      aria-label="Faculty at a glance"
      className="overflow-hidden rounded-[28px] border border-line bg-[#0f172a] px-4 py-12 text-white shadow-card sm:rounded-[36px] sm:py-16"
    >
      <div className="mx-auto max-w-[1100px]">
        <div className="mb-4 text-center">
          <FloatingElement amplitude={10}>
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              <TypewriterText text="Faculty at a Glance" />
            </h2>
            <p className="mt-1 text-sm text-white/85">
              Drag, click a side card, or use arrow keys to explore live faculty counts
            </p>
          </FloatingElement>
        </div>

        {data && (
          <dl className="sr-only">
            <div>
              <dt>Departments</dt>
              <dd>{data.departments}</dd>
            </div>
            <div>
              <dt>Programmes</dt>
              <dd>{data.programmes}</dd>
            </div>
            <div>
              <dt>Academic Staff</dt>
              <dd>{data.staff}</dd>
            </div>
            <div>
              <dt>Recent Notices</dt>
              <dd>{data.announcements}</dd>
            </div>
          </dl>
        )}

        {cards ? (
          <div className="mx-auto h-[420px] w-full max-w-[900px] sm:h-[460px]">
            <Suspense fallback={null}>
              <WarpCarousel
                cards={cards}
                background={stageBg}
                warp={0}
                step={1}
                interval={4}
                ariaLabel="Faculty at a glance stat cards"
              />
            </Suspense>
          </div>
        ) : (
          <div className="mx-auto flex h-[420px] max-w-[900px] items-center justify-center sm:h-[460px]">
            <div className="skeleton h-80 w-64 bg-white/20" aria-label="Loading faculty stats" />
          </div>
        )}
      </div>
    </section>
  )
}

const bannerThemes = ['blush', 'graphite', 'ice'] as const

function formatShortDate(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return 'Notice'
  return d.toLocaleDateString('en-NG', { day: 'numeric', month: 'short' })
}

function getNoticePresentation(item: Announcement, index: number) {
  const lower = `${item.title} ${item.body}`.toLowerCase()
  const variant = bannerThemes[index % bannerThemes.length]

  let wordmarkTop = 'FACULTY'
  let wordmarkBottom = 'BULLETIN'
  let tags = ['Faculty', 'BASSA', 'Students']
  let IconComponent = Megaphone

  if (lower.includes('fresher') || lower.includes('orientation')) {
    wordmarkTop = "FRESHERS'"
    wordmarkBottom = 'ORIENTATION'
    tags = ['Freshers', 'Orientation', 'Faculty']
    IconComponent = Sparkles
  } else if (lower.includes('course') || lower.includes('registration') || lower.includes('portal')) {
    wordmarkTop = 'PORTAL'
    wordmarkBottom = 'DEADLINE'
    tags = ['Portal', 'Course Reg', 'All Levels']
    IconComponent = BookOpenCheck
  } else if (lower.includes('meeting') || lower.includes('assembly') || lower.includes('session')) {
    wordmarkTop = 'BASSA'
    wordmarkBottom = 'MEETING'
    tags = ['BASSA', 'General', '2026/2027']
    IconComponent = Users
  } else if (lower.includes('exam') || lower.includes('timetable') || lower.includes('calendar')) {
    wordmarkTop = 'ACADEMIC'
    wordmarkBottom = 'SCHEDULE'
    tags = ['Exams', 'Timetable', 'Academic']
    IconComponent = CalendarCheck2
  } else {
    const words = item.title.trim().split(/\s+/).filter(Boolean)
    if (words.length >= 2) {
      wordmarkTop = words[0].replace(/[^a-z0-9']/gi, '').toUpperCase() || 'BASSA'
      wordmarkBottom = words[1].replace(/[^a-z0-9']/gi, '').toUpperCase() || 'NOTICE'
    }
  }

  return {
    variant,
    wordmarkTop,
    wordmarkBottom,
    tags,
    IconComponent,
    shortDate: formatShortDate(item.published_at),
    noticeCode: String(index + 1).padStart(2, '0'),
  }
}

function Announcements() {
  const { data, error, loading, retry, refreshSilent } = useApi<Announcement[]>('/announcements/?limit=3')
  useRealtimeRefresh('announcement', refreshSilent)
  const [activeNotice, setActiveNotice] = useState<Announcement | null>(null)

  useEffect(() => {
    if (!activeNotice) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveNotice(null)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [activeNotice])

  return (
    <section
      aria-labelledby="announcements-heading"
      className="announcements-static-section px-4 py-14 sm:px-8 sm:py-20"
    >
      <div className="relative z-[1] mx-auto max-w-[1260px]">
        <p className="mb-2 text-center text-xs font-semibold uppercase tracking-[0.22em] text-white/75">
          Faculty &amp; BASSA Bulletin
        </p>
        <SectionHeading
          id="announcements-heading"
          tone="inverse"
          title="Latest Announcements"
          subtitle="News from the Faculty and BASSA"
        />

        {loading && <SkeletonCards count={3} />}
        {error && <ErrorState onRetry={retry} />}
        {data && data.length === 0 && <EmptyState title="No announcements yet." />}
        {data && data.length > 0 && (
          <ul className="grid gap-6 md:grid-cols-3">
            {data.map((item, idx) => {
              const meta = getNoticePresentation(item, idx)
              const BannerIcon = meta.IconComponent
              return (
                <li key={item.id} className="ui-notice-card">
                  {/* Top visual banner inset matching UI Card design */}
                  <div className={`ui-notice-banner ui-notice-banner--${meta.variant}`}>
                    <div
                      className={`flex h-12 w-12 items-center justify-center rounded-2xl ${
                        meta.variant === 'graphite'
                          ? 'border border-white/20 bg-white/10 text-white'
                          : 'bg-current/10'
                      }`}
                    >
                      <BannerIcon size={24} strokeWidth={2.2} aria-hidden />
                    </div>
                    <div className="max-w-full leading-none">
                      <span className="block font-mono text-xs font-semibold tracking-[0.26em] opacity-80">
                        {meta.wordmarkTop}
                      </span>
                      <span className="ui-notice-word mt-1.5 block font-black tracking-tight">
                        {meta.wordmarkBottom}
                      </span>
                    </div>
                  </div>

                  {/* Lower dark body */}
                  <div className="flex flex-1 flex-col justify-between px-3 pb-2.5 pt-4">
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <h3 className="text-lg font-bold leading-snug tracking-tight text-fg">
                          {item.title}
                        </h3>
                        <button
                          type="button"
                          onClick={() => setActiveNotice(item)}
                          aria-label={`Open full notice: ${item.title}`}
                          className="ui-notice-icon-pill shrink-0"
                        >
                          <FileText size={15} aria-hidden />
                        </button>
                      </div>

                      <p className="mt-2.5 line-clamp-3 text-sm leading-relaxed text-fg-muted">
                        {item.body}
                      </p>
                    </div>

                    <div className="mt-4">
                      {/* Tag chips row */}
                      <div className="ui-notice-divider flex flex-wrap items-center gap-1.5 pt-3">
                        {meta.tags.map((tag) => (
                          <span key={tag} className="ui-notice-chip">
                            {tag}
                          </span>
                        ))}
                        <span aria-hidden className="px-0.5 text-xs text-fg-muted/40">
                          |
                        </span>
                        <span className="ui-notice-chip">Official</span>
                      </div>

                      {/* Bottom metric pills + Read CTA */}
                      <div className="ui-notice-divider mt-3 flex flex-wrap items-center justify-between gap-2 pt-3">
                        <div className="flex items-center gap-1.5">
                          <span className="ui-notice-chip">
                            <CalendarDays size={12} aria-hidden />
                            <time dateTime={item.published_at}>{meta.shortDate}</time>
                          </span>
                          <span aria-hidden className="text-xs text-fg-muted/40">
                            |
                          </span>
                          <span className="ui-notice-chip">
                            <Hash size={12} aria-hidden />
                            {meta.noticeCode}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => setActiveNotice(item)}
                          className="ui-notice-cta"
                        >
                          Read notice
                          <ArrowUpRight size={14} aria-hidden />
                        </button>
                      </div>
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </div>

      {/* Full notice modal */}
      {activeNotice && (
        <div
          className="fixed inset-0 z-[2000] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={() => setActiveNotice(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="notice-modal-title"
            className="relative max-h-[85dvh] w-full max-w-lg overflow-y-auto rounded-[28px] border border-line bg-card p-6 text-fg shadow-float sm:p-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-link">
                  <CalendarDays size={ICON.sm} aria-hidden />
                  <time dateTime={activeNotice.published_at}>{formatDate(activeNotice.published_at)}</time>
                </p>
                <h3 id="notice-modal-title" className="mt-2 text-2xl font-bold text-heading">
                  {activeNotice.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveNotice(null)}
                aria-label="Close notice"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line bg-card text-fg transition-colors hover:bg-line/40"
              >
                <X size={ICON.md} aria-hidden />
              </button>
            </div>

            <p className="mt-4 whitespace-pre-line text-base leading-relaxed text-fg-muted">
              {activeNotice.body}
            </p>

            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => setActiveNotice(null)}
                className="btn-maroon px-6 py-2.5 text-sm"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}

function GuestAccessPreview() {
  return (
    <section
      aria-labelledby="guest-gate-title"
      className="mx-auto w-full max-w-[1160px] px-2 py-8 sm:py-12"
    >
      <div className="card p-6 sm:p-10">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl space-y-3">
            <span className="inline-flex items-center gap-2 rounded-full bg-brand-strong/12 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-success">
              <Lock size={13} aria-hidden />
              Student Member Access
            </span>
            <h2 id="guest-gate-title" className="text-2xl font-bold text-heading sm:text-3xl">
              <TypewriterText text="Log In to Unlock the Full BASSA Hub" />
            </h2>
            <p className="text-sm leading-relaxed text-fg-muted sm:text-base">
              Guests can view basic Faculty details and use Safety Alert to report bullying, threats, or harassment. Sign in with your UAT Matric Number to unlock the Student Hub downloads &amp; IT defense videos, all 10 Departments, Executives, Voting Portal, Alumni, Constitution, and Student Voice.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link to="/login" className="btn-maroon">
              <LogIn size={ICON.md} aria-hidden />
              Log In / Sign Up
            </Link>
            <Link to="/publications" className="btn-outline">
              <Megaphone size={ICON.md} aria-hidden />
              Public Info
            </Link>
            <Link to="/alert" className="btn-outline">
              <ShieldAlert size={ICON.md} aria-hidden />
              Safety Alert
            </Link>
          </div>
        </div>

        <div className="mt-8 grid gap-4 border-t border-line pt-6 sm:grid-cols-3">
          <Link to="/publications" className="card card-interactive flex items-center justify-between gap-4 p-5">
            <div>
              <p className="eyebrow">Digital Wall</p>
              <h3 className="mt-1 font-bold text-fg">Public Information</h3>
              <p className="mt-0.5 text-xs text-fg-muted">Official school circulars, flyers &amp; event videos without wall clutter.</p>
            </div>
            <ArrowRight size={ICON.md} className="shrink-0 text-success" aria-hidden />
          </Link>
          <Link to="/about" className="card card-interactive flex items-center justify-between gap-4 p-5">
            <div>
              <p className="eyebrow">Public Overview</p>
              <h3 className="mt-1 font-bold text-fg">About the Faculty</h3>
              <p className="mt-0.5 text-xs text-fg-muted">Read Faculty overview, Dean&apos;s welcome &amp; official contacts.</p>
            </div>
            <ArrowRight size={ICON.md} className="shrink-0 text-link" aria-hidden />
          </Link>
          <Link to="/alert" className="card card-interactive flex items-center justify-between gap-4 p-5">
            <div>
              <p className="eyebrow">Student Protection</p>
              <h3 className="mt-1 font-bold text-fg">Confidential Safety Alert</h3>
              <p className="mt-0.5 text-xs text-fg-muted">Report bullying, threats, cheating, or lecturer harassment anonymously.</p>
            </div>
            <ArrowRight size={ICON.md} className="shrink-0 text-signal" aria-hidden />
          </Link>
        </div>
      </div>
    </section>
  )
}

export default function Home() {
  const { me } = useAuth()

  return (
    <div className="mx-auto flex max-w-[1460px] flex-col gap-5 px-2.5 py-3 sm:gap-7 sm:px-5 sm:py-5">
      <h1 className="sr-only">Bassa: Basic and Applied Sciences Student Association</h1>
      <HeroSection />

      {me?.authenticated ? (
        <>
          <Suspense
            fallback={<div style={{ height: `calc(62svh * ${quickAccessCards.length})` }} aria-hidden />}
          >
            <TiltStackScroll
              eyebrow="Quick Access"
              heading="Everything you need at your fingertips"
              cards={quickAccessCards}
              stepHeight="62svh"
            />
          </Suspense>

          <ScrollSection>
            <StatsBand />
          </ScrollSection>

          <ScrollSection>
            <Announcements />
          </ScrollSection>
        </>
      ) : (
        <ScrollSection>
          <GuestAccessPreview />
        </ScrollSection>
      )}
    </div>
  )
}
