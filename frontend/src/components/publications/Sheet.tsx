import { X } from 'lucide-react'
import { useRef } from 'react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { ICON } from '../../lib/icons'
import { useDialog } from '../../lib/useDialog'

/**
 * A panel over the page: a bottom sheet on phones. On wider screens it is centred,
 * or slides in from the right edge with side.
 */
export default function Sheet({
  title,
  onClose,
  children,
  className = '',
  side = false,
  cancel = false,
}: {
  title: string
  onClose: () => void
  children: ReactNode
  className?: string
  side?: boolean
  /** For something being filled in: says Cancel, instead of a cross. */
  cancel?: boolean
}) {
  const panelRef = useRef<HTMLDivElement>(null)
  useDialog(panelRef, onClose)

  return createPortal(
    <div
      className={`fixed inset-0 z-[2100] flex items-end justify-center bg-black/60 ${
        side ? 'animate-fade-in overflow-hidden sm:items-stretch sm:justify-end' : 'sm:items-center sm:p-6'
      }`}
      onClick={onClose}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className={`flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-3xl bg-card shadow-float outline-none ${
          side ? 'animate-slide-up sm:max-h-none sm:w-80 sm:animate-slide-left sm:rounded-none sm:rounded-l-3xl' : 'max-w-[470px] sm:rounded-3xl'
        } ${className}`}
      >
        <div className="flex items-center justify-between border-b border-line py-1.5 pl-4 pr-1.5">
          {cancel && (
            <button
              type="button"
              onClick={onClose}
              className="-ml-3 min-h-11 shrink-0 rounded-full px-3 font-semibold text-fg-muted hover:bg-fg/5 hover:text-fg"
            >
              Cancel
            </button>
          )}
          <h2 className={`min-w-0 text-base font-bold text-heading ${cancel ? 'flex-1 truncate px-2 text-center' : ''}`}>{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-fg hover:bg-fg/5"
          >
            <X size={ICON.md} aria-hidden />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  )
}
