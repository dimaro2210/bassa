import {
  Activity,
  Check,
  Copy,
  FileText,
  Globe,
  KeyRound,
  Newspaper,
  Pin,
  Shield,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { apiDelete, apiPatch, apiPost, apiPostForm, useApi } from '../../lib/api'
import { formatDate } from '../../lib/format'
import { ICON } from '../../lib/icons'
import { useRealtimeRefresh } from '../../lib/realtime'
import { currentSession } from '../../lib/session'
import type { AdminAccountRecord, PublicPublication, PublisherType } from '../../lib/types'
import { ErrorState, SkeletonCards } from '../ui/States'
import SiteDetailsCard from './SiteDetailsCard'

type SoftwareTab = 'admins' | 'publications' | 'leadership' | 'privacy' | 'audit' | 'site'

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

interface AuditRow {
  id: number
  action: string
  object_type: string
  object_id: string
  actor: string
  created_at: string
}

const inputClass =
  'w-full rounded-xl border-2 border-line bg-card px-4 py-2.5 text-sm text-fg outline-none transition-colors focus:border-link'

export default function SoftwarePanel({ onChanged }: { onChanged?: () => void }) {
  const [tab, setTab] = useState<SoftwareTab>('admins')

  const admins = useApi<{ results: AdminAccountRecord[] }>('/control/admins/')
  const publications = useApi<{ results: PublicPublication[] }>('/control/software/publications/')
  const leadership = useApi<{ offices: OfficeRow[] }>('/control/software/leadership/')
  const privacy = useApi<{ statuses: { value: string; label: string }[]; results: PrivacyRow[] }>('/control/software/privacy/')
  const audit = useApi<{ results: AuditRow[] }>('/control/software/audit/')
  useRealtimeRefresh(['publication', 'blog', 'voice', 'safety', 'announcement', 'election', 'showcase'], () => {
    publications.refreshSilent()
    audit.refreshSilent()
  })

  // Create Admin form
  const [email, setEmail] = useState('')
  const [fullName, setFullName] = useState('')
  const [branch, setBranch] = useState<'CREATIVE_ADMIN' | 'ALERT_ADMIN' | 'ELECTORAL_ADMIN' | 'SUPER_ADMIN'>('CREATIVE_ADMIN')
  const [branchTitle, setBranchTitle] = useState('')
  const [creatingAdmin, setCreatingAdmin] = useState(false)
  const [adminError, setAdminError] = useState<string | null>(null)
  const [issuedCreds, setIssuedCreds] = useState<{
    email: string
    username: string
    temp?: string
    branch: string
    emailSent?: boolean
    emailError?: string | null
  } | null>(null)
  const [copiedCreds, setCopiedCreds] = useState(false)

  // Public info upload form
  const [pubTitle, setPubTitle] = useState('')
  const [pubType, setPubType] = useState<PublisherType>('SCHOOL')
  const [pubName, setPubName] = useState('')
  const [pubSummary, setPubSummary] = useState('')
  const [pubKind, setPubKind] = useState<'IMAGE' | 'VIDEO'>('IMAGE')
  const [pubFile, setPubFile] = useState<File | null>(null)
  const [pubPinned, setPubPinned] = useState(false)
  const [uploadingPub, setUploadingPub] = useState(false)

  // Leadership change holder quick form
  const [selectedOfficeId, setSelectedOfficeId] = useState<string>('')
  const [newLeaderName, setNewLeaderName] = useState('')
  const [sessionLabel, setSessionLabel] = useState(currentSession)
  const [startDate, setStartDate] = useState('')
  const [tenureError, setTenureError] = useState<string | null>(null)

  async function createAdmin(e: FormEvent) {
    e.preventDefault()
    setAdminError(null)
    setCreatingAdmin(true)
    try {
      const created = await apiPost<AdminAccountRecord>('/control/admins/', {
        email: email.trim(),
        full_name: fullName.trim(),
        branch,
        branch_title: branchTitle.trim(),
      })
      if (created) {
        setIssuedCreds({
          email: created.email,
          username: created.username,
          temp: created.temporary_password,
          branch: created.branch_title || created.branch_label,
          emailSent: created.email_sent,
          emailError: created.email_error,
        })
      }
      setEmail('')
      setFullName('')
      setBranchTitle('')
      admins.retry()
      onChanged?.()
    } catch (err) {
      setAdminError(err instanceof Error ? err.message : 'Could not create admin.')
    } finally {
      setCreatingAdmin(false)
    }
  }

  async function updateAdminBranch(id: number, nextBranch: string) {
    await apiPatch(`/control/admins/${id}/`, { branch: nextBranch })
    admins.retry()
    onChanged?.()
  }

  async function toggleAdminActive(row: AdminAccountRecord) {
    await apiPatch(`/control/admins/${row.id}/`, { is_active: !row.is_active })
    admins.retry()
    onChanged?.()
  }

  async function resetTempPassword(row: AdminAccountRecord) {
    const res = await apiPatch<AdminAccountRecord>(`/control/admins/${row.id}/`, { reset_password: true })
    if (res) {
      setIssuedCreds({
        email: res.email,
        username: res.username,
        temp: res.temporary_password,
        branch: res.branch_title || res.branch_label,
        emailSent: res.email_sent,
        emailError: res.email_error,
      })
    }
    admins.retry()
  }

  async function revokeAdmin(id: number) {
    await apiDelete(`/control/admins/${id}/`)
    admins.retry()
    onChanged?.()
  }

  async function copyIssuedCreds() {
    if (!issuedCreds) return
    const text = `BASSA Admin Login\nRole: ${issuedCreds.branch}\nEmail: ${issuedCreds.email}\nTemporary Password: ${issuedCreds.temp}\n(You will set your own permanent login on first sign-in.)`
    try {
      await navigator.clipboard.writeText(text)
      setCopiedCreds(true)
      window.setTimeout(() => setCopiedCreds(false), 2500)
    } catch {
      // Clipboard blocked
    }
  }

  async function uploadPublication(e: FormEvent) {
    e.preventDefault()
    if (!pubTitle.trim() || !pubName.trim() || !pubFile) return
    setUploadingPub(true)
    try {
      const form = new FormData()
      form.append('title', pubTitle.trim())
      form.append('publisher_type', pubType)
      form.append('publisher_name', pubName.trim())
      form.append('summary', pubSummary.trim())
      form.append('media_kind', pubKind)
      form.append(pubKind === 'IMAGE' ? 'image' : 'video', pubFile)
      form.append('is_pinned', String(pubPinned))
      await apiPostForm('/publications/upload/', form)
      setPubTitle('')
      setPubName('')
      setPubSummary('')
      setPubFile(null)
      publications.retry()
      onChanged?.()
    } finally {
      setUploadingPub(false)
    }
  }

  async function togglePin(pub: PublicPublication) {
    await apiPatch(`/control/software/publications/${pub.id}/`, { is_pinned: !pub.is_pinned })
    publications.retry()
  }

  async function deletePublication(id: number) {
    await apiDelete(`/control/software/publications/${id}/`)
    publications.retry()
    onChanged?.()
  }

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
    onChanged?.()
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2 rounded-2xl border border-line bg-card p-2">
        {(
          [
            { id: 'admins', label: 'Admin Accounts & Branches', icon: UserPlus },
            { id: 'publications', label: 'Public Info Uploads', icon: Newspaper },
            { id: 'site', label: 'Site Details', icon: Globe },
            { id: 'leadership', label: 'Leadership Tenures', icon: Users },
            { id: 'privacy', label: 'Privacy Requests', icon: FileText },
            { id: 'audit', label: 'Audit Log', icon: Activity },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`inline-flex min-h-11 items-center gap-2 rounded-xl px-4 text-sm font-bold transition-colors ${
              tab === item.id ? 'bg-uat-blue text-white' : 'text-fg-muted hover:bg-canvas hover:text-fg'
            }`}
          >
            <item.icon size={ICON.sm} aria-hidden />
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'admins' && (
        <div className="space-y-6">
          {issuedCreds && (
            <div role="status" className="card space-y-3 border-2 border-brand-strong p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="eyebrow">
                    {issuedCreds.temp ? 'Temporary Login Generated (Shown Once)' : 'Temporary Login Dispatched via Email'}
                  </p>
                  <h4 className="text-lg font-bold text-heading">{issuedCreds.branch}</h4>
                </div>
                {issuedCreds.temp && (
                  <button type="button" onClick={copyIssuedCreds} className="btn-outline px-4 py-2 text-xs">
                    {copiedCreds ? <Check size={14} aria-hidden /> : <Copy size={14} aria-hidden />}
                    {copiedCreds ? 'Copied Credentials' : 'Copy Temporary Login'}
                  </button>
                )}
              </div>
              <p className="text-sm">
                Email: <strong className="font-mono">{issuedCreds.email}</strong>
                {issuedCreds.temp ? (
                  <>
                    {' '}· Temporary Password:{' '}
                    <strong className="select-all rounded bg-canvas px-2 py-0.5 font-mono">{issuedCreds.temp}</strong>
                  </>
                ) : null}
              </p>
              {issuedCreds.emailError && (
                <p className="text-xs font-semibold text-signal">{issuedCreds.emailError}</p>
              )}
              <p className="text-xs text-fg-muted">
                {issuedCreds.emailSent
                  ? 'A secure invitation email was sent. On first sign-in, this admin will be required to set their own permanent password and username.'
                  : 'Deliver this one-time password securely. On first sign-in, this admin will be required to set their own permanent password and username.'}
              </p>
            </div>
          )}

          <div className="grid gap-6 lg:grid-cols-[minmax(300px,0.9fr)_1.5fr]">
            <form onSubmit={createAdmin} className="card space-y-4 p-6 self-start">
              <h3 className="flex items-center gap-2 text-lg font-bold text-heading">
                <UserPlus size={ICON.md} aria-hidden /> Create Branch Admin
              </h3>
              {adminError && <p className="text-sm font-bold text-signal">{adminError}</p>}
              <div>
                <label htmlFor="s-adm-name" className="mb-1 block text-xs font-bold uppercase text-fg-muted">Full Name</label>
                <input id="s-adm-name" required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="e.g. Chinedu Okeke" className={inputClass} />
              </div>
              <div>
                <label htmlFor="s-adm-email" className="mb-1 block text-xs font-bold uppercase text-fg-muted">Email</label>
                <input id="s-adm-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="admin-name@bassa.uat.com" className={inputClass} />
              </div>
              <div>
                <label htmlFor="s-adm-branch" className="mb-1 block text-xs font-bold uppercase text-fg-muted">Admin Branch</label>
                <select id="s-adm-branch" value={branch} onChange={(e) => setBranch(e.target.value as typeof branch)} className={inputClass}>
                  <option value="CREATIVE_ADMIN">Creative Admin (Posts, Guides, Showcase)</option>
                  <option value="ALERT_ADMIN">Alert Admin (Harassment, Bullying, Scam, Voice)</option>
                  <option value="ELECTORAL_ADMIN">Electoral Admin (Chairman &amp; Voting)</option>
                  <option value="SUPER_ADMIN">Software / Super Admin (Full Control)</option>
                </select>
              </div>
              <div>
                <label htmlFor="s-adm-title" className="mb-1 block text-xs font-bold uppercase text-fg-muted">
                  Official Title <span className="font-normal">(optional)</span>
                </label>
                <input id="s-adm-title" value={branchTitle} onChange={(e) => setBranchTitle(e.target.value)} placeholder="e.g. Electoral Chairman" className={inputClass} />
              </div>
              <button type="submit" disabled={creatingAdmin} className="btn-maroon w-full">
                <ShieldCheck size={ICON.sm} aria-hidden />
                {creatingAdmin ? 'Creating Account…' : 'Create & Issue Temp Login'}
              </button>
            </form>

            <div className="space-y-3">
              {admins.loading && <SkeletonCards count={3} />}
              {admins.error && <ErrorState onRetry={admins.retry} />}
              {admins.data?.results.map((adm) => (
                <article key={adm.id} className="card space-y-3 p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className={`rounded-full px-2.5 py-0.5 font-bold ${adm.is_superuser ? 'bg-uat-blue text-white' : 'bg-brand-strong/15 text-success'}`}>
                          {adm.branch_label}
                        </span>
                        {!adm.is_active && <span className="rounded-full bg-uat-red px-2.5 py-0.5 font-bold text-white">Suspended</span>}
                        {adm.must_change_password && <span className="rounded-full bg-signal/15 px-2.5 py-0.5 font-bold text-signal">Pending First Setup</span>}
                      </div>
                      <h4 className="mt-1 font-bold text-fg">{adm.full_name}</h4>
                      <p className="text-xs text-fg-muted">{adm.email} · @{adm.username}{adm.branch_title ? ` · ${adm.branch_title}` : ''}</p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <select
                      aria-label={`Change branch for ${adm.full_name}`}
                      value={adm.branch}
                      onChange={(e) => updateAdminBranch(adm.id, e.target.value)}
                      className="min-h-11 rounded-xl border border-line bg-canvas px-3 py-1.5 text-xs font-semibold text-fg"
                    >
                      <option value="CREATIVE_ADMIN">Creative Admin</option>
                      <option value="ALERT_ADMIN">Alert Admin</option>
                      <option value="ELECTORAL_ADMIN">Electoral Admin</option>
                      <option value="SUPER_ADMIN">Software / Super Admin</option>
                    </select>
                    <button type="button" onClick={() => resetTempPassword(adm)} className="btn-outline px-3 py-1.5 text-xs">
                      <KeyRound size={13} aria-hidden /> Reset Temp Password
                    </button>
                    <button type="button" onClick={() => toggleAdminActive(adm)} className="btn-outline px-3 py-1.5 text-xs">
                      {adm.is_active ? 'Suspend' : 'Reactivate'}
                    </button>
                    <button
                      type="button"
                      onClick={() => revokeAdmin(adm.id)}
                      aria-label={`Revoke admin access for ${adm.full_name}`}
                      className="ml-auto flex h-11 w-11 items-center justify-center rounded-full border border-line text-signal hover:bg-signal/10"
                    >
                      <Trash2 size={14} aria-hidden />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'publications' && (
        <div className="grid gap-6 lg:grid-cols-[minmax(300px,0.9fr)_1.4fr]">
          <form onSubmit={uploadPublication} className="card space-y-4 p-6 self-start">
            <h3 className="text-lg font-bold text-heading">Upload Public Information</h3>
            <input required value={pubTitle} onChange={(e) => setPubTitle(e.target.value)} placeholder="Title" className={inputClass} />
            <select value={pubType} onChange={(e) => setPubType(e.target.value as PublisherType)} className={inputClass}>
              <option value="SCHOOL">School / University</option>
              <option value="ASSOCIATION">BASSA / Association</option>
              <option value="ORGANISATION">Student Organisation</option>
              <option value="BRAND">Brand / Event</option>
              <option value="STUDENT">Student Notice</option>
            </select>
            <input required value={pubName} onChange={(e) => setPubName(e.target.value)} placeholder="Publisher / Organisation name" className={inputClass} />
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => { setPubKind('IMAGE'); setPubFile(null) }} className={`min-h-11 rounded-xl border-2 text-xs font-bold ${pubKind === 'IMAGE' ? 'border-link bg-link/10 text-link' : 'border-line'}`}>Image / Poster</button>
              <button type="button" onClick={() => { setPubKind('VIDEO'); setPubFile(null) }} className={`min-h-11 rounded-xl border-2 text-xs font-bold ${pubKind === 'VIDEO' ? 'border-link bg-link/10 text-link' : 'border-line'}`}>Video Clip</button>
            </div>
            <input required type="file" accept={pubKind === 'IMAGE' ? 'image/*' : 'video/*'} onChange={(e) => setPubFile(e.target.files?.[0] ?? null)} className="text-xs" />
            <textarea rows={3} value={pubSummary} onChange={(e) => setPubSummary(e.target.value)} placeholder="Summary / details" className={inputClass} />
            <label className="flex items-center gap-2 text-xs font-semibold">
              <input type="checkbox" checked={pubPinned} onChange={(e) => setPubPinned(e.target.checked)} /> Pin to top
            </label>
            <button type="submit" disabled={uploadingPub} className="btn-maroon w-full">
              {uploadingPub ? 'Uploading & Notifying…' : 'Publish & Alert All Students'}
            </button>
          </form>

          <div className="space-y-3">
            {publications.data?.results.map((pub) => (
              <article key={pub.id} className="card flex flex-wrap items-center justify-between gap-3 p-5">
                <div>
                  <p className="eyebrow">{pub.publisher_type_label} · {pub.media_kind_label}</p>
                  <h4 className="font-bold text-fg">{pub.title}</h4>
                  <p className="text-xs text-fg-muted">{pub.publisher_name} · {formatDate(pub.published_at)}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button type="button" onClick={() => togglePin(pub)} className="btn-outline px-3 py-1.5 text-xs">
                    <Pin size={13} aria-hidden /> {pub.is_pinned ? 'Unpin' : 'Pin'}
                  </button>
                  <button type="button" onClick={() => deletePublication(pub.id)} aria-label={`Delete ${pub.title}`} className="flex h-11 w-11 items-center justify-center rounded-full border border-line text-signal">
                    <Trash2 size={14} aria-hidden />
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      {tab === 'site' && <SiteDetailsCard />}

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
        <div className="card overflow-x-auto p-4">
          <h3 className="mb-4 flex items-center gap-2 text-lg font-bold text-heading">
            <Shield size={ICON.md} aria-hidden /> System Audit Log (Read-Only)
          </h3>
          <table className="w-full text-left text-xs">
            <thead className="border-b border-line text-fg-muted">
              <tr>
                <th className="py-2 pr-4">When</th>
                <th className="py-2 pr-4">Actor</th>
                <th className="py-2 pr-4">Action</th>
                <th className="py-2">Target</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {audit.data?.results.map((row) => (
                <tr key={row.id}>
                  <td className="py-2 pr-4 whitespace-nowrap text-fg-muted">{formatDate(row.created_at)}</td>
                  <td className="py-2 pr-4 font-semibold">{row.actor}</td>
                  <td className="py-2 pr-4 font-mono">{row.action}</td>
                  <td className="py-2 font-mono text-fg-muted">{row.object_type}:{row.object_id}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
