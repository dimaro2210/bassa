import { Check, Share2 } from 'lucide-react'
import { useState } from 'react'
import { ICON } from '../../lib/icons'
import { shareLink } from '../../lib/share'

interface ShareButtonProps {
  title: string
  className?: string
}

/** Uses the phone share sheet when available, otherwise copies the link. */
export default function ShareButton({ title, className = 'btn-outline' }: ShareButtonProps) {
  const [copied, setCopied] = useState(false)

  async function share() {
    if (!(await shareLink(title, window.location.href))) return
    setCopied(true)
    window.setTimeout(() => setCopied(false), 2000)
  }

  return (
    <button type="button" onClick={share} className={className}>
      {copied ? <Check size={ICON.md} aria-hidden /> : <Share2 size={ICON.md} aria-hidden />}
      {copied ? 'Link Copied' : 'Share'}
    </button>
  )
}
