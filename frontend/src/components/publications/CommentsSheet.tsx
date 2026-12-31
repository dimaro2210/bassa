import type { PublicPublication } from '../../lib/types'
import Comments from './Comments'
import Sheet from './Sheet'

export default function CommentsSheet({ pub, onClose }: { pub: PublicPublication; onClose: () => void }) {
  return (
    <Sheet title="Comments" onClose={onClose} className="h-[75dvh] sm:h-[min(75dvh,640px)]">
      <Comments pub={pub} inputId={`comment-sheet-${pub.id}`} fill />
    </Sheet>
  )
}
