import { CircleUser, LogIn, Menu, Moon, Search, Sun } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { firstName, useAuth } from '../../lib/useAuth'
import { ICON } from '../../lib/icons'
import { useDataSaver, useTheme } from '../../lib/storage'
import Logo from '../brand/Logo'
import { primaryNav } from './navigation'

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
  const name = firstName(useAuth().me)
  const [theme, setTheme] = useTheme()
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
      className={`bar-surface fixed inset-x-0 top-0 z-[1000] pt-[env(safe-area-inset-top)] transition-shadow duration-300 ${
        scrolled ? 'shadow-bar-raised' : 'shadow-bar'
      }`}
    >
      <div className="mx-auto flex h-16 max-w-[1400px] items-center justify-between gap-3 px-4 sm:h-20 sm:px-8 lg:px-12">
        <Logo />

        <nav aria-label="Main" className="hidden xl:block">
          <ul className="flex items-center gap-8">
            {primaryNav.map((item) => (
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
          <button
            type="button"
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            className={iconButton}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
          >
            {theme === 'dark' ? <Sun size={ICON.lg} aria-hidden /> : <Moon size={ICON.lg} aria-hidden />}
          </button>
          <Link to="/search" className={iconButton} aria-label="Search">
            <Search size={ICON.lg} aria-hidden />
          </Link>
          {name ? (
            <Link to="/account" className="btn-outline ml-1 hidden sm:inline-flex" aria-label={`Your account, ${name}`}>
              <CircleUser size={ICON.md} aria-hidden />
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
