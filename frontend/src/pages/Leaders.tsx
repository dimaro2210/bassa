import { ArrowRight, Phone, Quote } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import Avatar from '../components/ui/Avatar'
import PageHero from '../components/ui/PageHero'
import { EmptyState, ErrorState, SkeletonCards } from '../components/ui/States'
import { useApi } from '../lib/api'
import { formatTenure } from '../lib/format'
import { ICON } from '../lib/icons'
import type { CurrentOffice, Tenure } from '../lib/types'

type View = 'current' | 'past'

function ViewToggle({ view, onChange }: { view: View; onChange: (view: View) => void }) {
  const option = (value: View, label: string) => (
    <button
      type="button"
      aria-pressed={view === value}
      onClick={() => onChange(value)}
      className={`min-h-11 flex-1 rounded-full px-6 font-semibold transition-colors duration-150 sm:flex-none ${
        view === value ? 'bg-uat-blue text-white shadow-sm' : 'text-fg hover:bg-link/10'
      }`}
    >
      {label}
    </button>
  )
  return (
    <div role="group" aria-label="Show leaders" className="mb-8 flex gap-1 rounded-full bg-card p-1 shadow-card sm:inline-flex">
      {option('current', 'Current')}
      {option('past', 'Past')}
    </div>
  )
}

function CurrentLeaders() {
  const { data, error, loading, retry } = useApi<CurrentOffice[]>('/leadership/current/')
  if (loading) return <SkeletonCards count={6} />
  if (error) return <ErrorState onRetry={retry} />
  if (!data || data.length === 0) return <EmptyState title="No offices have been added yet." />

  return (
    <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {data.map((office) => {
        const tenure = office.current
        return (
          <li key={office.slug} className={`card flex flex-col p-6 ${tenure ? '' : 'border-2 border-dashed border-line shadow-none'}`}>
            <p className="eyebrow mb-4">{office.name}</p>
            {tenure ? (
              <>
                <div className="flex items-center gap-4">
                  <Avatar
                    name={tenure.leader.full_name}
                    photoUrl={tenure.leader.photo_url}
                    zoomable
                    subtitle={[office.name, tenure.session_label, tenure.leader.department].filter(Boolean).join(' · ')}
                  />
                  <div className="min-w-0">
                    <Link
                      to={`/leadership/students/people/${tenure.leader.id}`}
                      className="inline-flex min-h-11 items-center text-lg font-bold text-success hover:underline"
                    >
                      {tenure.leader.full_name}
                    </Link>
                    <p className="text-sm text-fg-muted">
                      {tenure.session_label}
                      {tenure.leader.department ? `, ${tenure.leader.department}` : ''}
                    </p>
                  </div>
                </div>
                {tenure.philosophy && (
                  <blockquote className="mt-4 flex gap-2 text-fg-muted">
                    <Quote size={ICON.sm} className="mt-1 shrink-0 text-uat-rose" aria-hidden />
                    <span className="line-clamp-3">{tenure.philosophy}</span>
                  </blockquote>
                )}
              </>
            ) : (
              <p className="text-fg-muted">This office is vacant at the moment.</p>
            )}
            <div className="mt-auto pt-5">
              <Link to={`/leadership/students/${office.slug}`} className="link-underline">
                Office History <ArrowRight size={ICON.sm} aria-hidden />
              </Link>
            </div>
          </li>
        )
      })}
    </ul>
  )
}

function PastLeaders() {
  const { data, error, loading, retry } = useApi<Tenure[]>('/leadership/past/')
  if (loading) return <SkeletonCards count={3} />
  if (error) return <ErrorState onRetry={retry} />
  if (!data || data.length === 0) return <EmptyState title="No past leaders are on record yet." />

  const sessions = new Map<string, Tenure[]>()
  for (const tenure of data) {
    sessions.set(tenure.session_label, [...(sessions.get(tenure.session_label) ?? []), tenure])
  }

  return (
    <div className="space-y-10">
      {[...sessions.entries()].map(([session, tenures]) => (
        <section key={session} aria-labelledby={`session-${session}`}>
          <h2 id={`session-${session}`} className="mb-4 text-2xl font-bold text-heading">
            {session} Session
          </h2>
          <ul className="card divide-y divide-line">
            {tenures.map((tenure) => (
              <li key={tenure.id} className="flex items-center gap-4 p-4 sm:p-5">
                <Avatar
                  name={tenure.leader.full_name}
                  photoUrl={tenure.leader.photo_url}
                  zoomable
                  subtitle={[tenure.office.name, tenure.session_label, tenure.leader.department].filter(Boolean).join(' · ')}
                />
                <div className="min-w-0 flex-1">
                  <Link
                    to={`/leadership/students/people/${tenure.leader.id}`}
                    className="inline-flex min-h-11 items-center font-bold hover:underline"
                  >
                    {tenure.leader.full_name}
                  </Link>
                  <Link
                    to={`/leadership/students/${tenure.office.slug}`}
                    className="flex min-h-11 items-center text-sm font-semibold text-link hover:underline"
                  >
                    {tenure.office.name}
                  </Link>
                  <p className="text-sm text-fg-muted">{formatTenure(tenure.start_date, tenure.end_date)}</p>
                  {(tenure.leader.phone || tenure.leader.whatsapp) && (
                    <p className="mt-1 flex items-center gap-1.5 text-xs font-mono font-semibold text-link">
                      <Phone size={12} aria-hidden />
                      {tenure.leader.phone || tenure.leader.whatsapp}
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

/** S9: current executives, with a toggle to every past office holder. */
export default function Leaders() {
  const [params, setParams] = useSearchParams()
  const view: View = params.get('view') === 'past' ? 'past' : 'current'

  return (
    <>
      <PageHero
        title="Student Leaders"
        subtitle="The students who serve BASSA now, and everyone who has served before them."
        image="/images/newds.webp"
        crumbs={[{ label: 'Student Leaders' }]}
      />
      <section className="bg-sunken px-4 py-10 sm:px-8 sm:py-14">
        <div className="mx-auto max-w-[1400px]">
          <ViewToggle view={view} onChange={(next) => setParams(next === 'past' ? { view: 'past' } : {}, { replace: true })} />
          {view === 'current' ? <CurrentLeaders /> : <PastLeaders />}
        </div>
      </section>
    </>
  )
}
