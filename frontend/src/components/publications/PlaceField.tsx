import { LocateFixed, X } from 'lucide-react'
import { useState } from 'react'
import { ApiError, apiPost } from '../../lib/api'
import { ICON } from '../../lib/icons'

const WHY_NOT = 'Your phone did not share where you are. Type the place instead.'

/** A place for a post. Only its name is kept, and the person sees it first. */
export default function PlaceField({ value, onValue, onRemove }: { value: string; onValue: (place: string) => void; onRemove: () => void }) {
  const [finding, setFinding] = useState(false)
  const [note, setNote] = useState<string | null>(null)

  function find() {
    if (!navigator.geolocation) return setNote(WHY_NOT)
    setFinding(true)
    setNote(null)
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        try {
          // About a kilometre, which is enough for a name.
          const found = await apiPost<{ name: string }>('/publications/place/', { lat: coords.latitude.toFixed(2), lon: coords.longitude.toFixed(2) })
          if (found) onValue(found.name)
        } catch (error) {
          setNote(error instanceof ApiError && error.status < 500 ? error.message : WHY_NOT)
        }
        setFinding(false)
      },
      () => {
        setNote(WHY_NOT)
        setFinding(false)
      },
      { timeout: 12_000, maximumAge: 300_000 },
    )
  }

  return (
    <div>
      <div className="flex items-center gap-1 rounded-xl bg-canvas pl-1 ring-1 ring-line focus-within:ring-2 focus-within:ring-link">
        <button
          type="button"
          onClick={find}
          disabled={finding}
          aria-label="Find where I am"
          title="Find where I am"
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-link hover:bg-link/10 ${finding ? 'animate-pulse' : ''}`}
        >
          <LocateFixed size={ICON.md} aria-hidden />
        </button>
        <input
          value={value}
          maxLength={80}
          onChange={(e) => onValue(e.target.value)}
          placeholder={finding ? 'Finding the place…' : 'Type a place, or tap the target'}
          aria-label="Place"
          className="min-h-11 w-full min-w-0 bg-transparent text-base text-fg outline-none placeholder:text-fg-muted"
        />
        <button type="button" onClick={onRemove} aria-label="Remove place" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-fg-muted hover:text-fg">
          <X size={ICON.sm} aria-hidden />
        </button>
      </div>
      <p role="status" className="mt-1 text-sm text-fg-muted">
        {note ?? 'Only this name is posted, never your exact position. Place names © OpenStreetMap contributors.'}
      </p>
    </div>
  )
}
