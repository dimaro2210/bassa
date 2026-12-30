import { ArrowRight, BellRing, Film, X } from 'lucide-react'
import { ICON } from '../../lib/icons'
import { usePublicationNotifications } from '../../lib/usePublicationNotifications'

/** Real-time pop-up alert shown when a software admin uploads a new publication. */
export default function PublicationToast({
  desktopLeftClass = 'md:left-6',
}: {
  desktopLeftClass?: string
}) {
  const { liveToast, dismissToast, openPublication } = usePublicationNotifications()
  if (!liveToast) return null

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed left-3 right-3 top-20 z-[1500] mx-auto max-w-md animate-slide-up transition-[left] duration-200 sm:bottom-6 sm:left-6 sm:right-auto sm:top-auto ${desktopLeftClass}`}
    >
      <div className="card flex items-start gap-3 border-2 border-brand-strong p-3.5 shadow-float">
        {liveToast.image_url ? (
          <img
            src={liveToast.image_url}
            alt=""
            className="h-14 w-14 shrink-0 rounded-xl object-cover"
          />
        ) : (
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-brand-strong text-white">
            {liveToast.media_kind === 'VIDEO' ? (
              <Film size={ICON.lg} aria-hidden />
            ) : (
              <BellRing size={ICON.lg} aria-hidden />
            )}
          </span>
        )}

        <button
          type="button"
          onClick={() => openPublication(liveToast)}
          className="min-w-0 flex-1 text-left"
        >
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-success">
            <BellRing size={12} aria-hidden />
            New Public Information
          </span>
          <span className="mt-0.5 block line-clamp-2 text-sm font-bold text-fg">
            {liveToast.title}
          </span>
          <span className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-link">
            {liveToast.publisher_name} · Click to view
            <ArrowRight size={12} aria-hidden />
          </span>
        </button>

        <button
          type="button"
          onClick={dismissToast}
          aria-label="Dismiss publication notification"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-fg-muted hover:bg-canvas hover:text-fg"
        >
          <X size={ICON.sm} aria-hidden />
        </button>
      </div>
    </div>
  )
}
