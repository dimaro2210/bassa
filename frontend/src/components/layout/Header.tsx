import { CircleUser, Compass, LogIn, Menu, Moon, Search, Settings2, Sun } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { firstName, useAuth } from '../../lib/useAuth'
import { ICON } from '../../lib/icons'
import { useDataSaver, useTheme } from '../../lib/storage'
import Logo from '../brand/Logo'
import { useAppTour } from '../ui/AppTour'
import NotificationBell from './NotificationBell'
import { primaryNav, publicNav } from './navigation'

interface HeaderProps {
  onOpenMenu: () => void
}

const iconButton =
  'flex h-11 w-11 items-center justify-center rounded-full text-link transition-colors duration-150 hover:bg-link/10 active:bg-link/20'

/**
 * Fixed white header from the UAT portal. Phones open the full menu from
 * the More tab, so the menu button only shows on tablets (md to xl).
 */
export default function Header({ onOpenMenu }: HeaderProps) {
  const [scrolled, setScrolled] = useState(false)
  const { me } = useAuth()
  const name = firstName(me)
  const navItems = me?.authenticated ? primaryNav : publicNav
  const [theme, setTheme] = useTheme()
  const { startCurrentPageTour } = useAppTour()
  // Applies the saved data saver class to <html> on every page.
  useDataSaver()

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 50)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <header
      className={`pointer-events-none fixed inset-x-0 top-2.5 z-[1000] px-2.5 pt-[env(safe-area-inset-top)] sm:top-3.5 sm:px-6 ${
        me?.authenticated ? 'md:hidden' : ''
      }`}
    >
      <div
        data-tour="top-header"
        className={`glass pointer-events-auto mx-auto flex h-14 max-w-[1380px] items-center justify-between gap-2 rounded-full px-3 transition-[height] duration-300 sm:gap-3 sm:px-7 ${
          scrolled ? 'sm:h-14' : 'sm:h-16'
        }`}
      >
        <Logo />

        <nav aria-label="Main" className="hidden xl:block">
          <ul className="flex items-center gap-4 text-sm 2xl:gap-7 2xl:text-base">
            {navItems.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.to === '/'}
                  className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                >
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex items-center gap-1 sm:gap-2">
          <div data-tour="notifications">
            <NotificationBell />
          </div>
          <button
            type="button"
            onClick={startCurrentPageTour}
            className={`${iconButton} max-sm:hidden`}
            aria-label="Take page tour"
            title="Page Tour"
          >
            <Compass size={ICON.lg} aria-hidden />
          </button>
          <button
            type="button"
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            className={`${iconButton} max-sm:hidden`}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
          >
            {theme === 'dark' ? <Sun size={ICON.lg} aria-hidden /> : <Moon size={ICON.lg} aria-hidden />}
          </button>
          {me?.authenticated && me.can_open_control && (
            <Link to="/control" className={`${iconButton} max-sm:hidden`} aria-label="BASSA Control Center" title="Control Center">
              <Settings2 size={ICON.lg} aria-hidden />
            </Link>
          )}
          {me?.authenticated && (
            <Link to="/search" className={iconButton} aria-label="Search">
              <Search size={ICON.lg} aria-hidden />
            </Link>
          )}
          {name ? (
            <Link to="/account" className="btn-outline ml-1 hidden sm:inline-flex" aria-label={`Your profile, ${name}`}>
              {me?.authenticated && me.avatar_url ? (
                <img src={me.avatar_url} alt="" className="h-6 w-6 rounded-full object-cover" />
              ) : (
                <CircleUser size={ICON.md} aria-hidden />
              )}
              {name}
            </Link>
          ) : (
            <Link to="/login" className="btn-maroon ml-1 hidden sm:inline-flex">
              <LogIn size={ICON.md} aria-hidden />
              Log In
            </Link>
          )}
          <button
            type="button"
            className={`${iconButton} hidden md:flex xl:hidden`}
            onClick={onOpenMenu}
            aria-label="Open menu"
            aria-haspopup="dialog"
          >
            <Menu size={ICON.lg} aria-hidden />
          </button>
        </div>
      </div>
    </header>
  )
}
