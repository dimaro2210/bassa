import { ImageIcon, Play, Volume2, VolumeX, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { ICON } from '../../lib/icons'
import { MAX_SECONDS, frameOf } from '../../lib/prepareVideo'
import type { Cut } from '../../lib/prepareVideo'

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`
const PICTURES = 8

/** Cut a video to length, turn its sound off, and choose its cover. */
export default function VideoEditor({
  src,
  cut,
  cover,
  disabled,
  onCut,
  onCover,
  onRemove,
  onBroken,
}: {
  src: string
  cut: Cut | null
  cover: File | null
  disabled: boolean
  onCut: (cut: Cut) => void
  onCover: (cover: File | null) => void
  onRemove: () => void
  onBroken: () => void
}) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [length, setLength] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [strip, setStrip] = useState<string[]>([])
  const [coverUrl, setCoverUrl] = useState<string | null>(null)

  useEffect(() => {
    if (!cover) return setCoverUrl(null)
    const url = URL.createObjectURL(cover)
    setCoverUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [cover])

  // Small pictures along the cutter, taken by a second, hidden video.
  useEffect(() => {
    if (!length) return
    let stop = false
    const video = document.createElement('video')
    video.muted = true
    video.playsInline = true
    video.src = src
    const go = async () => {
      const made: string[] = []
      for (let i = 0; i < PICTURES && !stop; i++) {
        await new Promise<void>((done) => {
          video.onseeked = () => done()
          window.setTimeout(done, 1500)
          video.currentTime = (length * (i + 0.5)) / PICTURES
        })
        const picture = await frameOf(video, 160)
        if (picture && !stop) made.push(URL.createObjectURL(picture))
      }
      if (stop) made.forEach((url) => URL.revokeObjectURL(url))
      else setStrip(made)
    }
    video.onloadeddata = () => void go()
    return () => {
      stop = true
      video.removeAttribute('src')
      setStrip((old) => {
        old.forEach((url) => URL.revokeObjectURL(url))
        return []
      })
    }
  }, [src, length])

  function seek(to: number) {
    const video = videoRef.current
    if (!video) return
    video.pause()
    video.currentTime = to
  }

  function move(edge: 'start' | 'end', value: number) {
    if (!cut) return
    const next = { ...cut, [edge]: value }
    if (next.end - next.start < 1) return
    // The other end follows, so the piece is never longer than allowed.
    if (next.end - next.start > MAX_SECONDS) {
      if (edge === 'start') next.end = next.start + MAX_SECONDS
      else next.start = next.end - MAX_SECONDS
    }
    onCut(next)
    seek(value)
  }

  function toggle() {
    const video = videoRef.current
    if (!video || !cut) return
    if (!video.paused) return video.pause()
    if (video.currentTime < cut.start || video.currentTime >= cut.end - 0.1) video.currentTime = cut.start
    void video.play().catch(() => undefined)
  }

  const round = 'flex h-10 w-10 items-center justify-center rounded-full bg-black/65 text-white'
  return (
    <fieldset disabled={disabled} className="space-y-3 disabled:opacity-60">
      <legend className="sr-only">Your video</legend>
      <div className="relative overflow-hidden rounded-2xl bg-black">
        <video
          ref={videoRef}
          src={src}
          muted={cut?.muted ?? true}
          playsInline
          preload="auto"
          onLoadedMetadata={(event) => {
            const video = event.currentTarget
            // Some recordings only know their length after a jump to the end.
            if (!Number.isFinite(video.duration)) return onBroken()
            setLength(video.duration)
            onCut({ start: 0, end: Math.min(video.duration, MAX_SECONDS), muted: false })
            video.currentTime = Math.min(0.5, video.duration / 2)
          }}
          onSeeked={(event) => {
            if (!cover) void frameOf(event.currentTarget).then(onCover)
          }}
          onTimeUpdate={(event) => {
            if (cut && event.currentTarget.currentTime >= cut.end) event.currentTarget.pause()
          }}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onError={onBroken}
          onClick={toggle}
          className="mx-auto max-h-72 w-full object-contain"
        />
        {!playing && length > 0 && (
          <button type="button" onClick={toggle} aria-label="Play" className="absolute left-1/2 top-1/2 flex h-14 w-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-black/65 text-white">
            <Play size={ICON.lg} fill="currentColor" aria-hidden />
          </button>
        )}
        <button type="button" onClick={onRemove} aria-label="Remove video" className={`${round} absolute right-2 top-2`}>
          <X size={ICON.sm} aria-hidden />
        </button>
        {cut && (
          <button
            type="button"
            onClick={() => onCut({ ...cut, muted: !cut.muted })}
            aria-pressed={cut.muted}
            aria-label={cut.muted ? 'Turn sound on' : 'Turn sound off'}
            className={`${round} absolute left-2 top-2`}
          >
            {cut.muted ? <VolumeX size={ICON.sm} aria-hidden /> : <Volume2 size={ICON.sm} aria-hidden />}
          </button>
        )}
      </div>

      {cut && length > 0 && (
        <>
          <div>
            <div className="trimmer relative h-14 overflow-hidden rounded-xl bg-canvas ring-1 ring-line">
              <div className="absolute inset-0 flex" aria-hidden>
                {strip.map((url) => (
                  <img key={url} src={url} alt="" className="h-full min-w-0 flex-1 object-cover" />
                ))}
              </div>
              <div aria-hidden className="absolute inset-y-0 left-0 bg-black/65" style={{ width: `${(cut.start / length) * 100}%` }} />
              <div aria-hidden className="absolute inset-y-0 right-0 bg-black/65" style={{ width: `${(1 - cut.end / length) * 100}%` }} />
              <div
                aria-hidden
                className="absolute inset-y-0 rounded-lg ring-4 ring-inset ring-uat-blue"
                style={{ left: `${(cut.start / length) * 100}%`, right: `${(1 - cut.end / length) * 100}%` }}
              />
              <input type="range" min={0} max={length} step={0.1} value={cut.start} onChange={(e) => move('start', Number(e.target.value))} aria-label="Start" aria-valuetext={clock(cut.start)} />
              <input type="range" min={0} max={length} step={0.1} value={cut.end} onChange={(e) => move('end', Number(e.target.value))} aria-label="End" aria-valuetext={clock(cut.end)} />
            </div>
            <p className="mt-1.5 flex justify-between text-sm tabular-nums text-fg-muted">
              <span>
                {clock(cut.start)} to {clock(cut.end)}
              </span>
              <span>{Math.round(cut.end - cut.start)} of {MAX_SECONDS} seconds</span>
            </p>
          </div>
          <div className="flex items-center gap-3">
            {coverUrl && <img src={coverUrl} alt="Cover" className="h-14 w-14 shrink-0 rounded-xl object-cover ring-1 ring-line" />}
            <button
              type="button"
              onClick={() => videoRef.current && void frameOf(videoRef.current).then((picture) => picture && onCover(picture))}
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-fg/10 px-4 font-semibold text-fg hover:bg-fg/15"
            >
              <ImageIcon size={ICON.sm} aria-hidden /> Use this moment as cover
            </button>
          </div>
        </>
      )}
    </fieldset>
  )
}
