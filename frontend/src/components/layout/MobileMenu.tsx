import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Compass, Download, LogIn, Moon, Sun, X } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { NavLink } from 'react-router-dom'
import { useAuth } from '../../lib/useAuth'
import { ICON } from '../../lib/icons'
import { useTheme } from '../../lib/storage'
import { useAppTour } from '../ui/AppTour'
import DataSaverSwitch from '../ui/DataSaverSwitch'
import { WhatsAppIcon } from '../ui/SocialIcons'
import { fullNav, publicNav, tabNav } from './navigation'
import InstallApp from './InstallApp'
import type { NavItem } from './navigation'
import WhatsAppSupport from './WhatsAppSupport'

interface MobileMenuProps {
  open: boolean
  onClose: () => void
}

/**
 * Full-screen blue gradient menu, as on the UAT portal. Traps focus while
 * open, closes on Escape and returns focus to the button that opened it.
 */
export default function MobileMenu({ open, onClose }: MobileMenuProps) {
  const dialogRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const { me } = useAuth()
  const [theme, setTheme] = useTheme()
  const { startCurrentPageTour } = useAppTour()
  const reduced = useReducedMotion()
  // Signed in: show full hub links; guest: show only public pages + Log In.
  // The bottom bar and the header already have the rest.
  const elsewhere = new Set(['/login', ...tabNav.map((item) => item.to)])
  const items: NavItem[] = me?.authenticated
    ? fullNav.filter((item) => !elsewhere.has(item.to))
    : [...publicNav, { to: '/login', label: 'Log In', icon: LogIn }]

  useEffect(() => {
    if (!open) return
    const opener = document.activeElement as HTMLElement | null
    closeRef.current?.focus()

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose()
        return
      }
      if (event.key !== 'Tab' || !dialogRef.current) return
      const focusable = dialogRef.current.querySelectorAll<HTMLElement>('a[href], button')
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last?.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first?.focus()
      }
    }

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', onKey)
      opener?.focus()
    }
  }, [open, onClose])

  return (
    // Around the menu, so their panels stay when the menu closes.
    <InstallApp>
      {(install) => (
        <WhatsAppSupport>
          {(openWhatsApp) => (
            <AnimatePresence>
              {open && (
                <motion.div
                  key="menu"
                  initial={{ opacity: 0, y: reduced ? 0 : 40 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: reduced ? 0 : 24, transition: { duration: 0.18 } }}
                  transition={{ duration: 0.36, ease: [0.32, 0.72, 0, 1] }}
                  ref={dialogRef}
                  role="dialog"
                  aria-modal="true"
                  aria-label="Menu"
                  className="bg-mobile-menu fixed inset-0 z-[2000] flex flex-col overflow-y-auto overscroll-contain px-4 sm:px-6 pb-[calc(2.5rem+env(safe-area-inset-bottom))] pt-[calc(1rem+env(safe-area-inset-top))]"
                >
                  <button
                    ref={closeRef}
                    type="button"
                    onClick={onClose}
                    className="ml-auto flex h-12 w-12 items-center justify-center rounded-full text-white transition-colors duration-150 hover:bg-white/15 active:bg-white/25"
                    aria-label="Close menu"
                  >
                    <X size={ICON.xl} aria-hidden />
                  </button>
                  <nav aria-label="All pages" className="mx-auto mt-2 w-full max-w-3xl">
                    <ul className="grid grid-cols-2 gap-1 md:grid-cols-3">
                      {items.map((item) => (
                        <li key={`${item.to}-${item.label}`}>
                          <NavLink
                            to={item.to}
                            end={item.to === '/'}
                            onClick={onClose}
                            className={({ isActive }) =>
                              `flex min-h-12 items-center gap-2.5 rounded-xl px-2 text-base font-semibold leading-tight text-white sm:gap-3 sm:px-3 transition-colors duration-150 hover:bg-white/15 active:bg-white/25 ${
                                isActive ? 'bg-white/20' : ''
                              }`
                            }
                          >
                            <item.icon size={ICON.lg} className="shrink-0" aria-hidden />
                            {item.label}
                          </NavLink>
                        </li>
                      ))}
                    </ul>
                    <div className="mt-6 space-y-2 border-t border-white/25 pt-4">
                      {openWhatsApp && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose()
                            openWhatsApp()
                          }}
                          className="flex min-h-11 w-full items-center gap-3 rounded-xl px-2 text-left font-semibold text-white sm:px-3 transition-colors hover:bg-white/10"
                        >
                          <WhatsAppIcon size={ICON.md} />
                          WhatsApp Support
                        </button>
                      )}
                      {install && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose()
                            install()
                          }}
                          className="flex min-h-11 w-full items-center gap-3 rounded-xl px-2 text-left font-semibold text-white sm:px-3 transition-colors hover:bg-white/10"
                        >
                          <Download size={ICON.md} aria-hidden />
                          Install app
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          onClose()
                          startCurrentPageTour()
                        }}
                        className="flex min-h-11 w-full items-center gap-3 rounded-xl px-2 text-left font-semibold text-white sm:px-3 transition-colors hover:bg-white/10"
                      >
                        <Compass size={ICON.md} aria-hidden />
                        Take Page Tour
                      </button>
                      <button
                        type="button"
                        onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                        className="flex min-h-11 w-full items-center justify-between gap-4 rounded-xl px-2 text-left font-semibold text-white sm:px-3 transition-colors hover:bg-white/10"
                      >
                        <span className="flex items-center gap-3">
                          {theme === 'dark' ? <Sun size={ICON.md} aria-hidden /> : <Moon size={ICON.md} aria-hidden />}
                          <span>{theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}</span>
                        </span>
                      </button>
                      <DataSaverSwitch />
                    </div>
                  </nav>
                </motion.div>
              )}
            </AnimatePresence>
          )}
        </WhatsAppSupport>
      )}
    </InstallApp>
  )
}
