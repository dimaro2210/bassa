import { CircleUser, Compass, LogIn, Menu, Moon, Sun } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { useAuth } from '../../lib/useAuth'
import { ICON } from '../../lib/icons'
import { useDataSaver, useTheme } from '../../lib/storage'
import Logo from '../brand/Logo'
import { useAppTour } from '../ui/AppTour'
import { WhatsAppIcon } from '../ui/SocialIcons'
import NotificationBell from './NotificationBell'
import BackButton, { useHasBack } from './BackButton'
import WhatsAppSupport from './WhatsAppSupport'
import { primaryNav, publicNav } from './navigation'

interface HeaderProps {
  onOpenMenu: () => void
}

const iconButton =
  'flex h-11 w-11 items-center justify-center rounded-full text-link transition-colors duration-150 hover:bg-link/10 active:bg-link/20'

/**
 * Fixed header. Signed in, it is only the logo, notifications and the account;
 * everything else is in the bottom bar or its More menu.
 */
export default function Header({ onOpenMenu }: HeaderProps) {
  const [scrolled, setScrolled] = useState(false)
  const { me } = useAuth()
  const hasBack = useHasBack()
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
        className={`glass pointer-events-auto relative mx-auto flex h-14 max-w-[1380px] items-center justify-between gap-2 rounded-full px-3 transition-[height] duration-300 sm:gap-3 sm:px-7 ${
          scrolled ? 'sm:h-14' : 'sm:h-16'
        }`}
      >
        {hasBack && <BackButton />}
        {/* On phones the arrow has the left side to itself, and the logo moves to the middle. */}
        <div className={hasBack ? 'max-md:absolute max-md:left-1/2 max-md:-translate-x-1/2' : 'min-w-0'}>
          <Logo markOnly={me?.authenticated} markOnPhones={hasBack} />
        </div>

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
          {me?.authenticated ? (
            // Phones only: from tablets up the sidebar replaces this header.
            <Link to={me.handle ? `/people/${me.handle}` : '/settings'} aria-label="Your profile" className={iconButton}>
              {me.avatar_url ? (
                <img src={me.avatar_url} alt="" className="h-9 w-9 rounded-full object-cover" />
              ) : (
                <CircleUser size={ICON.lg} aria-hidden />
              )}
            </Link>
          ) : (
            <>
              <WhatsAppSupport>
                {(open) =>
                  open && (
                    <button
                      type="button"
                      onClick={open}
                      data-tour="whatsapp-support"
                      className={`${iconButton} !text-success`}
                      aria-label="WhatsApp support"
                      aria-haspopup="dialog"
                      title="WhatsApp Support & Group"
                    >
                      <WhatsAppIcon size={ICON.lg} />
                    </button>
                  )
                }
              </WhatsAppSupport>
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
              <Link to="/login" className="btn-maroon ml-1 hidden sm:inline-flex">
                <LogIn size={ICON.md} aria-hidden />
                Log In
              </Link>
              <button
                type="button"
                className={`${iconButton} hidden md:flex xl:hidden`}
                onClick={onOpenMenu}
                aria-label="Open menu"
                aria-haspopup="dialog"
              >
                <Menu size={ICON.lg} aria-hidden />
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  )
}
