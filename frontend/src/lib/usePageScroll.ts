import { useEffect, useLayoutEffect, useState } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'

const positions = new Map<string, number>()

function jumpTo(top: number) {
  // "instant" matters: the page uses smooth scrolling for in-page links.
  window.scrollTo({ top, behavior: 'instant' })
}

/** New pages open at the top. Back and Forward return to where the reader was. */
export function usePageScroll(): void {
  const { key, pathname } = useLocation()
  const type = useNavigationType()

  useEffect(() => {
    window.history.scrollRestoration = 'manual'
  }, [])

  useEffect(() => {
    const save = () => positions.set(key, window.scrollY)
    window.addEventListener('scroll', save, { passive: true })
    return () => window.removeEventListener('scroll', save)
  }, [key])

  useLayoutEffect(() => {
    const target = type === 'POP' ? (positions.get(key) ?? 0) : 0
    jumpTo(target)
    if (target === 0) return
    // The page may still be loading its content, so keep trying briefly and
    // stop as soon as the reader takes over.
    let tries = 0
    const timer = window.setInterval(() => {
      jumpTo(target)
      if (Math.abs(window.scrollY - target) < 2 || ++tries > 20) window.clearInterval(timer)
    }, 50)
    const stop = () => window.clearInterval(timer)
    window.addEventListener('wheel', stop, { once: true, passive: true })
    window.addEventListener('touchstart', stop, { once: true, passive: true })
    return () => {
      stop()
      window.removeEventListener('wheel', stop)
      window.removeEventListener('touchstart', stop)
    }
    // Filters change the query string on the same page; that must not scroll.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname])
}

/** True while the reader scrolls down, so floating buttons can move out of the way. */
export function useHideOnScroll(): boolean {
  const [hidden, setHidden] = useState(false)
  useEffect(() => {
    let last = window.scrollY
    const onScroll = () => {
      const y = window.scrollY
      if (Math.abs(y - last) < 12) return
      setHidden(y > last && y > 80)
      last = y
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])
  return hidden
}

export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches)
  useEffect(() => {
    const media = window.matchMedia(query)
    const update = () => setMatches(media.matches)
    update()
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [query])
  return matches
}
