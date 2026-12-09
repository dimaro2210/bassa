import { useCallback, useEffect, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import BottomTabBar from './BottomTabBar'
import FloatingVoiceButton from './FloatingVoiceButton'
import FloatingWhatsAppButton from './FloatingWhatsAppButton'
import Footer from './Footer'
import Header from './Header'
import MobileMenu from './MobileMenu'

export default function Layout() {
  const [menuOpen, setMenuOpen] = useState(false)
  const openMenu = useCallback(() => setMenuOpen(true), [])
  const closeMenu = useCallback(() => setMenuOpen(false), [])
  const { pathname } = useLocation()

  // New page: start at the top, like a normal page load.
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[3000] focus:rounded-full focus:bg-white focus:px-4 focus:py-2 focus:font-semibold focus:text-link"
      >
        Skip to content
      </a>
      <Header onOpenMenu={openMenu} />
      <MobileMenu open={menuOpen} onClose={closeMenu} />
      <main id="main" className="min-h-[70vh] pt-16 sm:pt-20">
        <Outlet />
      </main>
      <Footer />
      <FloatingWhatsAppButton />
      <FloatingVoiceButton />
      <BottomTabBar onOpenMenu={openMenu} />
    </>
  )
}
