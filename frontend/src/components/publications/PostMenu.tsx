import { Ellipsis, Eye, EyeOff, Flag, Link2, Pin, PinOff, SquarePen, Trash2 } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { ApiError, apiDelete, apiPatch } from '../../lib/api'
import { ICON } from '../../lib/icons'
import { shareLink } from '../../lib/share'
import type { PublicPublication } from '../../lib/types'
import { useAuth } from '../../lib/useAuth'
import EditPost from './EditPost'
import ReportSheet from './ReportSheet'

interface Options {
  pub: PublicPublication
  canManage: boolean
  onChanged: (deleted: boolean) => void
}

/**
 * What this person may do with a post: share, edit, hide and delete their own; pin,
 * hide and delete for content managers; report for everyone else. `list` is null when
 * there is nothing. Put `sheets` outside the menu, so they stay when it closes.
 */
export function usePostOptions({ pub, canManage, onChanged }: Options, close: () => void): { list: ReactNode; sheets: ReactNode } {
  const { me } = useAuth()
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  const [sheet, setSheet] = useState<'edit' | 'report' | null>(null)
  const path = `/publications/posts/${encodeURIComponent(pub.slug)}/`

  async function run(action: () => Promise<unknown>, deleted = false) {
    setBusy(true)
    setNote(null)
    try {
      await action()
      close()
      onChanged(deleted)
    } catch (error) {
      setNote(error instanceof ApiError && error.status === 400 ? error.message : 'That did not work. Try again.')
    }
    setBusy(false)
  }

  async function share() {
    if (await shareLink(pub.title, `${window.location.origin}/publications/${pub.slug}`)) setNote('Link copied')
    else close()
  }

  const open = (name: 'edit' | 'report') => () => {
    close()
    setSheet(name)
  }
  const canReport = me?.authenticated === true && !pub.is_mine && !pub.is_official && Boolean(pub.author_handle)

  const options: { label: string; icon: LucideIcon; press: () => void; danger?: boolean }[] = []
  if (pub.is_mine) {
    options.push({ label: 'Share', icon: Link2, press: () => void share() })
    options.push({ label: 'Edit', icon: SquarePen, press: open('edit') })
  }
  if (canManage)
    options.push({
      label: pub.is_pinned ? 'Unpin' : 'Pin to top',
      icon: pub.is_pinned ? PinOff : Pin,
      press: () => void run(() => apiPatch(path, { is_pinned: !pub.is_pinned })),
    })
  if (pub.is_mine)
    options.push({
      label: pub.hidden_by_author ? 'Show again' : 'Hide',
      icon: pub.hidden_by_author ? Eye : EyeOff,
      press: () => void run(() => apiPatch(path, { hidden: !pub.hidden_by_author })),
    })
  else if (canManage)
    options.push({
      label: pub.is_published ? 'Hide from everyone' : 'Show again',
      icon: pub.is_published ? EyeOff : Eye,
      press: () => void run(() => apiPatch(path, { is_published: !pub.is_published })),
    })
  if (canReport) options.push({ label: 'Report account', icon: Flag, press: open('report') })
  if (pub.is_mine || canManage)
    options.push({
      label: 'Delete',
      icon: Trash2,
      danger: true,
      press: () => {
        if (window.confirm('Delete this post for good? Its likes and comments go too.')) void run(() => apiDelete(path), true)
      },
    })

  return {
    list:
      options.length === 0 ? null : (
        <>
          {options.map((option) => (
            <button
              key={option.label}
              type="button"
              disabled={busy}
              onClick={option.press}
              className={`flex min-h-11 w-full items-center gap-3 rounded-2xl px-3.5 text-left font-semibold transition-colors hover:bg-fg/10 active:bg-fg/15 disabled:opacity-60 ${
                option.danger ? 'text-signal' : 'text-fg'
              }`}
            >
              <option.icon size={ICON.sm} className="shrink-0" aria-hidden />
              {option.label}
            </button>
          ))}
          {note && (
            <p role="status" className="px-3.5 py-2 text-sm font-semibold text-fg">
              {note}
            </p>
          )}
        </>
      ),
    sheets: (
      <>
        {sheet === 'report' && pub.author_handle && (
          <ReportSheet handle={pub.author_handle} name={pub.publisher_name} post={pub.slug} onClose={() => setSheet(null)} />
        )}
        {sheet === 'edit' && (
          <EditPost
            pub={pub}
            onClose={() => setSheet(null)}
            onSaved={() => {
              setSheet(null)
              onChanged(false)
            }}
          />
        )}
      </>
    ),
  }
}

/** Closes a menu on a press elsewhere, or Escape. */
export function useCloseOutside(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null)
  const closeRef = useRef(close)
  closeRef.current = close
  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) closeRef.current()
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeRef.current()
    }
    window.addEventListener('pointerdown', onDown)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('pointerdown', onDown)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])
  return ref
}

export const menuLook = 'glass glass-menu w-52 rounded-3xl p-1.5 shadow-float'

/** The three dots of a post. */
export default function PostMenu(props: Options) {
  const [open, setOpen] = useState(false)
  const close = () => setOpen(false)
  const wrapRef = useCloseOutside(open, close)
  const { list, sheets } = usePostOptions(props, close)
  if (!list) return null

  return (
    <div ref={wrapRef} className="relative -mr-2 shrink-0">
      {sheets}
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
        <div className="absolute right-0 top-full z-20">
          <div className={`${menuLook} origin-top-right animate-menu`}>{list}</div>
        </div>
      )}
    </div>
  )
}
