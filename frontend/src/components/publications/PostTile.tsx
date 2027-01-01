import { Images, Play } from 'lucide-react'
import { Link } from 'react-router-dom'
import { photoSize } from '../../lib/photoSize'
import { usePostViewer } from '../../lib/postViewer'
import type { PublicPublication } from '../../lib/types'
import PostViewer from './PostViewer'

/** One square of a profile. Pictures and videos open full screen; words open their own page. */
export default function PostTile({ pub }: { pub: PublicPublication }) {
  const viewer = usePostViewer(pub.id)
  const look = 'relative block aspect-square w-full overflow-hidden bg-card'

  if (!pub.image_url && !pub.video_url)
    return (
      <Link to={`/publications/${pub.slug}`} className={`${look} p-3 text-left`}>
        <span className="line-clamp-5 text-sm leading-snug text-fg [overflow-wrap:anywhere]">{pub.summary || pub.title}</span>
      </Link>
    )
  const Mark = pub.video_url ? Play : pub.images.length > 1 ? Images : null
  return (
    <>
      <button type="button" onClick={() => viewer.show()} aria-label={`Open: ${pub.title}`} className={look}>
        {pub.video_url ? (
          <video src={`${pub.video_url}#t=0.1`} preload="metadata" muted playsInline tabIndex={-1} className="h-full w-full bg-black object-cover" />
        ) : (
          <img src={photoSize(pub.image_url!, 400)} alt="" loading="lazy" className="h-full w-full object-cover" />
        )}
        {Mark && <Mark size={20} aria-hidden className="absolute right-2 top-2 text-white drop-shadow-[0_1px_3px_rgb(0_0_0/0.7)]" />}
      </button>
      {viewer.open && <PostViewer pub={pub} photo={viewer.photo} onClose={viewer.close} />}
    </>
  )
}
