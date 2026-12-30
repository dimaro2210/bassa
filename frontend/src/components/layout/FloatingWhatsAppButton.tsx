import { ArrowUpRight, HeartHandshake, Users, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { toWhatsappUrl } from '../../lib/contact'
import { FACULTY_SOCIAL } from '../../lib/social'
import { WhatsAppIcon } from '../ui/SocialIcons'

/**
 * Floating WhatsApp Support button offering quick access to:
 * 1. Official Faculty Group / WhatsApp Channel
 * 2. Direct Support message to the BASSA Director of Welfare
 */
export default function FloatingWhatsAppButton({
  desktopLeftClass = 'md:left-6',
}: {
  desktopLeftClass?: string
}) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', handleOutside)
    window.addEventListener('keydown', handleEsc)
    return () => {
      document.removeEventListener('mousedown', handleOutside)
      window.removeEventListener('keydown', handleEsc)
    }
  }, [open])

  const welfareBaseUrl = toWhatsappUrl(FACULTY_SOCIAL.welfareWhatsappNumber)
  const welfareSupportUrl = welfareBaseUrl
    ? `${welfareBaseUrl}?text=${encodeURIComponent(
        'Hello Comr. Emmanuel Captain (BASSA Director of Welfare), I need student welfare support.',
      )}`
    : FACULTY_SOCIAL.whatsappChannelUrl

  return (
    <div ref={containerRef} data-tour="whatsapp-support" className={`fixed bottom-20 left-4 z-[950] transition-[left] duration-200 md:bottom-6 ${desktopLeftClass}`}>
      {open && (
        <div
          role="dialog"
          aria-label="WhatsApp Faculty Support Options"
          className="mb-3 w-72 rounded-2xl border border-line bg-card p-3 text-fg shadow-float sm:w-80"
        >
          <div className="mb-2 flex items-center justify-between px-1">
            <p className="text-xs font-bold uppercase tracking-wider text-heading">
              BASSA WhatsApp Support
            </p>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close WhatsApp support menu"
              className="flex h-8 w-8 items-center justify-center rounded-full text-fg-muted hover:bg-line/50 hover:text-fg"
            >
              <X size={15} aria-hidden />
            </button>
          </div>

          <div className="space-y-2">
            <a
              href={FACULTY_SOCIAL.whatsappGroupUrl}
              target="_blank"
              rel="noreferrer"
              onClick={() => setOpen(false)}
              className="flex min-h-11 items-center justify-between gap-3 rounded-xl border border-line bg-canvas p-3 transition-colors hover:border-brand hover:bg-brand/10"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-strong text-white">
                  <Users size={18} aria-hidden />
                </span>
                <div>
                  <span className="block text-sm font-bold text-fg">Join the Faculty Group</span>
                  <span className="block text-xs text-fg-muted">Official BASSA WhatsApp Group</span>
                </div>
              </div>
              <ArrowUpRight size={16} className="shrink-0 text-fg-muted" aria-hidden />
            </a>

            <a
              href={welfareSupportUrl}
              target="_blank"
              rel="noreferrer"
              onClick={() => setOpen(false)}
              className="flex min-h-11 items-center justify-between gap-3 rounded-xl border border-line bg-canvas p-3 transition-colors hover:border-brand hover:bg-brand/10"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-uat-blue text-white">
                  <HeartHandshake size={18} aria-hidden />
                </span>
                <div>
                  <span className="block text-sm font-bold text-fg">
                    Message Director of Welfare
                  </span>
                  <span className="block text-xs text-fg-muted">
                    Support · {FACULTY_SOCIAL.welfareDirectorName}
                  </span>
                </div>
              </div>
              <ArrowUpRight size={16} className="shrink-0 text-fg-muted" aria-hidden />
            </a>
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-label="Open WhatsApp Faculty Group and Welfare Support"
        title="WhatsApp Support & Group"
        className="group flex items-center gap-2.5 rounded-full bg-card/95 p-1.5 pr-4 shadow-float ring-1 ring-line backdrop-blur-md transition-all duration-200 hover:-translate-y-0.5 hover:ring-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
      >
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand-strong text-white shadow-sm sm:h-14 sm:w-14">
          <WhatsAppIcon size={24} />
        </span>
        <span className="hidden text-left sm:block">
          <span className="block text-xs font-extrabold tracking-tight text-heading">
            WhatsApp Support
          </span>
          <span className="block text-[11px] font-medium text-fg-muted">
            Group &amp; Welfare Help
          </span>
        </span>
      </button>
    </div>
  )
}
