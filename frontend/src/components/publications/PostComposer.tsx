import { ImagePlus, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { ApiError, apiPostForm } from '../../lib/api'
import { ICON } from '../../lib/icons'
import type { PublicPublication, PublisherType } from '../../lib/types'
import Sheet from './Sheet'
import TagTextarea from './TagTextarea'

const field =
  'min-h-11 w-full min-w-0 rounded-xl bg-canvas px-4 text-base text-fg outline-none ring-1 ring-line placeholder:text-fg-muted focus:ring-2 focus:ring-link'

const SOURCES: { value: PublisherType; label: string }[] = [
  { value: 'SCHOOL', label: 'School / University' },
  { value: 'ASSOCIATION', label: 'BASSA / Association' },
  { value: 'ORGANISATION', label: 'Student organisation' },
]

type Kind = 'general' | 'business' | 'official'

/** Write a post. Official information is offered to content managers only (the server enforces it). */
export default function PostComposer({
  canManage,
  onClose,
  onPosted,
}: {
  canManage: boolean
  onClose: () => void
  onPosted: (pub: PublicPublication) => void
}) {
  const [kind, setKind] = useState<Kind>('general')
  const [text, setText] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [source, setSource] = useState<PublisherType>('ASSOCIATION')
  const [from, setFrom] = useState('')
  const [link, setLink] = useState('')
  const [pinned, setPinned] = useState(false)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!file) {
      setPreview(null)
      return
    }
    const url = URL.createObjectURL(file)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  const official = kind === 'official'
  const isVideo = file?.type.startsWith('video/') ?? false
  const ready = official ? title.trim().length >= 3 && from.trim().length >= 2 : Boolean(text.trim() || file)

  function close() {
    if ((text.trim() || file) && !window.confirm('Discard this post?')) return
    onClose()
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!ready || sending) return
    const body = new FormData()
    body.append('publisher_type', official ? source : kind === 'business' ? 'BRAND' : 'STUDENT')
    body.append('summary', text.trim())
    if (file) body.append(isVideo ? 'video' : 'image', file)
    if (link.trim()) body.append('external_link', link.trim())
    if (official) {
      body.append('title', title.trim())
      body.append('publisher_name', from.trim())
      body.append('is_pinned', String(pinned))
    }
    setSending(true)
    setError(null)
    try {
      onPosted(await apiPostForm<PublicPublication>('/publications/upload/', body))
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 429
          ? 'You have posted a lot in the last hour. Try again later.'
          : err instanceof ApiError && Object.keys(err.fields).length > 0
            ? Object.values(err.fields)[0][0]
            : 'Your post was not sent. Check your connection and try again.',
      )
      setSending(false)
    }
  }

  const kinds: { value: Kind; label: string }[] = [
    { value: 'general', label: 'General' },
    { value: 'business', label: 'Business' },
    ...(canManage ? [{ value: 'official' as const, label: 'Official' }] : []),
  ]

  return (
    <Sheet title="New post" onClose={close}>
      <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4">
          <fieldset>
            <legend className="sr-only">Kind of post</legend>
            <div className="flex gap-1 rounded-full bg-canvas p-1">
              {kinds.map((option) => (
                <label
                  key={option.value}
                  className={`flex min-h-11 flex-1 cursor-pointer items-center justify-center rounded-full text-sm font-bold transition-colors has-focus-visible:ring-2 has-focus-visible:ring-link ${
                    kind === option.value ? 'bg-brand-strong text-white' : 'text-fg-muted hover:text-fg'
                  }`}
                >
                  <input
                    type="radio"
                    name="post-kind"
                    className="sr-only"
                    checked={kind === option.value}
                    onChange={() => setKind(option.value)}
                  />
                  {option.label}
                </label>
              ))}
            </div>
          </fieldset>

          {official && (
            <>
              <input required maxLength={180} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title" aria-label="Title" className={field} />
              <div className="grid gap-3 sm:grid-cols-2">
                <select value={source} onChange={(e) => setSource(e.target.value as PublisherType)} aria-label="Source" className={field}>
                  {SOURCES.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
                <input required maxLength={140} value={from} onChange={(e) => setFrom(e.target.value)} placeholder="From, e.g. Dean's Office" aria-label="Who it is from" className={field} />
              </div>
            </>
          )}

          <TagTextarea
            rows={5}
            maxLength={1500}
            value={text}
            onValue={setText}
            aria-label="Your post"
            placeholder={
              official ? 'Caption. Use # for tags and @ to mention people' : kind === 'business' ? 'What are you selling or offering? Add the price and how to reach you.' : "What's happening? Use # for tags and @ to mention people"
            }
            className={`${field} field-sizing-content block min-h-32 resize-none py-3`}
          />

          {preview ? (
            <div className="relative overflow-hidden rounded-2xl bg-black">
              {isVideo ? (
                <video src={preview} controls playsInline className="max-h-72 w-full" />
              ) : (
                <img src={preview} alt="Your photo" className="max-h-72 w-full object-contain" />
              )}
              <button
                type="button"
                onClick={() => setFile(null)}
                aria-label="Remove photo or video"
                className="absolute right-2 top-2 flex h-11 w-11 items-center justify-center rounded-full bg-black/70 text-white"
              >
                <X size={ICON.md} aria-hidden />
              </button>
            </div>
          ) : (
            <label className="flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-line font-semibold text-fg-muted transition-colors hover:border-link hover:text-link has-focus-visible:border-link">
              <ImagePlus size={ICON.md} aria-hidden />
              Add a photo or video
              <input
                type="file"
                className="sr-only"
                accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime"
                onChange={(e) => {
                  setFile(e.target.files?.[0] ?? null)
                  e.target.value = ''
                }}
              />
            </label>
          )}

          {kind !== 'general' && (
            <input type="url" value={link} onChange={(e) => setLink(e.target.value)} placeholder="Link (optional), https://…" aria-label="Link" className={field} />
          )}
          {official && (
            <label className="flex min-h-11 items-center gap-3 font-semibold text-fg">
              <input type="checkbox" checked={pinned} onChange={(e) => setPinned(e.target.checked)} className="h-5 w-5 accent-brand-strong" />
              Pin to the top
            </label>
          )}
        </div>

        <div className="border-t border-line px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
          {error && (
            <p role="alert" className="mb-2 text-sm font-semibold text-signal">
              {error}
            </p>
          )}
          <div className="flex items-center justify-between gap-4">
            <p className="text-sm text-fg-muted">
              {official ? 'Every student gets a notification.' : 'Everyone can see this, with your name.'}
            </p>
            <button type="submit" disabled={!ready || sending} className="btn-maroon shrink-0 disabled:opacity-40">
              {sending ? 'Posting…' : 'Post'}
            </button>
          </div>
        </div>
      </form>
    </Sheet>
  )
}
