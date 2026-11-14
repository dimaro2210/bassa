import {
  BookOpen,
  Building2,
  CalendarDays,
  FileText,
  Megaphone,
  Search,
  ShieldAlert,
  Sparkles,
  UserRound,
  Users,
} from 'lucide-react'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import HeroSlider from '../components/home/HeroSlider'
import QuickLinkCard from '../components/home/QuickLinkCard'
import type { QuickLink } from '../components/home/QuickLinkCard'
import ScamBanner from '../components/home/ScamBanner'
import SectionHeading from '../components/ui/SectionHeading'
import { EmptyState, ErrorState, SkeletonCards } from '../components/ui/States'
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

function SearchStrip() {
  const [query, setQuery] = useState('')
  const navigate = useNavigate()

  function submit(event: FormEvent) {
    event.preventDefault()
    const q = query.trim()
    navigate(q ? `/search?q=${encodeURIComponent(q)}` : '/search')
  }

  return (
    <div className="relative z-10 mx-auto -mt-8 max-w-3xl px-4">
      <form
        role="search"
        onSubmit={submit}
        className="flex items-center gap-2 rounded-full bg-card p-2 shadow-float"
      >
        <Search size={ICON.lg} className="ml-3 shrink-0 text-link" aria-hidden />
        <label htmlFor="home-search" className="sr-only">
          Search Bassa
        </label>
        <input
          id="home-search"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search departments, staff, notices..."
          className="min-h-11 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-fg-muted"
        />
        <button type="submit" className="btn-maroon px-5">
          Search
        </button>
      </form>
    </div>
  )
}

function StatsBand() {
  const { data } = useApi<HubStats>('/stats/')
  const items = [
    { label: 'Departments', value: data?.departments },
    { label: 'Programmes', value: data?.programmes },
    { label: 'Academic Staff', value: data?.staff },
  ]
  return (
    <section aria-label="Faculty at a glance" className="bg-brand-strong px-4 py-2 text-white sm:py-4">
      <dl className="mx-auto grid max-w-[1100px] grid-cols-3 gap-2">
        {items.map((item) => (
          <div key={item.label} className="flex flex-col-reverse px-1 py-5 text-center sm:p-8">
            <dt className="text-sm sm:text-xl">{item.label}</dt>
            <dd className="mb-1 text-3xl font-bold tabular-nums text-shadow-stat sm:text-4xl">
              {item.value ?? <span className="skeleton mx-auto block h-9 w-10 bg-white/25" aria-label="Loading" />}
            </dd>
          </div>
        ))}
      </dl>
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
      <HeroSlider />
      <SearchStrip />

      <section className="bg-sunken -mt-7 px-4 pb-16 pt-20 sm:px-8 sm:pb-20 sm:pt-24">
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
