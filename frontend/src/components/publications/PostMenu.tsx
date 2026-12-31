import { Ellipsis, Eye, EyeOff, Pin, PinOff, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { apiDelete, apiPatch } from '../../lib/api'
import { ICON } from '../../lib/icons'
import type { PublicPublication } from '../../lib/types'

const item = 'flex min-h-11 w-full items-center gap-3 px-4 text-left font-semibold transition-colors hover:bg-fg/5'

/** Delete for the author; pin, hide and delete for content managers. */
export default function PostMenu({
  pub,
  canManage,
  onChanged,
}: {
  pub: PublicPublication
  canManage: boolean
  onChanged: (deleted: boolean) => void
}) {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const wrapRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('mousedown', onDown)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('mousedown', onDown)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  if (!canManage && !pub.is_mine) return null
  const path = `/publications/posts/${encodeURIComponent(pub.slug)}/`

  async function run(action: () => Promise<unknown>, deleted = false) {
    setBusy(true)
    setFailed(false)
    try {
      await action()
      setOpen(false)
      onChanged(deleted)
    } catch {
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div ref={wrapRef} className="relative -mr-2 shrink-0">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-label="Post options"
        className="flex h-11 w-11 items-center justify-center rounded-full text-fg hover:bg-fg/5"
      >
        <Ellipsis size={ICON.md} aria-hidden />
      </button>
      {open && (
        <div className="absolute right-0 top-full z-20 w-56 overflow-hidden rounded-2xl bg-card py-1 text-fg shadow-float ring-1 ring-line">
          {canManage && (
            <>
              <button type="button" disabled={busy} className={item} onClick={() => run(() => apiPatch(path, { is_pinned: !pub.is_pinned }))}>
                {pub.is_pinned ? <PinOff size={ICON.sm} aria-hidden /> : <Pin size={ICON.sm} aria-hidden />}
                {pub.is_pinned ? 'Unpin' : 'Pin to top'}
              </button>
              <button type="button" disabled={busy} className={item} onClick={() => run(() => apiPatch(path, { is_published: !pub.is_published }))}>
                {pub.is_published ? <EyeOff size={ICON.sm} aria-hidden /> : <Eye size={ICON.sm} aria-hidden />}
                {pub.is_published ? 'Hide from everyone' : 'Show again'}
              </button>
            </>
          )}
          <button
            type="button"
            disabled={busy}
            className={`${item} text-signal`}
            onClick={() => {
              if (window.confirm('Delete this post for good? Its likes and comments go too.')) void run(() => apiDelete(path), true)
            }}
          >
            <Trash2 size={ICON.sm} aria-hidden />
            Delete
          </button>
          {failed && (
            <p role="alert" className="px-4 py-2 text-sm text-signal">
              That did not work. Try again.
            </p>
          )}
        </div>
      )}
    </div>
  )
}
