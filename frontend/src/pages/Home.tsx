import {
  BookOpen,
  Building2,
  CalendarDays,
  FileText,
  Megaphone,
  ShieldAlert,
  Sparkles,
  UserRound,
  Users,
} from 'lucide-react'
import { useMemo } from 'react'
import HeroSection from '../components/home/HeroSection'
import QuickLinkCard from '../components/home/QuickLinkCard'
import type { QuickLink } from '../components/home/QuickLinkCard'
import ScamBanner from '../components/home/ScamBanner'

import SectionHeading from '../components/ui/SectionHeading'
import { EmptyState, ErrorState, SkeletonCards } from '../components/ui/States'
import { WarpCarousel } from '../components/ui/warp-carousel'
import type { WarpCard } from '../components/ui/warp-carousel'
import { useApi } from '../lib/api'
import { formatDate } from '../lib/format'
import type { Announcement, HubStats } from '../lib/types'
import { ICON } from '../lib/icons'

const quickLinks: QuickLink[] = [
  {
    to: '/start',
    title: 'Start Here',
    text: 'New to the Faculty? Five short steps to find your way in your first week.',
    action: 'Begin the Checklist',
    icon: Sparkles,
  },
  {
    to: '/tutorials',
    title: 'Portal Guides',
    text: 'Step-by-step help for registration, fees and results on the university portal.',
    action: 'Read the Guides',
    icon: BookOpen,
  },
  {
    to: '/scams',
    title: 'Scam Alert',
    text: 'Official fees and payment channels. Learn the red flags before you pay anyone.',
    action: 'Stay Safe',
    icon: ShieldAlert,
  },
  {
    to: '/voice',
    title: 'Student Voice',
    text: 'Send an idea, suggestion or complaint and follow it with a tracking ID.',
    action: 'Speak Up',
    icon: Megaphone,
  },
  {
    to: '/leadership/students',
    title: 'Student Leaders',
    text: 'Know who represents you now, and everyone who has held each office.',
    action: 'Meet Your Leaders',
    icon: UserRound,
  },
  {
    to: '/departments',
    title: 'Departments',
    text: 'Programmes, Heads of Department and staff for every department.',
    action: 'Explore Departments',
    icon: Building2,
  },
  {
    to: '/leadership/staff',
    title: 'Staff Directory',
    text: 'Find a lecturer by name or department, with official contact details.',
    action: 'Find Staff',
    icon: Users,
  },
  {
    to: '/constitution',
    title: 'Constitution',
    text: 'Read or download the current BASSA constitution and its version date.',
    action: 'Read the Constitution',
    icon: FileText,
  },
]


function readBrandStrong(): string {
  if (typeof window === 'undefined') return 'rgb(46, 125, 87)'
  return getComputedStyle(document.documentElement).getPropertyValue('--brand-strong').trim() || 'rgb(46, 125, 87)'
}

function StatsBand() {
  const { data } = useApi<HubStats>('/stats/')
  const stageBg = useMemo(() => readBrandStrong(), [])

  const cards: WarpCard[] | null = useMemo(() => {
    if (!data) return null
    return [
      {
        title: 'Faculty\nDepartments',
        value: String(data.departments),
        footer: 'Basic & Applied Sciences',
        detail: 'ring',
        numeral: ['#d9fff0', '#74d39d'],
        accent: '#9ef2c5',
        glow: '#4fb383',
        mesh: ['#0b3b29', '#124f38', '#196649', '#2e7d57'],
      },
      {
        title: 'Degree\nProgrammes',
        value: String(data.programmes),
        footer: 'Accredited B.Sc. tracks',
        detail: 'slider',
        labels: ['100L', '400L'],
        numeral: ['#cce8ff', '#8cbcea'],
        accent: '#8cbcea',
        glow: '#2980b9',
        mesh: ['#0f2847', '#163f6e', '#1a5490', '#2577ad'],
      },
      {
        title: 'Academic\nStaff',
        value: String(data.staff),
        footer: 'Lecturers & HOD contacts',
        detail: 'cross',
        labels: ['Directory', 'HOD', 'Staff'],
        numeral: ['#ffdce8', '#f4a093'],
        accent: '#f4a093',
        glow: '#b92965',
        mesh: ['#4f0e17', '#731621', '#901a24', '#b92965'],
      },
      {
        title: 'Recent\nNotices',
        value: String(data.announcements),
        footer: 'Faculty & BASSA updates',
        detail: 'wave',
        numeral: ['#e6f8f1', '#7fe8ff'],
        accent: '#7fe8ff',
        glow: '#399067',
        mesh: ['#0e1f1c', '#14332d', '#1c4d41', '#2e7d57'],
      },
    ]
  }, [data])

  return (
    <section aria-label="Faculty at a glance" className="bg-brand-strong px-4 py-12 text-white sm:py-16">
      <div className="mx-auto max-w-[1100px]">
        <div className="mb-4 text-center">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Faculty at a Glance</h2>
          <p className="mt-1 text-sm text-white/85">
            Drag, click a side card, or use arrow keys to explore live faculty counts
          </p>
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
            <WarpCarousel
              cards={cards}
              background={stageBg}
              step={1}
              interval={4}
              ariaLabel="Faculty at a glance stat cards"
            />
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

function Announcements() {
  const { data, error, loading, retry } = useApi<Announcement[]>('/announcements/?limit=3')
  return (
    <section className="mx-auto max-w-[1400px] px-4 py-16 sm:px-8 sm:py-20">
      <SectionHeading title="Latest Announcements" subtitle="News from the Faculty and BASSA" />
      {loading && <SkeletonCards count={3} />}
      {error && <ErrorState onRetry={retry} />}
      {data && data.length === 0 && <EmptyState title="No announcements yet." />}
      {data && data.length > 0 && (
        <ul className="grid gap-6 md:grid-cols-3">
          {data.map((item) => (
            <li key={item.id} className="card flex flex-col p-6 sm:p-8">
              <p className="mb-3 flex items-center gap-2 text-sm font-semibold text-link">
                <CalendarDays size={ICON.sm} aria-hidden />
                <time dateTime={item.published_at}>{formatDate(item.published_at)}</time>
              </p>
              <h3 className="mb-2 text-xl font-bold text-success">{item.title}</h3>
              <p className="leading-relaxed text-fg-muted">{item.body}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export default function Home() {
  return (
    <>
      <h1 className="sr-only">Bassa: Basic and Applied Sciences Student Association</h1>
      <ScamBanner />
      <HeroSection />

      <section className="bg-sunken px-4 pb-16 pt-16 sm:px-8 sm:pb-20 sm:pt-20">
        <SectionHeading title="Quick Access" subtitle="Everything you need at your fingertips" />
        <div className="mx-auto grid max-w-[1400px] gap-3 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3 lg:gap-8 2xl:grid-cols-4">
          {quickLinks.map((link) => (
            <QuickLinkCard key={link.to} {...link} />
          ))}
        </div>
      </section>

      <StatsBand />
      <Announcements />
    </>
  )
}
