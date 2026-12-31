import { ArrowUpRight, HeartHandshake, Users, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { toWhatsappUrl } from '../../lib/contact'
import { useSiteContact } from '../../lib/siteContact'
import { WhatsAppIcon } from '../ui/SocialIcons'

/**
 * Floating WhatsApp Support button offering quick access to:
 * 1. Official Faculty Group / WhatsApp Channel
 * 2. Direct Support message to the BASSA Director of Welfare
 */
export default function FloatingWhatsAppButton({
  desktopLeftClass = 'md:left-6',
  hidden: hideOnScroll = false,
}: {
  desktopLeftClass?: string
  hidden?: boolean
}) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const hidden = hideOnScroll && !open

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

  const contact = useSiteContact()
  const welfareBaseUrl = contact.welfare_whatsapp ? toWhatsappUrl(contact.welfare_whatsapp) : null
  const welfareSupportUrl = welfareBaseUrl
    ? `${welfareBaseUrl}?text=${encodeURIComponent(
        `Hello ${contact.welfare_name} (BASSA Director of Welfare), I need student welfare support.`,
      )}`
    : ''
  if (!contact.whatsapp_group_url && !welfareSupportUrl) return null

  return (
    <div ref={containerRef} data-tour="whatsapp-support" inert={hidden} className={`fixed bottom-24 left-4 z-[850] md:bottom-6 transition-[opacity,transform,left] duration-300 ${hidden ? 'pointer-events-none translate-y-6 opacity-0' : ''} ${desktopLeftClass}`}>
      {open && (
        <div
          role="dialog"
          aria-label="WhatsApp Faculty Support Options"
          className="mb-3 w-[min(20rem,calc(100vw-2rem))] animate-fade-in rounded-2xl border border-line bg-card p-3 text-fg shadow-float"
        >
          <div className="mb-2 flex items-center justify-between px-1">
            <p className="text-xs font-bold uppercase tracking-wider text-heading">
              BASSA WhatsApp Support
            </p>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close WhatsApp support menu"
              className="flex h-11 w-11 items-center justify-center rounded-full text-fg-muted hover:bg-line/50 hover:text-fg"
            >
              <X size={15} aria-hidden />
            </button>
          </div>

          <div className="space-y-2">
            {contact.whatsapp_group_url && <a
              href={contact.whatsapp_group_url}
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
            </a>}

            {welfareSupportUrl && <a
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
                    Support · {contact.welfare_name}
                  </span>
                </div>
              </div>
              <ArrowUpRight size={16} className="shrink-0 text-fg-muted" aria-hidden />
            </a>}
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-label="Open WhatsApp Faculty Group and Welfare Support"
        title="WhatsApp Support & Group"
        className="group flex items-center gap-2.5 glass rounded-full p-1 transition-transform duration-200 hover:-translate-y-0.5 active:scale-95 xl:p-1.5 xl:pr-4"
      >
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-strong text-white md:h-12 md:w-12">
          <WhatsAppIcon size={24} />
        </span>
        <span className="hidden text-left xl:block">
          <span className="block text-xs font-extrabold tracking-tight text-heading">
            WhatsApp Support
          </span>
          <span className="block text-xs font-medium text-fg-muted">
            Group &amp; Welfare Help
          </span>
        </span>
      </button>
    </div>
  )
}
