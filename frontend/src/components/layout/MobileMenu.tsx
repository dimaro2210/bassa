import { CircleUser, LogIn, Moon, Sun, X } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { NavLink } from 'react-router-dom'
import { firstName, useAuth } from '../../lib/useAuth'
import { ICON } from '../../lib/icons'
import { useTheme } from '../../lib/storage'
import DataSaverSwitch from '../ui/DataSaverSwitch'
import { fullNav, publicNav } from './navigation'
import type { NavItem } from './navigation'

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
  const name = firstName(me)
  // Signed in: show full hub links; guest: show only public pages + Log In.
  const items: NavItem[] = me?.authenticated
    ? fullNav.map((item) => (item.to === '/login' ? { to: '/account', label: name || 'Account', icon: CircleUser } : item))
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

  if (!open) return null

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label="Menu"
      className="bg-mobile-menu fixed inset-0 z-[2000] flex animate-fade-in flex-col overflow-y-auto px-6 pb-[calc(2.5rem+env(safe-area-inset-bottom))] pt-[calc(1rem+env(safe-area-inset-top))]"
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
      <nav aria-label="All pages" className="mx-auto mt-2 w-full max-w-sm">
        <ul className="grid gap-1">
          {items.map((item) => (
            <li key={`${item.to}-${item.label}`}>
              <NavLink
                to={item.to}
                end={item.to === '/'}
                onClick={onClose}
                className={({ isActive }) =>
                  `flex min-h-12 items-center gap-4 rounded-xl px-4 text-lg font-semibold text-white transition-colors duration-150 hover:bg-white/15 active:bg-white/25 ${
                    isActive ? 'bg-white/20' : ''
                  }`
                }
              >
                <item.icon size={ICON.lg} aria-hidden />
                {item.label}
              </NavLink>
            </li>
          ))}
        </ul>
        <div className="mt-6 space-y-4 border-t border-white/25 pt-4">
          <button
            type="button"
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            className="flex min-h-11 w-full items-center justify-between gap-4 rounded-xl px-1 text-left font-semibold text-white transition-colors hover:bg-white/10"
          >
            <span className="flex items-center gap-3">
              {theme === 'dark' ? <Sun size={ICON.md} aria-hidden /> : <Moon size={ICON.md} aria-hidden />}
              <span>{theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}</span>
            </span>
          </button>
          <DataSaverSwitch />
        </div>
      </nav>
    </div>
  )
}
