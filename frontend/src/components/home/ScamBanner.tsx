import { ShieldAlert, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useStoredState } from '../../lib/storage'
import { ICON } from '../../lib/icons'

/** Pinned red warning on Home. Dismissed for this browser session only. */
export default function ScamBanner() {
  const [dismissed, setDismissed] = useStoredState('bassa:scam-banner-dismissed', false, 'session')
  if (dismissed) return null

  return (
    <div role="region" aria-label="Scam warning" className="bg-uat-red text-white">
      <div className="mx-auto flex max-w-[1400px] items-center gap-3 px-4 py-2 sm:px-8 lg:px-12">
        <ShieldAlert size={ICON.lg} className="shrink-0" aria-hidden />
        <p className="flex-1 text-sm font-medium sm:text-base">
          Feeling threatened, bullied, or pressured by a lecturer? You can report safely and anonymously.{' '}
          <Link to="/alert" className="font-bold underline underline-offset-2">
            Open Safety Alert
          </Link>
        </p>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full hover:bg-white/15"
          aria-label="Dismiss scam warning for this session"
        >
          <X size={ICON.md} aria-hidden />
        </button>
      </div>
    </div>
  )
}
