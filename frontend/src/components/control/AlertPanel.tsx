import { AlertOctagon, Banknote, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { apiDelete, apiPatch, apiPost, useApi } from '../../lib/api'
import { formatDate, formatNaira } from '../../lib/format'
import { ICON } from '../../lib/icons'
import { useRealtimeRefresh } from '../../lib/realtime'
import { EmptyState, ErrorState, SkeletonCards } from '../ui/States'

interface SafetyReportRow {
  id: number
  /** An anonymous report this admin has not opened yet. Opening it is recorded. */
  locked: boolean
  tracking_id: string
  category_label: string
  urgency: string
  urgency_label: string
  accused_role_label: string
  location_or_department: string
  description: string
  is_anonymous: boolean
  contact_name: string
  contact_email: string
  contact_phone: string
  status: string
  status_label: string
  public_response: string
  internal_notes: string
  created_at: string
}

interface FeedbackRow {
  id: number
  tracking_id: string
  category_label: string
  message: string
  reference: string
  is_anonymous: boolean
  contact_name: string
  contact_email: string
  status: string
  status_label: string
  public_response: string
  internal_notes: string
  is_overdue: boolean
  created_at: string
}

interface ScamsOverview {
  schedule: {
    session_label: string
    fees: { id: number; name: string; applies_to: string; amount_naira: string; notes: string }[]
  } | null
  red_flags: { id: number; title: string; explanation: string }[]
  channels: { id: number; name: string; description: string; url: string }[]
}

type AlertTab = 'safety' | 'voice' | 'scams'

const inputClass =
  'w-full rounded-xl border-2 border-line bg-card px-4 py-2.5 text-sm text-fg outline-none transition-colors focus:border-link'

export default function AlertPanel({ tab, onChanged }: { tab: AlertTab; onChanged?: () => void }) {
  const safety = useApi<{ statuses: { value: string; label: string }[]; results: SafetyReportRow[] }>('/control/alert/safety-reports/')
  const voice = useApi<{ statuses: { value: string; label: string }[]; results: FeedbackRow[] }>('/control/alert/feedback/')
  const scams = useApi<ScamsOverview>('/control/alert/scams/')
  useRealtimeRefresh(['safety', 'voice'], () => {
    safety.refreshSilent()
    voice.refreshSilent()
  })

  // Anonymous reports a Super admin opened on the record, for this visit only.
  const [opened, setOpened] = useState<Record<number, SafetyReportRow>>({})
  const safetyRows = safety.data?.results.map((r) => (r.locked && opened[r.id] ? opened[r.id] : r))

  async function openReport(id: number) {
    try {
      const full = await apiPost<SafetyReportRow>(`/control/alert/safety-reports/${id}/open/`)
      if (full) setOpened((prev) => ({ ...prev, [id]: full }))
    } catch (err) {
      setSafetyError(err instanceof Error ? err.message : 'The report could not be opened.')
    }
  }

  // Active editor state for Safety & Voice items
  const [editingSafetyId, setEditingSafetyId] = useState<number | null>(null)
  const [safetyStatus, setSafetyStatus] = useState('UNDER_REVIEW')
  const [safetyPublicReply, setSafetyPublicReply] = useState('')
  const [safetyInternal, setSafetyInternal] = useState('')
  const [safetyError, setSafetyError] = useState<string | null>(null)

  const [editingVoiceId, setEditingVoiceId] = useState<number | null>(null)
  const [voiceStatus, setVoiceStatus] = useState('UNDER_REVIEW')
  const [voicePublicReply, setVoicePublicReply] = useState('')
  const [voiceInternal, setVoiceInternal] = useState('')
  const [voiceError, setVoiceError] = useState<string | null>(null)

  // Scam Red Flag / Fee creation
  const [rfTitle, setRfTitle] = useState('')
  const [rfExplanation, setRfExplanation] = useState('')
  const [feeName, setFeeName] = useState('')
  const [feeApplies, setFeeApplies] = useState('All students')
  const [feeAmount, setFeeAmount] = useState('')

  function openSafetyEditor(row: SafetyReportRow) {
    setEditingSafetyId(row.id)
    setSafetyStatus(row.status)
    setSafetyPublicReply(row.public_response)
    setSafetyInternal(row.internal_notes)
    setSafetyError(null)
  }

  async function saveSafetyUpdate(e: FormEvent, id: number) {
    e.preventDefault()
    setSafetyError(null)
    try {
      await apiPatch(`/control/alert/safety-reports/${id}/`, {
        status: safetyStatus,
        public_response: safetyPublicReply,
        internal_notes: safetyInternal,
        assign_to_me: true,
      })
      setEditingSafetyId(null)
      if (opened[id]) void openReport(id)
      safety.retry()
      onChanged?.()
    } catch (err) {
      setSafetyError(err instanceof Error ? err.message : 'Failed to update report.')
    }
  }

  function openVoiceEditor(row: FeedbackRow) {
    setEditingVoiceId(row.id)
    setVoiceStatus(row.status)
    setVoicePublicReply(row.public_response)
    setVoiceInternal(row.internal_notes)
    setVoiceError(null)
  }

  async function saveVoiceUpdate(e: FormEvent, id: number) {
    e.preventDefault()
    setVoiceError(null)
    try {
      await apiPatch(`/control/alert/feedback/${id}/`, {
        status: voiceStatus,
        public_response: voicePublicReply,
        internal_notes: voiceInternal,
        assign_to_me: true,
      })
      setEditingVoiceId(null)
      voice.retry()
      onChanged?.()
    } catch (err) {
      setVoiceError(err instanceof Error ? err.message : 'Failed to update submission.')
    }
  }

  async function addRedFlag(e: FormEvent) {
    e.preventDefault()
    if (!rfTitle.trim() || !rfExplanation.trim()) return
    await apiPost('/control/alert/red-flags/', { title: rfTitle.trim(), explanation: rfExplanation.trim() })
    setRfTitle('')
    setRfExplanation('')
    scams.retry()
  }

  async function deleteRedFlag(id: number) {
    await apiDelete(`/control/alert/red-flags/${id}/`)
    scams.retry()
  }

  async function addFee(e: FormEvent) {
    e.preventDefault()
    if (!feeName.trim() || !feeAmount.trim()) return
    await apiPost('/control/alert/fees/', { name: feeName.trim(), applies_to: feeApplies.trim(), amount_naira: feeAmount.trim() })
    setFeeName('')
    setFeeAmount('')
    scams.retry()
  }

  async function deleteFee(id: number) {
    await apiDelete(`/control/alert/fees/${id}/`)
    scams.retry()
  }

  return (
    <div className="space-y-6">
      {tab === 'safety' && (
        <div className="space-y-4">
          {safety.loading && <SkeletonCards count={3} />}
          {safety.error && <ErrorState onRetry={safety.retry} />}
          {safety.data && safety.data.results.length === 0 && <EmptyState title="No safety reports submitted yet." />}
          {safetyRows?.map((r) => (
            <article key={r.id} className={`card space-y-4 p-5 ${r.urgency === 'URGENT' ? 'border-l-4 border-l-uat-red' : ''}`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono font-bold text-fg">{r.tracking_id}</span>
                    <span className="eyebrow">{r.category_label}</span>
                    {r.urgency === 'URGENT' && (
                      <span className="rounded-full bg-uat-red px-2.5 py-0.5 font-bold text-white">URGENT</span>
                    )}
                    <span className="rounded-full bg-canvas px-2.5 py-0.5 font-bold text-fg-muted">{r.status_label}</span>
                  </div>
                  <p className="mt-1 text-xs text-fg-muted">
                    Involved: {r.accused_role_label}
                    {r.location_or_department ? ` · ${r.location_or_department}` : ''} · {formatDate(r.created_at)}
                  </p>
                </div>
                {!r.locked && (
                  <button type="button" onClick={() => openSafetyEditor(r)} className="btn-outline px-4 py-1.5 text-xs">
                    Review / Respond
                  </button>
                )}
              </div>

              {r.locked ? (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-canvas p-4">
                  <p className="text-sm text-fg-muted">This report is anonymous. Opening it is added to the activity list.</p>
                  <button type="button" onClick={() => void openReport(r.id)} className="btn-outline">
                    Open report
                  </button>
                </div>
              ) : (
                <p className="whitespace-pre-line rounded-xl bg-canvas p-4 text-sm text-fg">{r.description}</p>
              )}

              {!r.is_anonymous && (r.contact_name || r.contact_email || r.contact_phone) && (
                <p className="text-xs text-fg-muted">
                  <strong>Reporter Contact:</strong> {r.contact_name} {r.contact_email} {r.contact_phone}
                </p>
              )}

              {editingSafetyId === r.id && (
                <form onSubmit={(e) => saveSafetyUpdate(e, r.id)} className="space-y-3 rounded-xl border border-line bg-canvas p-4">
                  {safetyError && <p className="text-sm font-bold text-signal">{safetyError}</p>}
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-bold uppercase text-fg-muted">Status</label>
                      <select value={safetyStatus} onChange={(e) => setSafetyStatus(e.target.value)} className={inputClass}>
                        {safety.data?.statuses.map((s) => (
                          <option key={s.value} value={s.value}>
                            {s.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold uppercase text-fg-muted">
                      Public Update (visible to student via tracking ID)
                    </label>
                    <textarea rows={3} value={safetyPublicReply} onChange={(e) => setSafetyPublicReply(e.target.value)} className={inputClass} />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold uppercase text-fg-muted">
                      Internal Moderator Notes (private)
                    </label>
                    <textarea rows={2} value={safetyInternal} onChange={(e) => setSafetyInternal(e.target.value)} className={inputClass} />
                  </div>
                  <div className="flex gap-2">
                    <button type="submit" className="btn-maroon px-4 py-2 text-xs">Save Action</button>
                    <button type="button" onClick={() => setEditingSafetyId(null)} className="btn-outline px-4 py-2 text-xs">Cancel</button>
                  </div>
                </form>
              )}
            </article>
          ))}
        </div>
      )}

      {tab === 'voice' && (
        <div className="space-y-4">
          {voice.loading && <SkeletonCards count={3} />}
          {voice.error && <ErrorState onRetry={voice.retry} />}
          {voice.data && voice.data.results.length === 0 && <EmptyState title="No Student Voice messages yet." />}
          {voice.data?.results.map((item) => (
            <article key={item.id} className="card space-y-3 p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono font-bold">{item.tracking_id}</span>
                    <span className="eyebrow">{item.category_label}</span>
                    <span className="rounded-full bg-canvas px-2.5 py-0.5 font-bold text-fg-muted">{item.status_label}</span>
                    {item.is_overdue && <span className="rounded-full bg-uat-red px-2.5 py-0.5 font-bold text-white">Overdue</span>}
                  </div>
                  <p className="mt-1 text-xs text-fg-muted">Received {formatDate(item.created_at)}</p>
                </div>
                <button type="button" onClick={() => openVoiceEditor(item)} className="btn-outline px-4 py-1.5 text-xs">
                  Reply / Update
                </button>
              </div>
              <p className="whitespace-pre-line rounded-xl bg-canvas p-4 text-sm text-fg">{item.message}</p>

              {editingVoiceId === item.id && (
                <form onSubmit={(e) => saveVoiceUpdate(e, item.id)} className="space-y-3 rounded-xl border border-line bg-canvas p-4">
                  {voiceError && <p className="text-sm font-bold text-signal">{voiceError}</p>}
                  <div>
                    <label className="mb-1 block text-xs font-bold uppercase text-fg-muted">Status</label>
                    <select value={voiceStatus} onChange={(e) => setVoiceStatus(e.target.value)} className={inputClass}>
                      {voice.data?.statuses.map((s) => (
                        <option key={s.value} value={s.value}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold uppercase text-fg-muted">Public Response</label>
                    <textarea rows={3} value={voicePublicReply} onChange={(e) => setVoicePublicReply(e.target.value)} className={inputClass} />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold uppercase text-fg-muted">Internal Notes</label>
                    <textarea rows={2} value={voiceInternal} onChange={(e) => setVoiceInternal(e.target.value)} className={inputClass} />
                  </div>
                  <div className="flex gap-2">
                    <button type="submit" className="btn-maroon px-4 py-2 text-xs">Save Reply</button>
                    <button type="button" onClick={() => setEditingVoiceId(null)} className="btn-outline px-4 py-2 text-xs">Cancel</button>
                  </div>
                </form>
              )}
            </article>
          ))}
        </div>
      )}

      {tab === 'scams' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="card space-y-4 p-6">
            <h3 className="flex items-center gap-2 text-lg font-bold text-heading">
              <AlertOctagon size={ICON.md} aria-hidden /> Scam Red Flags
            </h3>
            <form onSubmit={addRedFlag} className="space-y-3 rounded-xl bg-canvas p-4">
              <input value={rfTitle} onChange={(e) => setRfTitle(e.target.value)} placeholder="Red flag title" className={inputClass} />
              <textarea rows={2} value={rfExplanation} onChange={(e) => setRfExplanation(e.target.value)} placeholder="Why students should watch out" className={inputClass} />
              <button type="submit" className="btn-maroon px-4 py-2 text-xs">
                <Plus size={14} aria-hidden /> Add Red Flag
              </button>
            </form>
            <ul className="space-y-2">
              {scams.data?.red_flags.map((rf) => (
                <li key={rf.id} className="flex items-start justify-between gap-3 rounded-xl border border-line p-3">
                  <div>
                    <p className="text-sm font-bold">{rf.title}</p>
                    <p className="text-xs text-fg-muted">{rf.explanation}</p>
                  </div>
                  <button type="button" onClick={() => deleteRedFlag(rf.id)} aria-label={`Delete ${rf.title}`} className="text-signal hover:opacity-80">
                    <Trash2 size={15} aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          </section>

          <section className="card space-y-4 p-6">
            <h3 className="flex items-center gap-2 text-lg font-bold text-heading">
              <Banknote size={ICON.md} aria-hidden /> Official Fees ({scams.data?.schedule?.session_label ?? 'None'})
            </h3>
            <form onSubmit={addFee} className="grid gap-2 rounded-xl bg-canvas p-4 sm:grid-cols-3">
              <input value={feeName} onChange={(e) => setFeeName(e.target.value)} placeholder="Fee name" className={inputClass} />
              <input value={feeApplies} onChange={(e) => setFeeApplies(e.target.value)} placeholder="Applies to" className={inputClass} />
              <input value={feeAmount} onChange={(e) => setFeeAmount(e.target.value)} placeholder="Amount (NGN)" type="number" className={inputClass} />
              <button type="submit" className="btn-maroon px-4 py-2 text-xs sm:col-span-3">
                <Plus size={14} aria-hidden /> Add Official Fee Row
              </button>
            </form>
            <ul className="space-y-2">
              {scams.data?.schedule?.fees.map((f) => (
                <li key={f.id} className="flex items-center justify-between gap-3 rounded-xl border border-line p-3 text-sm">
                  <div>
                    <p className="font-bold">{f.name}</p>
                    <p className="text-xs text-fg-muted">{f.applies_to}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-bold tabular-nums">{formatNaira(f.amount_naira)}</span>
                    <button type="button" onClick={() => deleteFee(f.id)} aria-label={`Delete ${f.name}`} className="text-signal hover:opacity-80">
                      <Trash2 size={15} aria-hidden />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </div>
  )
}
