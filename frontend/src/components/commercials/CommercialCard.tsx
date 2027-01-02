import { X } from 'lucide-react'
import { useRef } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { ICON } from '../../lib/icons'
import type { Commercial } from '../../lib/types'
import { useDialog } from '../../lib/useDialog'

/** The rings of the BASSA seal, for a commercial without a picture. */
function Rings() {
  return (
    <svg viewBox="0 0 400 220" aria-hidden className="h-full w-full">
      <g fill="none" strokeWidth="3" className="commercial-rings" style={{ transformOrigin: '200px 110px' }}>
        <ellipse cx="200" cy="110" rx="170" ry="52" stroke="#2fb85c" transform="rotate(24 200 110)" />
        <ellipse cx="200" cy="110" rx="170" ry="52" stroke="#fff" transform="rotate(-24 200 110)" />
        <ellipse cx="200" cy="110" rx="100" ry="46" stroke="#ef3b45" transform="rotate(90 200 110)" />
      </g>
      <image href="/images/bassa-logo.webp" x="140" y="50" width="120" height="120" />
    </svg>
  )
}

/**
 * A floating announcement: picture or video, words, and one button. The cross
 * sits under it, within a thumb's reach. Without onTap it is a preview, whose button only closes it.
 */
export default function CommercialCard({ item, onClose, onTap }: { item: Omit<Commercial, 'id' | 'often'>; onClose: () => void; onTap?: () => void }) {
  const panelRef = useRef<HTMLDivElement>(null)
  useDialog(panelRef, onClose)
  const media = item.video_url || item.image_url
  const press = () => {
    onTap?.()
    onClose()
  }
  const buttonLook = 'flex min-h-12 w-full items-center justify-center rounded-full bg-uat-blue px-6 text-center font-bold text-white transition-transform active:scale-[0.98]'

  return createPortal(
    <div className="commercial-back fixed inset-0 z-[2200] flex overflow-y-auto p-5" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={panelRef} role="dialog" aria-modal="true" aria-label={item.title} tabIndex={-1} style={{ animation: 'none' }} className="m-auto w-full max-w-[22rem] outline-none">
        <div className="commercial-float overflow-hidden rounded-[28px] bg-card shadow-float">
          {item.video_url ? (
            <video src={item.video_url} poster={item.image_url ?? undefined} controls playsInline preload="none" className="max-h-[56dvh] w-full bg-black" />
          ) : item.image_url ? (
            <img src={item.image_url} alt="" className="max-h-[56dvh] w-full bg-black object-contain" />
          ) : (
            <div className="bg-[#0b2a4f] px-4 pt-6 pb-3">
              <Rings />
            </div>
          )}
          <div className={`px-5 pb-5 text-center ${media ? 'pt-4' : 'pt-5'}`}>
            <h2 className="text-xl font-bold leading-tight text-heading [overflow-wrap:anywhere]">{item.title}</h2>
            {item.text && <p className="mt-1.5 whitespace-pre-line text-fg-muted [overflow-wrap:anywhere]">{item.text}</p>}
            {item.button && item.link && (
              <div className="mt-4">
                {!onTap ? (
                  <button type="button" onClick={onClose} className={buttonLook}>{item.button}</button>
                ) : item.link.startsWith('/') ? (
                  <Link to={item.link} onClick={press} className={buttonLook}>{item.button}</Link>
                ) : (
                  <a href={item.link} target="_blank" rel="noopener noreferrer" onClick={press} className={buttonLook}>{item.button}</a>
                )}
              </div>
            )}
          </div>
        </div>
        <button type="button" onClick={onClose} aria-label="Close" className="mx-auto mt-5 flex h-12 w-12 items-center justify-center rounded-full border-2 border-white/80 text-white transition-colors hover:bg-white/15">
          <X size={ICON.lg} aria-hidden />
        </button>
      </div>
    </div>,
    document.body,
  )
}
