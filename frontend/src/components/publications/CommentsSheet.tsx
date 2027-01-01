import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import type { PublicPublication } from '../../lib/types'
import Comments from './Comments'
import Sheet from './Sheet'

export default function CommentsSheet({ pub, onClose }: { pub: PublicPublication; onClose: () => void }) {
  // A #tag or @name in a comment opens another view, so the sheet gets out of the way.
  const { key } = useLocation()
  const openedAt = useRef(key)
  useEffect(() => {
    if (key !== openedAt.current) onClose()
  }, [key, onClose])

  return (
    <Sheet title="Comments" onClose={onClose} className="h-[75dvh] sm:h-[min(75dvh,640px)]">
      <Comments pub={pub} inputId={`comment-sheet-${pub.id}`} fill />
    </Sheet>
  )
}
