import { Save } from 'lucide-react'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { ApiError, apiPatch, useApi } from '../../lib/api'
import { ICON } from '../../lib/icons'
import { ErrorState, SkeletonCards } from '../ui/States'

const FIELDS = [
  { name: 'email', label: 'Official email', type: 'email' },
  { name: 'whatsapp_group_url', label: 'WhatsApp group link', type: 'url' },
  { name: 'whatsapp_channel_url', label: 'WhatsApp channel link', type: 'url' },
  { name: 'tiktok_url', label: 'TikTok link', type: 'url' },
  { name: 'tagline', label: 'Tagline', type: 'text' },
  { name: 'dean_name', label: "Dean's name", type: 'text' },
  { name: 'overview', label: 'About the Faculty', type: 'area' },
  { name: 'vision', label: 'Vision', type: 'area' },
  { name: 'mission', label: 'Mission', type: 'area' },
  { name: 'dean_message', label: "Dean's message", type: 'area' },
] as const

type Details = Record<(typeof FIELDS)[number]['name'], string> & { voting_live: boolean }

const inputClass =
  'min-h-11 w-full rounded-xl border-2 border-line bg-card px-4 py-2.5 text-sm text-fg outline-none transition-colors focus:border-link'

/** Contact links and About page text. Anything left empty is hidden on the site. */
export default function SiteDetailsCard() {
  const details = useApi<Details>('/control/software/site/')
  const [edits, setEdits] = useState<Partial<Details>>({})
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null)

  async function save(e: FormEvent) {
    e.preventDefault()
    setSaving(true)
    setMessage(null)
    try {
      await apiPatch('/control/software/site/', edits)
      setEdits({})
      details.refreshSilent()
      setMessage({ error: false, text: 'Saved. Visitors see it the next time they open the site.' })
    } catch (err) {
      setMessage({ error: true, text: err instanceof ApiError ? err.message : 'Could not save. Try again.' })
    } finally {
      setSaving(false)
    }
  }

  if (details.loading) return <SkeletonCards count={2} />
  if (details.error || !details.data) return <ErrorState onRetry={details.retry} />
  const saved = details.data

  return (
    <form onSubmit={save} className="card space-y-5 p-6">
      <div>
        <h3 className="text-lg font-bold text-heading">Site Details</h3>
        <p className="mt-1 text-sm text-fg-muted">
          Contact links and About page text. Anything you leave empty is hidden. The welfare contact follows whoever
          holds the Director of Welfare office.
        </p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {FIELDS.map((field) => {
          const id = `site-${field.name}`
          const value = edits[field.name] ?? saved[field.name]
          const onChange = (next: string) => setEdits((prev) => ({ ...prev, [field.name]: next }))
          return (
            <div key={field.name} className={field.type === 'area' ? 'md:col-span-2' : ''}>
              <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">
                {field.label}
              </label>
              {field.type === 'area' ? (
                <textarea id={id} rows={3} value={value} onChange={(e) => onChange(e.target.value)} className={inputClass} />
              ) : (
                <input id={id} type={field.type} value={value} onChange={(e) => onChange(e.target.value)} className={inputClass} />
              )}
            </div>
          )
        })}
      </div>
      <label className="flex min-h-11 items-start gap-3 text-fg">
        <input
          type="checkbox"
          checked={edits.voting_live ?? saved.voting_live}
          onChange={(e) => setEdits((prev) => ({ ...prev, voting_live: e.target.checked }))}
          className="mt-1 h-5 w-5 shrink-0 accent-brand-strong"
        />
        <span>
          <span className="block font-semibold">Open the voting page</span>
          <span className="block text-sm text-fg-muted">While this is off, students see "Coming soon". Electoral admins can still prepare elections.</span>
        </span>
      </label>
      {message && (
        <p role={message.error ? 'alert' : 'status'} className={`text-sm font-semibold ${message.error ? 'text-signal' : 'text-success'}`}>
          {message.text}
        </p>
      )}
      <button type="submit" disabled={saving || Object.keys(edits).length === 0} className="btn-maroon text-sm disabled:opacity-60">
        <Save size={ICON.sm} aria-hidden /> {saving ? 'Saving…' : 'Save site details'}
      </button>
    </form>
  )
}
