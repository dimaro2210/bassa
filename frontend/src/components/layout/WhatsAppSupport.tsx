import { ArrowUpRight, HeartHandshake, Users } from 'lucide-react'
import { useState } from 'react'
import type { ReactNode } from 'react'
import { toWhatsappUrl } from '../../lib/contact'
import { useSiteContact } from '../../lib/siteContact'
import Sheet from '../publications/Sheet'

/**
 * WhatsApp help, opened from the top bar or the sidebar: the faculty group and
 * the Director of Welfare. `open` is null until a contact is set in the admin panel.
 */
export default function WhatsAppSupport({ children }: { children: (open: (() => void) | null) => ReactNode }) {
  const [open, setOpen] = useState(false)
  const contact = useSiteContact()
  const welfareBaseUrl = contact.welfare_whatsapp ? toWhatsappUrl(contact.welfare_whatsapp) : null
  const welfareSupportUrl = welfareBaseUrl
    ? `${welfareBaseUrl}?text=${encodeURIComponent(
        `Hello ${contact.welfare_name} (BASSA Director of Welfare), I need student welfare support.`,
      )}`
    : ''
  const available = Boolean(contact.whatsapp_group_url || welfareSupportUrl)

  return (
    <>
      {children(available ? () => setOpen(true) : null)}
      {open && (
        <Sheet title="WhatsApp Support" onClose={() => setOpen(false)}>
          <div className="space-y-2 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4">
            {contact.whatsapp_group_url && (
              <a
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
              </a>
            )}

            {welfareSupportUrl && (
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
                    <span className="block text-sm font-bold text-fg">Message Director of Welfare</span>
                    <span className="block text-xs text-fg-muted">Support · {contact.welfare_name}</span>
                  </div>
                </div>
                <ArrowUpRight size={16} className="shrink-0 text-fg-muted" aria-hidden />
              </a>
            )}
          </div>
        </Sheet>
      )}
    </>
  )
}
