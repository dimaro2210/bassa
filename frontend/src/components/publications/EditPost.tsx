import { useState } from 'react'
import type { FormEvent } from 'react'
import { ApiError, apiPatch } from '../../lib/api'
import type { PublicPublication } from '../../lib/types'
import PlaceField from './PlaceField'
import Sheet from './Sheet'
import TagTextarea from './TagTextarea'

/** New words for your own post. Its photos stay as they are. */
export default function EditPost({ pub, onClose, onSaved }: { pub: PublicPublication; onClose: () => void; onSaved: () => void }) {
  const [text, setText] = useState(pub.summary)
  const [place, setPlace] = useState(pub.location)
  const [saving, setSaving] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const needsWords = !pub.image_url && !pub.video_url && pub.auto_title
  const changed = text.trim() !== pub.summary || place.trim() !== pub.location
  const ready = changed && (Boolean(text.trim()) || !needsWords)

  function close() {
    if (changed && !window.confirm('Leave without saving?')) return
    onClose()
  }

  async function save(event: FormEvent) {
    event.preventDefault()
    setSaving(true)
    setProblem(null)
    try {
      await apiPatch(`/publications/posts/${encodeURIComponent(pub.slug)}/`, { summary: text.trim(), location: place.trim() })
      onSaved()
    } catch (error) {
      setProblem(error instanceof ApiError && error.status === 400 ? error.message : 'Your changes were not saved. Check your connection and try again.')
      setSaving(false)
    }
  }

  return (
    <Sheet cancel title="Edit post" onClose={close}>
      <form onSubmit={save} className="overflow-y-auto p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <TagTextarea
          autoFocus
          rows={5}
          maxLength={1500}
          value={text}
          onValue={setText}
          aria-label="Your post"
          className="field-sizing-content block min-h-32 w-full resize-none rounded-xl bg-canvas px-4 py-3 text-base text-fg outline-none ring-1 ring-line focus:ring-2 focus:ring-link"
        />
        <div className="mt-3">
          <PlaceField value={place} onValue={setPlace} onRemove={() => setPlace('')} />
        </div>
        {problem && (
          <p role="alert" className="mt-3 font-semibold text-signal">
            {problem}
          </p>
        )}
        <div className="mt-4 flex items-center justify-between gap-4">
          <p className="text-sm text-fg-muted">{pub.video_url ? 'To cut the video again, delete it and post it again.' : pub.images.length > 0 ? 'Photos cannot be changed.' : ''}</p>
          <button type="submit" disabled={!ready || saving} className="btn-maroon shrink-0 disabled:opacity-40">
            {saving ? 'Saving…' : 'Save'}
          </button>
        </div>
      </form>
    </Sheet>
  )
}
