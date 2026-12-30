import { useCallback, useEffect, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { useDataSaver, useStoredState } from '../../lib/storage'
import { useAuth } from '../../lib/useAuth'
import BottomTabBar from './BottomTabBar'
import DesktopSidebar from './DesktopSidebar'
import FloatingVoiceButton from './FloatingVoiceButton'
import FloatingWhatsAppButton from './FloatingWhatsAppButton'
import Footer from './Footer'
import Header from './Header'
import MobileMenu from './MobileMenu'
import PublicationToast from './PublicationToast'
import { AppTourProvider } from '../ui/AppTour'

const FOOTER_ROUTES = new Set(['/', '/about'])

export default function Layout() {
  const [menuOpen, setMenuOpen] = useState(false)
  const openMenu = useCallback(() => setMenuOpen(true), [])
  const closeMenu = useCallback(() => setMenuOpen(false), [])
  const { pathname } = useLocation()
  const { me } = useAuth()
  const [sidebarCollapsed, setSidebarCollapsed] = useStoredState('bassa:sidebar-collapsed', false)
  useDataSaver()

  const showFooter = FOOTER_ROUTES.has(pathname)
  const hasDesktopSidebar = Boolean(me?.authenticated)
  const desktopOffsetClass = hasDesktopSidebar
    ? sidebarCollapsed
      ? 'md:pl-[76px]'
      : 'md:pl-[264px]'
    : ''
  const floatingLeftClass = hasDesktopSidebar
    ? sidebarCollapsed
      ? 'md:left-[92px]'
      : 'md:left-[280px]'
    : 'md:left-6'

  // New page: start at the top, like a normal page load.
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  return (
    <AppTourProvider>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[3000] focus:rounded-full focus:bg-white focus:px-4 focus:py-2 focus:font-semibold focus:text-link"
      >
        Skip to content
      </a>
      <Header onOpenMenu={openMenu} />
      <DesktopSidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
      />
      <MobileMenu open={menuOpen} onClose={closeMenu} />
      <div className={`transition-[padding-left] duration-200 ${desktopOffsetClass}`}>
        <main
          id="main"
          className={`min-h-[70vh] pt-20 sm:pt-24 ${
            hasDesktopSidebar ? 'md:pt-0' : ''
          } ${showFooter ? '' : 'pb-24 md:pb-10'}`}
        >
          <Outlet />
        </main>
        {showFooter && <Footer />}
      </div>
      <FloatingWhatsAppButton desktopLeftClass={floatingLeftClass} />
      <FloatingVoiceButton />
      <PublicationToast desktopLeftClass={floatingLeftClass} />
      <BottomTabBar onOpenMenu={openMenu} />
    </AppTourProvider>
  )
}
