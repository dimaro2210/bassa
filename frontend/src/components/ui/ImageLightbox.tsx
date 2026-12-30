import { X } from 'lucide-react'
import { useEffect } from 'react'
import { createPortal } from 'react-dom'

interface ImageLightboxProps {
  src: string | null
  name: string
  subtitle?: string
  onClose: () => void
}

/**
 * Full-screen magnified portrait preview opened when clicking a profile image.
 */
export default function ImageLightbox({ src, name, subtitle, onClose }: ImageLightboxProps) {
  useEffect(() => {
    if (!src) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', handleKey)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKey)
    }
  }, [src, onClose])

  if (!src) return null

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Magnified photo of ${name}`}
      className="fixed inset-0 z-[2100] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-lg rounded-[28px] border border-white/15 bg-card p-3 shadow-float sm:p-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative overflow-hidden rounded-[20px] bg-black">
          <img
            src={src}
            alt={`Magnified photo of ${name}`}
            className="max-h-[75vh] w-full object-contain"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close magnified photo"
            className="absolute right-3 top-3 inline-flex h-11 w-11 items-center justify-center rounded-full bg-black/65 text-white backdrop-blur-md transition-colors hover:bg-black/85"
          >
            <X size={20} aria-hidden />
          </button>
        </div>

        <div className="mt-3 flex items-center justify-between gap-3 px-1">
          <div className="min-w-0">
            <p className="truncate font-bold text-fg">{name}</p>
            {subtitle && <p className="truncate text-xs text-fg-muted">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl border border-line bg-canvas px-4 py-2 text-sm font-semibold text-fg transition-colors hover:bg-line/40"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
