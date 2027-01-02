import { Camera, ImagePlus, MapPin, Video, X } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { ChangeEvent, ComponentProps, FormEvent } from 'react'
import { ApiError, apiPostForm } from '../../lib/api'
import { ICON } from '../../lib/icons'
import { VideoProblem, prepareVideo } from '../../lib/prepareVideo'
import type { Cut } from '../../lib/prepareVideo'
import { useMediaQuery } from '../../lib/usePageScroll'
import { shrinkPhoto } from '../../lib/shrinkPhoto'
import type { PublicPublication, PublisherType } from '../../lib/types'
import PhotoGrid, { GRID_SIZES, GridIcon } from './PhotoGrid'
import PlaceField from './PlaceField'
import Sheet from './Sheet'
import TagTextarea from './TagTextarea'
import VideoEditor from './VideoEditor'

const field =
  'min-h-11 w-full min-w-0 rounded-xl bg-canvas px-4 text-base text-fg outline-none ring-1 ring-line placeholder:text-fg-muted focus:ring-2 focus:ring-link'

const SOURCES: { value: PublisherType; label: string }[] = [
  { value: 'SCHOOL', label: 'School / University' },
  { value: 'ASSOCIATION', label: 'BASSA / Association' },
  { value: 'ORGANISATION', label: 'Student organisation' },
]

const MAX_PHOTOS = 10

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
  const [files, setFiles] = useState<File[]>([])
  const [previews, setPreviews] = useState<string[]>([])
  const [grid, setGrid] = useState(4)
  const [title, setTitle] = useState('')
  const [source, setSource] = useState<PublisherType>('ASSOCIATION')
  const [from, setFrom] = useState('')
  const [link, setLink] = useState('')
  const [pinned, setPinned] = useState(false)
  const [clip, setClip] = useState<{ file: File; url: string } | null>(null)
  const [cut, setCut] = useState<Cut | null>(null)
  const [cover, setCover] = useState<File | null>(null)
  const [place, setPlace] = useState<string | null>(null)
  /** How much of the video is ready, 0 to 1. */
  const [prepared, setPrepared] = useState<number | null>(null)
  const stopRef = useRef<AbortController | null>(null)
  const onPhone = useMediaQuery('(hover: none)')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const urls = files.map((file) => URL.createObjectURL(file))
    setPreviews(urls)
    return () => urls.forEach((url) => URL.revokeObjectURL(url))
  }, [files])

  useEffect(() => () => stopRef.current?.abort(), [])
  useEffect(() => () => void (clip && URL.revokeObjectURL(clip.url)), [clip])

  function addVideo(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    setError(null)
    if (!file) return
    setCut(null)
    setCover(null)
    setClip({ file, url: URL.createObjectURL(file) })
  }

  function removeVideo(problem: string | null = null) {
    setClip(null)
    setCut(null)
    setCover(null)
    setError(problem)
  }

  function addFiles(event: ChangeEvent<HTMLInputElement>) {
    const next = [...files, ...(event.target.files ?? [])]
    event.target.value = ''
    setError(null)
    if (next.some((file) => !file.type.startsWith('image/'))) {
      setError('That is not a photo. Use the Video button for videos.')
      return
    }
    if (next.length > MAX_PHOTOS) setError(`A post can have up to ${MAX_PHOTOS} photos. The first ${MAX_PHOTOS} were kept.`)
    setFiles(next.slice(0, MAX_PHOTOS))
  }

  const official = kind === 'official'
  const shownInFeed = Math.min(grid, files.length)
  const readyVideo = !clip || cut !== null
  const ready = official ? title.trim().length >= 3 && from.trim().length >= 2 : Boolean(text.trim() || files.length || clip)

  function close() {
    if ((text.trim() || files.length > 0 || clip) && !window.confirm('Discard this post?')) return
    onClose()
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!ready || !readyVideo || sending) return
    const body = new FormData()
    body.append('publisher_type', official ? source : kind === 'business' ? 'BRAND' : 'STUDENT')
    body.append('summary', text.trim())
    if (place?.trim()) body.append('location', place.trim())
    if (link.trim()) body.append('external_link', link.trim())
    if (official) {
      body.append('title', title.trim())
      body.append('publisher_name', from.trim())
      body.append('is_pinned', String(pinned))
    }
    setSending(true)
    setError(null)
    try {
      if (clip && cut) {
        stopRef.current = new AbortController()
        setPrepared(0)
        body.append('video', await prepareVideo(clip.file, cut, setPrepared, stopRef.current.signal))
        setPrepared(null)
        if (cover) body.append('image', cover)
      }
      for (const file of files) body.append('image', await shrinkPhoto(file))
      if (files.length > 1) body.append('grid', String(shownInFeed))
      onPosted(await apiPostForm<PublicPublication>('/publications/upload/', body))
    } catch (err) {
      setPrepared(null)
      const stopped = err instanceof DOMException && err.name === 'AbortError'
      setError(
        stopped
          ? null
          : err instanceof VideoProblem
          ? err.message
          : err instanceof ApiError && err.status === 429
          ? clip && /video/.test(err.message) ? err.message : 'You have posted a lot in the last hour. Try again later.'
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
    <Sheet cancel title="New post" onClose={close}>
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

          {previews.length > 0 && (
              <>
                {previews.length > 1 && (
                  <>
                    <fieldset>
                      <legend className="mb-2 font-semibold text-fg">Photos shown in the feed</legend>
                      <div className="flex gap-2">
                        {GRID_SIZES.map((size) => (
                          <label
                            key={size}
                            className={`flex min-h-16 flex-1 flex-col items-center justify-center gap-1 rounded-xl text-sm font-bold ring-inset has-focus-visible:ring-2 has-focus-visible:ring-link ${
                              size > previews.length
                                ? 'bg-canvas text-fg-muted opacity-40'
                                : size === shownInFeed
                                  ? 'cursor-pointer bg-link/15 text-link ring-2 ring-link'
                                  : 'cursor-pointer bg-canvas text-fg-muted hover:text-fg'
                            }`}
                          >
                            <input
                              type="radio"
                              name="post-grid"
                              className="sr-only"
                              disabled={size > previews.length}
                              checked={size === shownInFeed}
                              onChange={() => setGrid(size)}
                            />
                            <GridIcon size={size} />
                            {size}
                          </label>
                        ))}
                      </div>
                    </fieldset>
                    <div className="mx-auto max-w-72 overflow-hidden rounded-2xl">
                      <PhotoGrid images={previews} grid={shownInFeed} />
                    </div>
                  </>
                )}
                <ul className={previews.length > 1 ? 'grid grid-cols-4 gap-2' : ''}>
                  {previews.map((src, index) => (
                    <li key={src} className="relative overflow-hidden rounded-2xl bg-black">
                      <img
                        src={src}
                        alt={`Photo ${index + 1}`}
                        className={previews.length > 1 ? 'aspect-square w-full object-cover' : 'max-h-72 w-full object-contain'}
                      />
                      <RemoveButton
                        label={`Remove photo ${index + 1}`}
                        onClick={() => setFiles(files.filter((_, at) => at !== index))}
                      />
                    </li>
                  ))}
                </ul>
              </>
          )}
          {clip && (
            <VideoEditor
              key={clip.url}
              src={clip.url}
              cut={cut}
              cover={cover}
              disabled={sending}
              onCut={setCut}
              onCover={setCover}
              onRemove={() => removeVideo()}
              onBroken={() => removeVideo('This browser cannot open that video. Try another one, or use Chrome or Safari.')}
            />
          )}

          <div className="flex flex-wrap gap-2">
            {!clip && files.length < MAX_PHOTOS && (
              <>
                <Pick icon={ImagePlus} label={files.length > 0 ? 'More photos' : 'Photos'} accept="image/jpeg,image/png,image/webp,image/gif" multiple onChange={addFiles} />
                {onPhone && <Pick icon={Camera} label="Camera" accept="image/*" capture="environment" onChange={addFiles} />}
              </>
            )}
            {!clip && files.length === 0 && <Pick icon={Video} label="Video" accept="video/*" onChange={addVideo} />}
            {place === null && (
              <button type="button" onClick={() => setPlace('')} className={chip}>
                <MapPin size={ICON.sm} aria-hidden /> Location
              </button>
            )}
          </div>
          {place !== null && <PlaceField value={place} onValue={setPlace} onRemove={() => setPlace(null)} />}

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
              {prepared !== null
                ? 'Making it small, to save your data. Keep this open.'
                : official
                  ? 'Every student gets a notification.'
                  : clip
                    ? 'Your video stays up for 30 days.'
                    : 'Everyone can see this, with your name.'}
            </p>
            <button type="submit" disabled={!ready || !readyVideo || sending} className="btn-maroon shrink-0 disabled:opacity-40">
              {prepared !== null ? `Preparing ${Math.round(prepared * 100)}%` : sending ? 'Sending…' : 'Post'}
            </button>
          </div>
        </div>
      </form>
    </Sheet>
  )
}

const chip =
  'inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full bg-canvas px-4 font-semibold text-fg-muted ring-1 ring-line transition-colors hover:text-link hover:ring-link has-focus-visible:ring-2 has-focus-visible:ring-link'

/** Opens the phone's own camera, photos or files, which asks for permission the first time. */
function Pick({ icon: Icon, label, ...input }: { icon: LucideIcon; label: string } & ComponentProps<'input'>) {
  return (
    <label className={chip}>
      <Icon size={ICON.sm} aria-hidden /> {label}
      <input type="file" className="sr-only" {...input} />
    </label>
  )
}

function RemoveButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="absolute right-0 top-0 flex h-11 w-11 items-center justify-center"
    >
      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-black/70 text-white">
        <X size={ICON.sm} aria-hidden />
      </span>
    </button>
  )
}
