import { Ellipsis, Eye, EyeOff, Flag, Pin, PinOff, Share2, SquarePen, Trash2 } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { ApiError, apiDelete, apiPatch } from '../../lib/api'
import { ICON } from '../../lib/icons'
import { share } from '../../lib/share'
import type { PublicPublication } from '../../lib/types'
import { useAuth } from '../../lib/useAuth'
import FloatingMenu from '../ui/FloatingMenu'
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

  function sharePost() {
    close()
    void share(pub.title, `${window.location.origin}/publications/${pub.slug}`)
  }

  const open = (name: 'edit' | 'report') => () => {
    close()
    setSheet(name)
  }
  const canReport = me?.authenticated === true && !pub.is_mine && !pub.is_official && Boolean(pub.author_handle)

  const options: { label: string; icon: LucideIcon; press: () => void; danger?: boolean }[] = []
  if (pub.is_mine) {
    options.push({ label: 'Share', icon: Share2, press: sharePost })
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
              className={`flex min-h-11 w-full items-center gap-2.5 whitespace-nowrap rounded-xl pl-3 pr-5 text-left text-[15px] font-semibold pointer-fine:min-h-9 transition-colors hover:bg-fg/10 active:bg-fg/15 disabled:opacity-60 ${
                option.danger ? 'text-signal' : 'text-fg'
              }`}
            >
              <option.icon size={ICON.sm} className="shrink-0" aria-hidden />
              {option.label}
            </button>
          ))}
          {note && (
            <p role="status" className="max-w-56 px-3 py-1.5 text-sm font-semibold text-fg">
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

/** The three dots of a post. */
export default function PostMenu(props: Options) {
  const [open, setOpen] = useState(false)
  const close = () => setOpen(false)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const { list, sheets } = usePostOptions(props, close)
  if (!list) return null

  return (
    <div className="-mr-2 shrink-0">
      {sheets}
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-label="Post options"
        className="flex h-11 w-11 items-center justify-center rounded-full text-fg hover:bg-fg/5"
      >
        <Ellipsis size={ICON.md} aria-hidden />
      </button>
      {open && (
        <FloatingMenu button={buttonRef} onClose={close}>
          {list}
        </FloatingMenu>
      )}
    </div>
  )
}
