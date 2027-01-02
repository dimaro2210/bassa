import { Share2 } from 'lucide-react'
import { ICON } from '../../lib/icons'
import { share } from '../../lib/share'

/** Shares the page that is open. */
export default function ShareButton({ title, className = 'btn-outline' }: { title: string; className?: string }) {
  return (
    <button type="button" onClick={() => void share(title, window.location.href)} className={className}>
      <Share2 size={ICON.md} aria-hidden />
      Share
    </button>
  )
}
