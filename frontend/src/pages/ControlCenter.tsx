import {
  Palette,
  Settings2,
  ShieldAlert,
  ShieldCheck,
  Vote,
} from 'lucide-react'
import { useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import AlertPanel from '../components/control/AlertPanel'
import CreativePanel from '../components/control/CreativePanel'
import ElectoralPanel from '../components/control/ElectoralPanel'
import SoftwarePanel from '../components/control/SoftwarePanel'
import PageHero from '../components/ui/PageHero'
import { ErrorState, SkeletonCards, SkeletonText } from '../components/ui/States'
import { useApi } from '../lib/api'
import { ICON } from '../lib/icons'
import { useRealtimeRefresh } from '../lib/realtime'
import type { AdminBranch, ControlOverviewResponse } from '../lib/types'
import { useAuth } from '../lib/useAuth'

const BRANCH_META: Record<
  AdminBranch,
  { label: string; subtitle: string; icon: typeof ShieldCheck }
> = {
  software: {
    label: 'Software / Super Admin',
    subtitle: 'Oversee all branches, create/manage admin accounts, upload Public Info, tenures & audit logs.',
    icon: Settings2,
  },
  creative: {
    label: 'Creative Admin',
    subtitle: 'Publish blog posts, home announcements, portal guides, and moderate Apps & Creatives.',
    icon: Palette,
  },
  alert: {
    label: 'Alert Admin',
    subtitle: 'Manage harassment, bullying & abuse reports, Student Voice replies, and scam warnings.',
    icon: ShieldAlert,
  },
  electoral: {
    label: 'Electoral Admin',
    subtitle: 'Manage elections, candidate screening, form payments, voting gates, and tallies.',
    icon: Vote,
  },
}

export default function ControlCenter() {
  const { me } = useAuth()
  const overview = useApi<ControlOverviewResponse>(me?.authenticated && me.can_open_control ? '/control/overview/' : null)
  useRealtimeRefresh(
    ['publication', 'blog', 'voice', 'safety', 'announcement', 'election', 'showcase'],
    overview.refreshSilent,
  )
  const [selectedBranch, setSelectedBranch] = useState<AdminBranch | null>(null)

  if (me === null) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-16">
        <SkeletonText lines={5} />
      </div>
    )
  }

  if (!me.authenticated) {
    return <Navigate to="/login?next=/control" replace />
  }

  if (me.must_change_password) {
    return <Navigate to="/control/setup" replace />
  }

  const allowedBranches = me.admin_branches ?? []
  if (!me.can_open_control || allowedBranches.length === 0) {
    return (
      <>
        <PageHero title="Control Center" subtitle="Restricted to BASSA admin branches." crumbs={[{ label: 'Control Center' }]} />
        <div className="mx-auto max-w-xl px-4 py-14 text-center">
          <div className="card space-y-4 p-8">
            <ShieldCheck size={ICON.xxl} className="mx-auto text-signal" aria-hidden />
            <h2 className="text-2xl font-bold text-heading">Admin Branch Access Required</h2>
            <p className="text-fg-muted">
              Your account does not belong to Creative Admin, Alert Admin, Electoral Admin, or Software Admin. Ask the Software Admin to assign your branch.
            </p>
            <Link to="/account" className="btn-outline mx-auto">Back to Account</Link>
          </div>
        </div>
      </>
    )
  }

  const activeBranch: AdminBranch =
    selectedBranch && allowedBranches.includes(selectedBranch)
      ? selectedBranch
      : allowedBranches[0]

  const meta = BRANCH_META[activeBranch]
  const m = overview.data?.metrics

  return (
    <>
      <PageHero
        title="BASSA Control Center"
        subtitle={`Signed in as ${me.name}${me.branch_title ? ` · ${me.branch_title}` : ''}`}
        crumbs={[{ to: '/account', label: 'Account' }, { label: 'Control Center' }]}
      />

      <div className="mx-auto max-w-[1380px] space-y-8 px-4 py-10 sm:px-8">
        {/* Branch Access Switcher */}
        <section aria-label="Admin branches" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {allowedBranches.map((branchKey) => {
            const info = BRANCH_META[branchKey]
            const active = activeBranch === branchKey
            const BranchIcon = info.icon
            return (
              <button
                key={branchKey}
                type="button"
                onClick={() => setSelectedBranch(branchKey)}
                className={`card flex items-start gap-3 p-4 text-left transition-all ${
                  active ? 'border-2 border-brand-strong bg-brand-strong/8 shadow-float' : 'hover:border-link/50'
                }`}
              >
                <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${active ? 'bg-brand-strong text-white' : 'bg-canvas text-link'}`}>
                  <BranchIcon size={ICON.md} aria-hidden />
                </span>
                <span className="min-w-0">
                  <span className="block font-bold text-fg">{info.label}</span>
                  <span className="mt-0.5 block line-clamp-2 text-xs text-fg-muted">{info.subtitle}</span>
                </span>
              </button>
            )
          })}
        </section>

        {/* Live Metrics Strip */}
        {overview.loading && <SkeletonCards count={3} />}
        {overview.error && <ErrorState onRetry={overview.retry} />}
        {m && (
          <section aria-label="Branch live counts" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {activeBranch === 'software' && m.software && (
              <>
                <div className="card p-4"><p className="eyebrow">Admin Accounts</p><p className="mt-1 text-2xl font-black text-heading">{m.software.admin_accounts}</p></div>
                <div className="card p-4"><p className="eyebrow">Public Info Bills</p><p className="mt-1 text-2xl font-black text-heading">{m.software.publications}</p></div>
                <div className="card p-4"><p className="eyebrow">Open Privacy Tickets</p><p className="mt-1 text-2xl font-black text-heading">{m.software.open_privacy_requests}</p></div>
                <div className="card p-4"><p className="eyebrow">Audit Events</p><p className="mt-1 text-2xl font-black text-heading">{m.software.audit_events}</p></div>
              </>
            )}
            {activeBranch === 'creative' && m.creative && (
              <>
                <div className="card p-4"><p className="eyebrow">Blog Posts</p><p className="mt-1 text-2xl font-black text-heading">{m.creative.blog_posts}</p></div>
                <div className="card p-4"><p className="eyebrow">Published Notices</p><p className="mt-1 text-2xl font-black text-heading">{m.creative.announcements}</p></div>
                <div className="card p-4"><p className="eyebrow">Portal Guides</p><p className="mt-1 text-2xl font-black text-heading">{m.creative.guides}</p></div>
                <div className="card p-4"><p className="eyebrow">Pending Showcase</p><p className="mt-1 text-2xl font-black text-heading">{m.creative.pending_projects + m.creative.pending_creatives}</p></div>
              </>
            )}
            {activeBranch === 'alert' && m.alert && (
              <>
                <div className="card p-4"><p className="eyebrow">Open Safety Reports</p><p className="mt-1 text-2xl font-black text-signal">{m.alert.open_safety_reports}</p></div>
                <div className="card p-4"><p className="eyebrow">Urgent Threats</p><p className="mt-1 text-2xl font-black text-signal">{m.alert.urgent_safety_reports}</p></div>
                <div className="card p-4"><p className="eyebrow">Open Student Voice</p><p className="mt-1 text-2xl font-black text-heading">{m.alert.open_feedback}</p></div>
              </>
            )}
            {activeBranch === 'electoral' && m.electoral && (
              <>
                <div className="card p-4"><p className="eyebrow">Total Elections</p><p className="mt-1 text-2xl font-black text-heading">{m.electoral.elections}</p></div>
                <div className="card p-4"><p className="eyebrow">Voting Open Now</p><p className="mt-1 text-2xl font-black text-success">{m.electoral.active_voting}</p></div>
                <div className="card p-4"><p className="eyebrow">Pending Screening</p><p className="mt-1 text-2xl font-black text-heading">{m.electoral.pending_screening}</p></div>
              </>
            )}
          </section>
        )}

        {/* Active Branch Workspace */}
        <section aria-label={meta.label} className="space-y-4">
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
            <div>
              <h2 className="text-2xl font-bold text-heading">{meta.label}</h2>
              <p className="text-sm text-fg-muted">{meta.subtitle}</p>
            </div>
            {me.is_superuser && (
              <a href="/admin/" className="btn-outline text-xs">
                Raw Django Admin
              </a>
            )}
          </header>

          {activeBranch === 'creative' && <CreativePanel onChanged={overview.retry} />}
          {activeBranch === 'alert' && <AlertPanel onChanged={overview.retry} />}
          {activeBranch === 'electoral' && <ElectoralPanel onChanged={overview.retry} />}
          {activeBranch === 'software' && <SoftwarePanel onChanged={overview.retry} />}
        </section>
      </div>
    </>
  )
}
