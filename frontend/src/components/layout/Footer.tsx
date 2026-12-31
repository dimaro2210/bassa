import { Globe, Mail, MapPin, Megaphone, Search, Vote } from 'lucide-react'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ICON } from '../../lib/icons'
import { tiktokHandle, useSiteContact } from '../../lib/siteContact'
import { useAuth } from '../../lib/useAuth'
import Logo from '../brand/Logo'
import DataSaverSwitch from '../ui/DataSaverSwitch'
import { TikTokIcon, WhatsAppIcon } from '../ui/SocialIcons'

const YEAR = new Date().getFullYear()

const guestFooterColumns = [
  {
    title: 'Public Information',
    links: [
      { to: '/', label: 'Home' },
      { to: '/publications', label: 'Public Information' },
      { to: '/about', label: 'About the Faculty' },
      { to: '/alert', label: 'Safety Alert' },
      { to: '/privacy', label: 'Privacy Notice' },
      { to: '/terms', label: 'Terms & Conditions' },
      { to: '/login', label: 'Log In / Register' },
    ],
  },
]

const footerColumns = [
  {
    title: 'Faculty',
    links: [
      { to: '/start', label: 'Student Hub' },
      { to: '/about', label: 'About the Faculty' },
      { to: '/departments', label: 'Departments' },
      { to: '/leadership/staff', label: 'Staff Directory' },
      { to: '/constitution', label: 'Constitution' },
    ],
  },
  {
    title: 'Governance',
    links: [
      { to: '/voting', label: 'Voting Portal' },
      { to: '/showcase', label: 'Apps & Creatives' },
      { to: '/executives', label: 'Current Executives' },
      { to: '/alumni', label: 'BASSA Alumni' },
      { to: '/leadership/students', label: 'Student Leaders' },
    ],
  },
  {
    title: 'Resources',
    links: [
      { to: '/tutorials', label: 'Portal Guides' },
      { to: '/publications', label: 'Public Information' },
      { to: '/alert', label: 'Safety Alert' },
      { to: '/voice', label: 'Student Voice' },
      { to: '/blog', label: 'Campus Blog' },
      { to: '/privacy', label: 'Privacy Notice' },
      { to: '/terms', label: 'Terms & Conditions' },
    ],
  },
]

/** Split two-card glassmorphic footer preserving the BASSA maroon-rose brand surface. */
export default function Footer() {
  const contact = useSiteContact()
  const { me } = useAuth()
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const columns = me?.authenticated ? footerColumns : guestFooterColumns

  function handleSearch(event: FormEvent) {
    event.preventDefault()
    const trimmed = query.trim()
    navigate(trimmed ? `/search?q=${encodeURIComponent(trimmed)}` : '/search')
    setQuery('')
  }

  return (
    <footer className="bg-canvas px-2.5 pb-24 pt-4 sm:px-5 sm:pb-6 sm:pt-6">
      <div className="mx-auto grid max-w-[1460px] gap-4 lg:grid-cols-[minmax(280px,0.92fr)_2.08fr]">
        {/* Left brand panel preserving original BASSA maroon-rose gradient */}
        <div className="bg-footer flex flex-col justify-between gap-8 rounded-[28px] p-7 text-white shadow-card sm:rounded-[32px] sm:p-8">
          <div>
            <Logo variant="dark" />
            <p className="mt-5 max-w-xs text-sm leading-relaxed text-white/90">
              Basic and Applied Sciences Student Association, University of Africa, Toru-Orua, Bayelsa State.
            </p>
          </div>

          <div className="space-y-4">
            <p className="text-sm font-semibold tracking-wide text-white">
              Knowledge · Research · Service.
            </p>

            <div className="flex flex-wrap items-center gap-2" aria-label="Official faculty channels and quick links">
              {contact.whatsapp_channel_url && (
              <a
                href={contact.whatsapp_channel_url}
                target="_blank"
                rel="noreferrer"
                aria-label="Faculty WhatsApp Channel"
                title="WhatsApp Channel"
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/25 bg-white/10 text-white transition-colors hover:bg-white/20"
              >
                <WhatsAppIcon size={ICON.sm} />
              </a>
              )}
              {contact.tiktok_url && (
              <a
                href={contact.tiktok_url}
                target="_blank"
                rel="noreferrer"
                aria-label="Faculty TikTok"
                title="TikTok"
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/25 bg-white/10 text-white transition-colors hover:bg-white/20"
              >
                <TikTokIcon size={ICON.sm} />
              </a>
              )}
              {contact.email && (
              <a
                href={`mailto:${contact.email}`}
                aria-label={`Email ${contact.email}`}
                title={contact.email}
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/25 bg-white/10 text-white transition-colors hover:bg-white/20"
              >
                <Mail size={ICON.sm} aria-hidden />
              </a>
              )}
              <Link
                to="/voting"
                aria-label="Voting Portal"
                title="Voting Portal"
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/25 bg-white/10 text-white transition-colors hover:bg-white/20"
              >
                <Vote size={ICON.sm} aria-hidden />
              </Link>
              <Link
                to="/voice"
                aria-label="Student Voice"
                title="Student Voice"
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/25 bg-white/10 text-white transition-colors hover:bg-white/20"
              >
                <Megaphone size={ICON.sm} aria-hidden />
              </Link>
              <a
                href="https://my.uat.edu.ng"
                target="_blank"
                rel="noreferrer"
                aria-label="UAT Academic Portal"
                title="UAT Academic Portal"
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/25 bg-white/10 text-white transition-colors hover:bg-white/20"
              >
                <Globe size={ICON.sm} aria-hidden />
              </a>
            </div>

            <p className="text-xs text-white/80">
              &copy; {YEAR} Bassa. All rights reserved.
            </p>
          </div>
        </div>

        {/* Right directory & quick search panel */}
        <div className="card flex flex-col justify-between gap-8 rounded-[28px] p-7 text-fg sm:rounded-[32px] sm:p-9">
          <div className={`grid gap-8 sm:grid-cols-2 ${me?.authenticated ? 'md:grid-cols-4' : 'md:grid-cols-2'}`}>
            {columns.map((column) => (
              <div key={column.title}>
                <h3 className="mb-4 text-sm font-bold text-heading">{column.title}</h3>
                <ul className="space-y-1">
                  {column.links.map((link) => (
                    <li key={link.to}>
                      <Link
                        to={link.to}
                        className="inline-flex min-h-11 items-center text-sm text-fg-muted transition-colors hover:text-link"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}

            <div>
              <h3 className="mb-4 text-sm font-bold text-heading">Connect</h3>
              <ul className="space-y-3 text-sm text-fg-muted">
                <li className="flex items-start gap-2.5">
                  <MapPin size={ICON.sm} className="mt-0.5 shrink-0 text-heading" aria-hidden />
                  <span>Faculty of Basic &amp; Applied Sciences, UAT Toru-Orua</span>
                </li>
                {contact.email && (
                <li>
                  <a
                    href={`mailto:${contact.email}`}
                    className="inline-flex min-h-11 items-center gap-2 text-fg-muted transition-colors hover:text-link"
                  >
                    <Mail size={ICON.sm} className="shrink-0" aria-hidden />
                    <span>{contact.email}</span>
                  </a>
                </li>
                )}
                {contact.whatsapp_group_url && (
                <li>
                  <a
                    href={contact.whatsapp_group_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-11 items-center gap-2 text-fg-muted transition-colors hover:text-link"
                  >
                    <WhatsAppIcon size={ICON.sm} />
                    <span>Faculty WhatsApp Group</span>
                  </a>
                </li>
                )}
                {contact.whatsapp_channel_url && (
                <li>
                  <a
                    href={contact.whatsapp_channel_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-11 items-center gap-2 text-fg-muted transition-colors hover:text-link"
                  >
                    <WhatsAppIcon size={ICON.sm} />
                    <span>WhatsApp Channel</span>
                  </a>
                </li>
                )}
                {contact.tiktok_url && (
                <li>
                  <a
                    href={contact.tiktok_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-11 items-center gap-2 text-fg-muted transition-colors hover:text-link"
                  >
                    <TikTokIcon size={ICON.sm} />
                    <span>TikTok ({tiktokHandle(contact.tiktok_url)})</span>
                  </a>
                </li>
                )}
                <li>
                  <a
                    href="https://my.uat.edu.ng"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-11 items-center font-semibold text-link underline-offset-4 hover:underline"
                  >
                    UAT Academic Portal
                  </a>
                </li>
              </ul>
            </div>
          </div>

          <div className="flex flex-col gap-5 border-t border-line pt-6 lg:flex-row lg:items-end lg:justify-between">
            <form onSubmit={handleSearch} className="w-full max-w-md">
              <label htmlFor="footer-search" className="mb-2 block text-sm font-bold text-heading">
                Quick Hub Search
              </label>
              <div className="flex gap-2">
                <input
                  id="footer-search"
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Find guides, offices, or notices..."
                  className="min-h-11 w-full rounded-xl border border-line bg-canvas px-4 text-sm text-fg outline-none transition-colors placeholder:text-fg-muted focus:border-link"
                />
                <button
                  type="submit"
                  className="btn-maroon inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl px-5 py-2 text-sm font-semibold"
                >
                  <Search size={15} aria-hidden />
                  Search
                </button>
              </div>
            </form>

            <DataSaverSwitch className="max-w-xs shrink-0" />
          </div>
        </div>
      </div>
    </footer>
  )
}
