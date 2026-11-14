import { Check, Share2 } from 'lucide-react'
import { useState } from 'react'
import { ICON } from '../../lib/icons'

interface ShareButtonProps {
  title: string
  className?: string
}

/** Uses the phone share sheet when available, otherwise copies the link. */
export default function ShareButton({ title, className = 'btn-outline' }: ShareButtonProps) {
  const [copied, setCopied] = useState(false)

  async function share() {
    const url = window.location.href
    try {
      if (navigator.share) {
        await navigator.share({ title, url })
        return
      }
      await navigator.clipboard.writeText(url)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      // The user closed the share sheet, or the clipboard is blocked.
    }
  }

  return (
    <button type="button" onClick={share} className={className}>
      {copied ? <Check size={ICON.md} aria-hidden /> : <Share2 size={ICON.md} aria-hidden />}
      {copied ? 'Link Copied' : 'Share'}
    </button>
  )
}
