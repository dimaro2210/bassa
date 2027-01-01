import { useState } from 'react'
import type { FormEvent } from 'react'
import { apiPatch, apiPost, useApi } from '../../lib/api'
import { useRealtimeRefresh } from '../../lib/realtime'
import { currentSession } from '../../lib/session'
import type { AuditRow } from '../../lib/types'
import { EmptyState } from '../ui/States'
import { describeAction } from './activity'

interface OfficeRow {
  id: number
  name: string
  current_holder: string | null
  session_label: string | null
}

interface PrivacyRow {
  id: number
  reference: string
  full_name: string
  email: string
  relationship_label: string
  details: string
  status: string
  status_label: string
  resolution_note: string
  created_at: string
}

const inputClass =
  'w-full rounded-xl border-2 border-line bg-card px-4 py-2.5 text-sm text-fg outline-none transition-colors focus:border-link'

/** Super admin pages for office handovers, privacy requests and the activity list. */
export default function SoftwarePanel({ tab }: { tab: 'leadership' | 'privacy' | 'audit' }) {
  const leadership = useApi<{ offices: OfficeRow[] }>(tab === 'leadership' ? '/control/software/leadership/' : null)
  const privacy = useApi<{ statuses: { value: string; label: string }[]; results: PrivacyRow[] }>(
    tab === 'privacy' ? '/control/software/privacy/' : null,
  )
  const audit = useApi<{ results: AuditRow[] }>(tab === 'audit' ? '/control/software/audit/' : null)
  useRealtimeRefresh(['publication', 'blog', 'voice', 'safety', 'announcement', 'election', 'showcase'], () => {
    audit.refreshSilent()
  })

  // Leadership change holder quick form
  const [selectedOfficeId, setSelectedOfficeId] = useState<string>('')
  const [newLeaderName, setNewLeaderName] = useState('')
  const [sessionLabel, setSessionLabel] = useState(currentSession)
  const [startDate, setStartDate] = useState('')
  const [tenureError, setTenureError] = useState<string | null>(null)

  async function changeHolder(e: FormEvent) {
    e.preventDefault()
    setTenureError(null)
    if (!selectedOfficeId || !newLeaderName.trim() || !startDate) {
      setTenureError('Select an office, enter the leader name, and choose start date.')
      return
    }
    try {
      await apiPost(`/control/software/offices/${selectedOfficeId}/change-holder/`, {
        new_leader_name: newLeaderName.trim(),
        session_label: sessionLabel.trim(),
        start_date: startDate,
      })
      setNewLeaderName('')
      leadership.retry()
    } catch (err) {
      setTenureError(err instanceof Error ? err.message : 'Failed to update tenure.')
    }
  }

  async function updatePrivacy(id: number, status: string, resolution_note: string) {
    await apiPatch(`/control/software/privacy/${id}/`, { status, resolution_note })
    privacy.retry()
  }

  return (
    <div className="space-y-6">
      {tab === 'leadership' && (
        <div className="grid gap-6 lg:grid-cols-[minmax(300px,0.9fr)_1.4fr]">
          <form onSubmit={changeHolder} className="card space-y-3 p-6 self-start">
            <h3 className="text-lg font-bold text-heading">Handover / Change Office Holder</h3>
            {tenureError && <p className="text-xs font-bold text-signal">{tenureError}</p>}
            <select required value={selectedOfficeId} onChange={(e) => setSelectedOfficeId(e.target.value)} className={inputClass}>
              <option value="">Select office…</option>
              {leadership.data?.offices.map((o) => (
                <option key={o.id} value={o.id}>{o.name}</option>
              ))}
            </select>
            <input required value={newLeaderName} onChange={(e) => setNewLeaderName(e.target.value)} placeholder="New holder full name" className={inputClass} />
            <input required value={sessionLabel} onChange={(e) => setSessionLabel(e.target.value)} placeholder="2026/2027" className={inputClass} />
            <input required type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className={inputClass} />
            <button type="submit" className="btn-maroon w-full text-xs">Save Audited Handover</button>
          </form>

          <div className="space-y-3">
            {leadership.data?.offices.map((o) => (
              <article key={o.id} className="card flex items-center justify-between gap-4 p-4">
                <div>
                  <h4 className="font-bold text-fg">{o.name}</h4>
                  <p className="text-xs text-fg-muted">
                    {o.current_holder ? `${o.current_holder} (${o.session_label})` : 'Vacant'}
                  </p>
                </div>
                <span className="rounded-full bg-canvas px-3 py-1 text-xs font-bold text-success">Audited</span>
              </article>
            ))}
          </div>
        </div>
      )}

      {tab === 'privacy' && (
        <div className="space-y-3">
          {privacy.data?.results.length === 0 && <EmptyState title="No privacy requests." />}
          {privacy.data?.results.map((req) => (
            <article key={req.id} className="card space-y-2 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-mono text-sm font-bold">{req.reference} · {req.status_label}</p>
                <div className="flex gap-2">
                  <button type="button" onClick={() => updatePrivacy(req.id, 'DONE', 'Completed via Control Center')} className="btn-outline px-3 py-1 text-xs">Mark Done</button>
                  <button type="button" onClick={() => updatePrivacy(req.id, 'DECLINED', 'Declined via Control Center')} className="btn-outline px-3 py-1 text-xs text-signal">Decline</button>
                </div>
              </div>
              <p className="text-xs text-fg-muted">{req.full_name} ({req.email}) · {req.relationship_label}</p>
              <p className="text-sm">{req.details}</p>
            </article>
          ))}
        </div>
      )}

      {tab === 'audit' && (
        <div className="space-y-4">
          <p className="text-fg-muted">The latest 120 actions. Nobody can edit or delete this list.</p>
          <ul className="divide-y divide-line overflow-hidden rounded-card bg-card shadow-card">
            {audit.data?.results.map((row) => (
              <li key={row.id} className="flex flex-wrap justify-between gap-x-4 px-4 py-3 sm:px-5">
                <span className="min-w-0 text-fg [overflow-wrap:anywhere]">
                  <span className="font-semibold">{row.actor}</span> {describeAction(row)}
                </span>
                <time dateTime={row.created_at} className="text-fg-muted">
                  {new Date(row.created_at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}
                </time>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
