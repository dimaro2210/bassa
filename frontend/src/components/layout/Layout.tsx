import { Suspense, useCallback, useEffect, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { useDataSaver, useStoredState } from '../../lib/storage'
import { useMediaQuery, usePageScroll } from '../../lib/usePageScroll'
import { useAuth } from '../../lib/useAuth'
import CommercialPopup from '../commercials/CommercialPopup'
import BackButton from './BackButton'
import BottomTabBar from './BottomTabBar'
import DesktopSidebar from './DesktopSidebar'
import Footer from './Footer'
import Header from './Header'
import MobileMenu from './MobileMenu'
import PublicationToast from './PublicationToast'
import { AppTourProvider } from '../ui/AppTour'
import { SkeletonCards } from '../ui/States'

const FOOTER_ROUTES = new Set(['/', '/about'])

export default function Layout() {
  const [menuOpen, setMenuOpen] = useState(false)
  const openMenu = useCallback(() => setMenuOpen(true), [])
  const closeMenu = useCallback(() => setMenuOpen(false), [])
  const { pathname } = useLocation()
  const { me } = useAuth()
  const [storedCollapsed, setStoredCollapsed] = useStoredState('bassa:sidebar-collapsed', false)
  // Below 1280px the sidebar is a slim rail; opening it floats over the page
  // instead of squeezing the content.
  const wide = useMediaQuery('(min-width: 1280px)')
  const [railOpen, setRailOpen] = useState(false)
  const sidebarCollapsed = wide ? storedCollapsed : !railOpen
  const contentCollapsed = wide ? storedCollapsed : true
  usePageScroll()
  useDataSaver()

  const showFooter = FOOTER_ROUTES.has(pathname)
  const hasDesktopSidebar = Boolean(me?.authenticated)
  const desktopOffsetClass = hasDesktopSidebar
    ? contentCollapsed
      ? 'md:pl-[88px]'
      : 'md:pl-[276px]'
    : ''
  const floatingLeftClass = hasDesktopSidebar
    ? contentCollapsed
      ? 'md:left-[104px]'
      : 'md:left-[292px]'
    : 'md:left-6'

  useEffect(() => {
    setRailOpen(false)
  }, [pathname, wide])

  useEffect(() => {
    if (!railOpen) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setRailOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [railOpen])

  return (
    <AppTourProvider>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[3000] focus:rounded-full focus:bg-white focus:px-4 focus:py-2 focus:font-semibold focus:text-link"
      >
        Skip to content
      </a>
      <Header onOpenMenu={openMenu} />
      {hasDesktopSidebar && !wide && railOpen && (
        <div
          aria-hidden
          onClick={() => setRailOpen(false)}
          className="fixed inset-0 z-[990] hidden animate-fade-in bg-black/30 md:block"
        />
      )}
      <DesktopSidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => (wide ? setStoredCollapsed(!storedCollapsed) : setRailOpen(!railOpen))}
      />
      <MobileMenu open={menuOpen} onClose={closeMenu} />
      <div className={`transition-[padding-left] duration-300 ease-glide ${desktopOffsetClass}`}>
        <main
          id="main"
          className={`relative min-h-[70vh] pt-20 sm:pt-24 ${
            hasDesktopSidebar ? 'md:pt-0' : ''
          } ${showFooter ? '' : 'pb-28 md:pb-10'}`}
        >
          <BackButton />
          <Suspense
            fallback={
              <div className="mx-auto max-w-[1200px] px-4 py-14 sm:px-8">
                <SkeletonCards count={3} />
              </div>
            }
          >
            <div key={pathname.startsWith('/settings') ? '/settings' : pathname} className="page-enter">
              <Outlet />
            </div>
          </Suspense>
        </main>
        {showFooter && <Footer />}
      </div>
      <PublicationToast desktopLeftClass={floatingLeftClass} />
      <BottomTabBar />
      <CommercialPopup />
    </AppTourProvider>
  )
}
