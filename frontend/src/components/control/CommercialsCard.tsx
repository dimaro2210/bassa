import { Eye, ImagePlus, MousePointerClick, Plus, Video, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { ChangeEvent, FormEvent } from 'react'
import { ApiError, apiDelete, apiPatch, apiPatchForm, apiPostForm, useApi } from '../../lib/api'
import { formatCount } from '../../lib/format'
import { ICON } from '../../lib/icons'
import { VideoProblem, prepareVideo } from '../../lib/prepareVideo'
import type { Cut } from '../../lib/prepareVideo'
import { shrinkPhoto } from '../../lib/shrinkPhoto'
import type { ManagedCommercial } from '../../lib/types'
import CommercialCard from '../commercials/CommercialCard'
import Sheet from '../publications/Sheet'
import VideoEditor from '../publications/VideoEditor'
import { EmptyState, ErrorState, SkeletonText } from '../ui/States'
import { problemText } from './CodeForm'
import { field } from './styles'

const AUDIENCES = { EVERYONE: 'Everyone', BASSA: 'BASSA members', NON_BASSA: 'Non-BASSA accounts' } as const
const OFTEN = { ONCE: 'Once', DAILY: 'Once a day', ALWAYS: 'Every time they open the app' } as const
/** What a date box needs: local time without seconds. */
const forBox = (iso: string) => new Date(new Date(iso).getTime() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
const day = (iso: string) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

function stateOf(item: ManagedCommercial): { text: string; tone: string } {
  const now = Date.now()
  if (!item.is_on) return { text: 'Off', tone: 'text-fg-muted' }
  if (item.ends_at && new Date(item.ends_at).getTime() <= now) return { text: `Ended ${day(item.ends_at)}`, tone: 'text-fg-muted' }
  if (new Date(item.starts_at).getTime() > now) return { text: `Starts ${day(item.starts_at)}`, tone: 'text-[var(--tone-wait)]' }
  return { text: item.ends_at ? `Showing until ${day(item.ends_at)}` : 'Showing now', tone: 'text-success' }
}

/** Announcements that float up when people open the app. */
export default function CommercialsCard() {
  const { data, error, retry, refreshSilent } = useApi<{ results: ManagedCommercial[] }>('/control/creative/commercials/')
  const [editing, setEditing] = useState<ManagedCommercial | 'new' | null>(null)
  const [preview, setPreview] = useState<ManagedCommercial | null>(null)
  const [problem, setProblem] = useState<string | null>(null)

  async function run(action: () => Promise<unknown>) {
    setProblem(null)
    try {
      await action()
      refreshSilent()
    } catch (err) {
      setProblem(problemText(err))
    }
  }

  const quiet = 'min-h-11 rounded-full px-4 font-semibold text-fg-muted hover:bg-canvas hover:text-fg'
  return (
    <div className="space-y-4">
      <button type="button" onClick={() => setEditing('new')} className="btn-maroon">
        <Plus size={ICON.md} aria-hidden /> New commercial
      </button>
      {problem && <p role="alert" className="font-semibold text-signal">{problem}</p>}
      {!data && !error && <SkeletonText lines={6} />}
      {error && !data && <ErrorState onRetry={retry} />}
      {data?.results.length === 0 && <EmptyState title="No commercials yet." />}
      <ul className="grid gap-4 xl:grid-cols-2">
        {data?.results.map((item) => {
          const state = stateOf(item)
          return (
            <li key={item.id} className="flex gap-4 rounded-[24px] bg-card p-4">
              {item.image_url ? (
                <img src={item.image_url} alt="" className="h-28 w-20 shrink-0 rounded-2xl bg-canvas object-cover" />
              ) : (
                <span className="flex h-28 w-20 shrink-0 items-center justify-center rounded-2xl bg-[#0b2a4f]">
                  <img src="/images/bassa-logo.webp" alt="" className="h-12 w-12 object-contain" />
                </span>
              )}
              <div className="min-w-0 flex-1">
                <h2 className="text-lg font-bold leading-tight text-fg [overflow-wrap:anywhere]">{item.title}</h2>
                <p className={`mt-0.5 font-semibold ${state.tone}`}>{state.text}</p>
                <p className="text-sm text-fg-muted">{AUDIENCES[item.audience]}, {OFTEN[item.often].toLowerCase()}</p>
                <p className="mt-1 flex gap-4 text-sm tabular-nums text-fg-muted">
                  <span className="inline-flex items-center gap-1.5"><Eye size={15} aria-hidden /> {formatCount(item.views)} seen</span>
                  {item.button && <span className="inline-flex items-center gap-1.5"><MousePointerClick size={15} aria-hidden /> {formatCount(item.taps)} tapped</span>}
                </p>
                <div className="-ml-4 mt-1 flex flex-wrap">
                  <button type="button" onClick={() => setPreview(item)} className={quiet}>Preview</button>
                  <button type="button" onClick={() => setEditing(item)} className={quiet}>Edit</button>
                  <button type="button" onClick={() => void run(() => apiPatch(`/control/creative/commercials/${item.id}/`, { is_on: !item.is_on }))} className={quiet}>
                    {item.is_on ? 'Turn off' : 'Turn on'}
                  </button>
                  <button
                    type="button"
                    onClick={() => window.confirm(`Delete “${item.title}” for good?`) && void run(() => apiDelete(`/control/creative/commercials/${item.id}/`))}
                    className={`${quiet} hover:!text-signal`}
                  >
                    Delete
                  </button>
                </div>
              </div>
            </li>
          )
        })}
      </ul>
      {preview && <CommercialCard item={preview} onClose={() => setPreview(null)} />}
      {editing && (
        <CommercialForm
          item={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null)
            refreshSilent()
          }}
        />
      )}
    </div>
  )
}

function CommercialForm({ item, onClose, onSaved }: { item: ManagedCommercial | null; onClose: () => void; onSaved: () => void }) {
  const [title, setTitle] = useState(item?.title ?? '')
  const [text, setText] = useState(item?.text ?? '')
  const [button, setButton] = useState(item?.button ?? '')
  const [link, setLink] = useState(item?.link ?? '')
  const [audience, setAudience] = useState(item?.audience ?? 'EVERYONE')
  const [often, setOften] = useState(item?.often ?? 'ONCE')
  const [starts, setStarts] = useState(forBox(item?.starts_at ?? new Date().toISOString()))
  const [ends, setEnds] = useState(item?.ends_at ? forBox(item.ends_at) : '')
  const [photo, setPhoto] = useState<{ file: File; url: string } | null>(null)
  const [clip, setClip] = useState<{ file: File; url: string } | null>(null)
  const [cut, setCut] = useState<Cut | null>(null)
  const [cover, setCover] = useState<File | null>(null)
  const [removed, setRemoved] = useState(false)
  const [preview, setPreview] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const stopRef = useRef<AbortController | null>(null)
  useEffect(() => () => stopRef.current?.abort(), [])
  useEffect(() => () => void (photo && URL.revokeObjectURL(photo.url)), [photo])
  useEffect(() => () => void (clip && URL.revokeObjectURL(clip.url)), [clip])

  const kept = !removed && !photo && !clip ? item : null
  const shown = photo?.url ?? kept?.image_url ?? null

  function pick(event: ChangeEvent<HTMLInputElement>, kind: 'photo' | 'video') {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setProblem(null)
    setCut(null)
    setCover(null)
    const chosen = { file, url: URL.createObjectURL(file) }
    setPhoto(kind === 'photo' ? chosen : null)
    setClip(kind === 'video' ? chosen : null)
  }

  async function save(event: FormEvent) {
    event.preventDefault()
    setProblem(null)
    setBusy('Saving…')
    const body = new FormData()
    for (const [name, value] of Object.entries({ title, text, button, link, audience, often })) body.append(name, value.trim())
    body.append('starts_at', new Date(starts).toISOString())
    body.append('ends_at', ends ? new Date(ends).toISOString() : '')
    try {
      if (photo) body.append('image', await shrinkPhoto(photo.file))
      if (clip && cut) {
        stopRef.current = new AbortController()
        body.append('video', await prepareVideo(clip.file, cut, (part) => setBusy(`Preparing ${Math.round(part * 100)}%`), stopRef.current.signal))
        if (cover) body.append('image', cover)
        setBusy('Saving…')
      }
      if (item && (removed || photo || clip)) body.append('remove_media', '1')
      if (item) await apiPatchForm(`/control/creative/commercials/${item.id}/`, body)
      else await apiPostForm('/control/creative/commercials/', body)
      onSaved()
    } catch (err) {
      const first = err instanceof ApiError ? Object.values(err.fields)[0]?.[0] : null
      if (!(err instanceof DOMException && err.name === 'AbortError')) setProblem(first ?? (err instanceof VideoProblem ? err.message : problemText(err)))
      setBusy(null)
    }
  }

  const label = 'mb-1 block font-semibold text-fg'
  const chip = 'inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full bg-canvas px-4 font-semibold text-fg ring-1 ring-line hover:bg-line has-focus-visible:ring-2 has-focus-visible:ring-link'
  return (
    <Sheet cancel title={item ? 'Edit commercial' : 'New commercial'} onClose={onClose}>
      <form onSubmit={save} className="flex min-h-0 flex-1 flex-col">
        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4">
          {clip ? (
            <VideoEditor
              key={clip.url}
              src={clip.url}
              cut={cut}
              cover={cover}
              disabled={busy !== null}
              onCut={setCut}
              onCover={setCover}
              onRemove={() => setClip(null)}
              onBroken={() => {
                setClip(null)
                setProblem('This browser cannot open that video. Try another one.')
              }}
            />
          ) : shown ? (
            <div className="relative mx-auto w-fit">
              <img src={shown} alt="" className="max-h-64 rounded-2xl" />
              <button
                type="button"
                aria-label={kept?.video_url ? 'Remove video' : 'Remove picture'}
                onClick={() => {
                  setPhoto(null)
                  setRemoved(true)
                }}
                className="absolute right-2 top-2 flex h-10 w-10 items-center justify-center rounded-full bg-black/65 text-white"
              >
                <X size={ICON.sm} aria-hidden />
              </button>
            </div>
          ) : (
            <div>
              <div className="flex flex-wrap gap-2">
                <label className={chip}>
                  <ImagePlus size={ICON.sm} aria-hidden /> Picture
                  <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => pick(e, 'photo')} />
                </label>
                <label className={chip}>
                  <Video size={ICON.sm} aria-hidden /> Video
                  <input type="file" accept="video/*" className="sr-only" onChange={(e) => pick(e, 'video')} />
                </label>
              </div>
              <p className="mt-1.5 text-sm text-fg-muted">A tall poster looks best. Without one, the words get a BASSA design.</p>
            </div>
          )}
          <label className="block">
            <span className={label}>Title</span>
            <input required maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} className={field} />
          </label>
          <label className="block">
            <span className={label}>Words (optional)</span>
            <textarea rows={3} maxLength={300} value={text} onChange={(e) => setText(e.target.value)} className={`${field} py-3`} />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className={label}>Button (optional)</span>
              <input maxLength={24} value={button} onChange={(e) => setButton(e.target.value)} placeholder="Get a ticket" className={field} />
            </label>
            <label className="block">
              <span className={label}>Button opens</span>
              <input maxLength={300} value={link} onChange={(e) => setLink(e.target.value)} placeholder="/publications or https://…" className={field} />
            </label>
            <label className="block">
              <span className={label}>Who sees it</span>
              <select value={audience} onChange={(e) => setAudience(e.target.value as typeof audience)} className={field}>
                {Object.entries(AUDIENCES).map(([value, words]) => <option key={value} value={value}>{words}</option>)}
              </select>
            </label>
            <label className="block">
              <span className={label}>How often for each person</span>
              <select value={often} onChange={(e) => setOften(e.target.value as typeof often)} className={field}>
                {Object.entries(OFTEN).map(([value, words]) => <option key={value} value={value}>{words}</option>)}
              </select>
            </label>
            <label className="block">
              <span className={label}>Starts</span>
              <input required type="datetime-local" value={starts} onChange={(e) => setStarts(e.target.value)} className={field} />
            </label>
            <label className="block">
              <span className={label}>Ends (optional)</span>
              <input type="datetime-local" value={ends} min={starts} onChange={(e) => setEnds(e.target.value)} className={field} />
            </label>
          </div>
        </div>
        <div className="border-t border-line px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
          {problem && <p role="alert" className="mb-2 font-semibold text-signal">{problem}</p>}
          <div className="flex gap-2">
            <button type="button" onClick={() => setPreview(true)} disabled={!title.trim()} className="btn-outline flex-1 disabled:opacity-40">Preview</button>
            <button type="submit" disabled={busy !== null || (clip !== null && cut === null)} className="btn-maroon flex-1 disabled:opacity-60">
              {busy ?? (item ? 'Save' : 'Post commercial')}
            </button>
          </div>
        </div>
      </form>
      {preview && (
        <CommercialCard item={{ title, text, button, link, image_url: shown, video_url: clip?.url ?? kept?.video_url ?? null }} onClose={() => setPreview(false)} />
      )}
    </Sheet>
  )
}
