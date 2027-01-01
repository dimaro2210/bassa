import { X } from 'lucide-react'
import { useRef } from 'react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { ICON } from '../../lib/icons'
import { useDialog } from '../../lib/useDialog'

/** A panel over the feed: a bottom sheet on phones, centred on wider screens. */
export default function Sheet({
  title,
  onClose,
  children,
  className = '',
}: {
  title: string
  onClose: () => void
  children: ReactNode
  className?: string
}) {
  const panelRef = useRef<HTMLDivElement>(null)
  useDialog(panelRef, onClose)

  return createPortal(
    <div
      className="fixed inset-0 z-[2100] flex items-end justify-center bg-black/60 sm:items-center sm:p-6"
      onClick={onClose}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className={`flex max-h-[92dvh] w-full max-w-[470px] flex-col overflow-hidden rounded-t-3xl bg-card shadow-float outline-none sm:rounded-3xl ${className}`}
      >
        <div className="flex items-center justify-between border-b border-line py-1.5 pl-4 pr-1.5">
          <h2 className="text-base font-bold text-heading">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-11 w-11 items-center justify-center rounded-full text-fg hover:bg-fg/5"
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
