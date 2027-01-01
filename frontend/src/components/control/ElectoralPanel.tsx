import { CheckCircle2, Landmark, Plus, XCircle } from 'lucide-react'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { apiPatch, apiPost, useApi } from '../../lib/api'
import { formatNaira } from '../../lib/format'
import { ICON } from '../../lib/icons'
import { useRealtimeRefresh } from '../../lib/realtime'
import { currentSession } from '../../lib/session'
import { EmptyState, ErrorState, SkeletonCards } from '../ui/States'

interface ElectoralOverview {
  config: {
    faculty_bank_name: string
    faculty_account_name: string
    faculty_account_number: string
    electoral_rules: string
  }
  departments: { id: number; name: string }[]
  elections: {
    id: number
    title: string
    election_type: string
    election_type_label: string
    session_label: string
    description: string
    nominations_open: boolean
    voting_open: boolean
    show_results: boolean
    positions: {
      id: number
      title: string
      department_name: string | null
      min_cgpa: string
      form_fee_naira: string
    }[]
  }[]
  applications: {
    id: number
    full_name: string
    matric_number: string
    position_title: string
    election_title: string
    department_name: string | null
    student_class: string
    cgpa: string
    payment_reference: string
    amount_naira: string
    payment_status: string
    screening_status: string
    screening_notes: string
    vote_count: number
  }[]
}

const inputClass =
  'w-full rounded-xl border-2 border-line bg-card px-4 py-2.5 text-sm text-fg outline-none transition-colors focus:border-link'

export default function ElectoralPanel({
  section,
  onChanged,
}: {
  section: 'elections' | 'candidates' | 'settings'
  onChanged?: () => void
}) {
  const overview = useApi<ElectoralOverview>('/control/electoral/overview/')
  useRealtimeRefresh('election', overview.refreshSilent)

  // New election form
  const [title, setTitle] = useState('')
  const [type, setType] = useState('FACULTY')
  const [sessionLabel, setSessionLabel] = useState(currentSession)
  const [description, setDescription] = useState('')

  // New position form
  const [posElectionId, setPosElectionId] = useState('')
  const [posTitle, setPosTitle] = useState('')
  const [posFee, setPosFee] = useState('5000')
  const [posCgpa, setPosCgpa] = useState('3.00')

  // Bank config state
  const [bankName, setBankName] = useState('')
  const [acctName, setAcctName] = useState('')
  const [acctNumber, setAcctNumber] = useState('')
  const [savedMsg, setSavedMsg] = useState<string | null>(null)

  async function toggleElectionFlag(id: number, field: 'nominations_open' | 'voting_open' | 'show_results', next: boolean) {
    await apiPatch(`/control/electoral/elections/${id}/`, { [field]: next })
    overview.retry()
    onChanged?.()
  }

  async function createElection(e: FormEvent) {
    e.preventDefault()
    if (!title.trim() || !description.trim()) return
    await apiPost('/control/electoral/elections/', {
      title: title.trim(),
      election_type: type,
      session_label: sessionLabel.trim(),
      description: description.trim(),
    })
    setTitle('')
    setDescription('')
    setSavedMsg('Election created.')
    overview.retry()
    onChanged?.()
  }

  async function createPosition(e: FormEvent) {
    e.preventDefault()
    if (!posElectionId || !posTitle.trim()) return
    await apiPost('/control/electoral/positions/', {
      election_id: Number(posElectionId),
      title: posTitle.trim(),
      form_fee_naira: posFee,
      min_cgpa: posCgpa,
    })
    setPosTitle('')
    setSavedMsg('Electoral position added.')
    overview.retry()
    onChanged?.()
  }

  async function updateCandidate(id: number, payload: { payment_status?: string; screening_status?: string }) {
    await apiPatch(`/control/electoral/applications/${id}/`, payload)
    overview.retry()
    onChanged?.()
  }

  async function saveBankConfig(e: FormEvent) {
    e.preventDefault()
    if (!overview.data) return
    await apiPatch('/control/electoral/config/', {
      faculty_bank_name: bankName || overview.data.config.faculty_bank_name,
      faculty_account_name: acctName || overview.data.config.faculty_account_name,
      faculty_account_number: acctNumber || overview.data.config.faculty_account_number,
    })
    setSavedMsg('Faculty electoral bank settings updated.')
    overview.retry()
  }

  if (overview.loading) return <SkeletonCards count={4} />
  if (overview.error) return <ErrorState onRetry={overview.retry} />
  if (!overview.data) return null

  return (
    <div className="space-y-8">
      {savedMsg && (
        <p role="status" className="rounded-xl border border-brand-strong bg-brand-strong/10 px-4 py-3 text-sm font-semibold text-success">
          {savedMsg}
        </p>
      )}

      {/* Elections & Live Toggles */}
      {section === 'elections' && (
      <section className="space-y-4">
        {overview.data.elections.length === 0 && <EmptyState title="No elections yet. Create one below." />}
        <div className="grid gap-4 md:grid-cols-2">
          {overview.data.elections.map((el) => (
            <article key={el.id} className="card space-y-4 p-5">
              <div>
                <p className="eyebrow">{el.election_type_label} · {el.session_label}</p>
                <h4 className="text-lg font-bold text-fg">{el.title}</h4>
                <p className="mt-1 text-xs text-fg-muted">{el.positions.length} positions configured</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => toggleElectionFlag(el.id, 'nominations_open', !el.nominations_open)}
                  className={`min-h-11 rounded-full px-3 text-xs font-bold ${el.nominations_open ? 'bg-brand-strong text-white' : 'border border-line text-fg-muted'}`}
                >
                  Nominations: {el.nominations_open ? 'OPEN' : 'CLOSED'}
                </button>
                <button
                  type="button"
                  onClick={() => toggleElectionFlag(el.id, 'voting_open', !el.voting_open)}
                  className={`min-h-11 rounded-full px-3 text-xs font-bold ${el.voting_open ? 'bg-uat-red text-white' : 'border border-line text-fg-muted'}`}
                >
                  Voting: {el.voting_open ? 'LIVE' : 'CLOSED'}
                </button>
                <button
                  type="button"
                  onClick={() => toggleElectionFlag(el.id, 'show_results', !el.show_results)}
                  className={`min-h-11 rounded-full px-3 text-xs font-bold ${el.show_results ? 'bg-uat-blue text-white' : 'border border-line text-fg-muted'}`}
                >
                  Results: {el.show_results ? 'PUBLIC' : 'HIDDEN'}
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>
      )}

      {/* Candidate Screening & Vote Tallies */}
      {section === 'candidates' && (
      <section className="space-y-4">
        {overview.data.applications.length === 0 && <EmptyState title="No candidates yet." />}
        <div className="space-y-3">
          {overview.data.applications.map((app) => (
            <article key={app.id} className="card flex flex-col gap-4 p-5 lg:flex-row lg:items-center lg:justify-between">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="eyebrow">{app.position_title}</span>
                  <span className="rounded-full bg-canvas px-2.5 py-0.5 font-mono font-bold text-fg">{app.matric_number}</span>
                  <span className="rounded-full bg-canvas px-2.5 py-0.5 font-bold text-link">CGPA {app.cgpa}</span>
                  <span className="rounded-full bg-brand-strong/15 px-2.5 py-0.5 font-bold text-success">{app.vote_count} votes</span>
                </div>
                <h4 className="font-bold text-fg">{app.full_name}</h4>
                <p className="text-xs text-fg-muted">
                  {app.election_title} · Form Fee {formatNaira(app.amount_naira)} · Ref: {app.payment_reference}
                </p>
                <p className="text-xs">
                  Payment: <strong>{app.payment_status}</strong> · Screening: <strong>{app.screening_status}</strong>
                </p>
              </div>

              <div className="flex flex-wrap gap-2 shrink-0">
                {app.payment_status !== 'PAID' && (
                  <button type="button" onClick={() => updateCandidate(app.id, { payment_status: 'PAID' })} className="btn-outline px-3 py-1.5 text-xs">
                    Verify Payment
                  </button>
                )}
                <button type="button" onClick={() => updateCandidate(app.id, { screening_status: 'APPROVED' })} className="btn-outline px-3 py-1.5 text-xs">
                  <CheckCircle2 size={14} aria-hidden /> Approve Ballot
                </button>
                <button type="button" onClick={() => updateCandidate(app.id, { screening_status: 'REJECTED' })} className="btn-outline px-3 py-1.5 text-xs text-signal">
                  <XCircle size={14} aria-hidden /> Reject
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>
      )}

      {/* Create Election, Position & Bank Config */}
      {section === 'elections' && (
      <div className="grid gap-6 lg:grid-cols-2">
        <form onSubmit={createElection} className="card space-y-3 p-5">
          <h4 className="font-bold text-heading">Create New Election</h4>
          <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Election title" className={inputClass} />
          <select value={type} onChange={(e) => setType(e.target.value)} className={inputClass}>
            <option value="FACULTY">Faculty Election</option>
            <option value="DEPARTMENTAL">Departmental Election</option>
            <option value="SENATE">Senate Election</option>
            <option value="CLASS_REP">Class Rep Election</option>
          </select>
          <input value={sessionLabel} onChange={(e) => setSessionLabel(e.target.value)} placeholder="2026/2027" className={inputClass} />
          <textarea required rows={2} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Description" className={inputClass} />
          <button type="submit" className="btn-maroon w-full text-xs">
            <Plus size={14} aria-hidden /> Create Election
          </button>
        </form>

        <form onSubmit={createPosition} className="card space-y-3 p-5">
          <h4 className="font-bold text-heading">Add Electoral Position</h4>
          <select required value={posElectionId} onChange={(e) => setPosElectionId(e.target.value)} className={inputClass}>
            <option value="">Choose election…</option>
            {overview.data.elections.map((el) => (
              <option key={el.id} value={el.id}>{el.title}</option>
            ))}
          </select>
          <input required value={posTitle} onChange={(e) => setPosTitle(e.target.value)} placeholder="Position title (e.g. PRO)" className={inputClass} />
          <div className="grid grid-cols-2 gap-2">
            <input value={posFee} onChange={(e) => setPosFee(e.target.value)} placeholder="Form fee NGN" className={inputClass} />
            <input value={posCgpa} onChange={(e) => setPosCgpa(e.target.value)} placeholder="Min CGPA" className={inputClass} />
          </div>
          <button type="submit" className="btn-maroon w-full text-xs">
            <Plus size={14} aria-hidden /> Add Position
          </button>
        </form>

      </div>
      )}

      {section === 'settings' && (
        <form onSubmit={saveBankConfig} className="card max-w-xl space-y-3 p-5">
          <h4 className="flex items-center gap-2 font-bold text-heading">
            <Landmark size={ICON.sm} aria-hidden /> Faculty Form Account
          </h4>
          <input
            value={bankName || overview.data.config.faculty_bank_name}
            onChange={(e) => setBankName(e.target.value)}
            placeholder="Bank name"
            className={inputClass}
          />
          <input
            value={acctName || overview.data.config.faculty_account_name}
            onChange={(e) => setAcctName(e.target.value)}
            placeholder="Account name"
            className={inputClass}
          />
          <input
            value={acctNumber || overview.data.config.faculty_account_number}
            onChange={(e) => setAcctNumber(e.target.value)}
            placeholder="Account number"
            className={inputClass}
          />
          <button type="submit" className="btn-outline w-full text-xs">Save Bank Config</button>
        </form>
      )}
    </div>
  )
}
