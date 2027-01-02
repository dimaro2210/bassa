import { Check, Link2, Mail, MessageSquareText, Send } from 'lucide-react'
import { useState } from 'react'
import type { ReactNode } from 'react'
import { closeShare, useShared } from '../../lib/share'
import Sheet from '../publications/Sheet'
import { FacebookIcon, WhatsAppIcon, XIcon } from './SocialIcons'

const look = 'group flex w-full flex-col items-center gap-1.5 rounded-2xl py-2 text-sm font-semibold text-fg'
const round = 'flex h-14 w-14 items-center justify-center rounded-full text-white transition-transform duration-150 group-hover:scale-105 group-active:scale-95'

/** Where to send a link. One for the whole app, opened by share() in lib/share.ts. */
export default function ShareSheet() {
  const shared = useShared()
  return shared && <Panel key={shared.url} {...shared} />
}

function Panel({ title, url }: { title: string; url: string }) {
  const [copied, setCopied] = useState<'yes' | 'failed' | null>(null)
  const link = encodeURIComponent(url)
  const words = encodeURIComponent(title)
  const both = encodeURIComponent(`${title}\n${url}`)
  const apps: { name: string; colour: string; icon: ReactNode; href: string }[] = [
    { name: 'WhatsApp', colour: 'bg-[#128c4b]', icon: <WhatsAppIcon size={28} />, href: `https://wa.me/?text=${both}` },
    { name: 'Facebook', colour: 'bg-[#1877f2]', icon: <FacebookIcon size={28} />, href: `https://www.facebook.com/sharer/sharer.php?u=${link}` },
    { name: 'X', colour: 'bg-black ring-1 ring-white/20', icon: <XIcon size={24} />, href: `https://x.com/intent/post?text=${words}&url=${link}` },
    { name: 'Telegram', colour: 'bg-[#1c8adb]', icon: <Send size={26} aria-hidden />, href: `https://t.me/share/url?url=${link}&text=${words}` },
    { name: 'Email', colour: 'bg-[#5b6472]', icon: <Mail size={26} aria-hidden />, href: `mailto:?subject=${words}&body=${both}` },
    { name: 'SMS', colour: 'bg-brand-strong', icon: <MessageSquareText size={26} aria-hidden />, href: `sms:?&body=${both}` },
  ]

  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      setCopied('yes')
      window.setTimeout(closeShare, 900)
    } catch {
      setCopied('failed')
    }
  }

  return (
    <Sheet title="Share" onClose={closeShare}>
      <div className="overflow-y-auto p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(5.25rem,1fr))] gap-1">
          <li>
            <button type="button" onClick={copy} className={look}>
              <span className={`${round} bg-uat-blue`}>{copied === 'yes' ? <Check size={26} aria-hidden /> : <Link2 size={26} aria-hidden />}</span>
              <span role="status">{copied === 'yes' ? 'Copied' : 'Copy link'}</span>
            </button>
          </li>
          {apps.map((app) => (
            <li key={app.name}>
              <a href={app.href} target="_blank" rel="noopener noreferrer" onClick={closeShare} className={look}>
                <span className={`${round} ${app.colour}`}>{app.icon}</span>
                {app.name}
              </a>
            </li>
          ))}
        </ul>
        {copied === 'failed' && (
          <label className="mt-3 block text-sm font-semibold text-fg">
            Your browser blocked copying. Copy it here:
            <input readOnly value={url} onFocus={(e) => e.target.select()} className="mt-1 min-h-11 w-full rounded-xl bg-canvas px-3 font-normal ring-1 ring-line" />
          </label>
        )}
      </div>
    </Sheet>
  )
}
