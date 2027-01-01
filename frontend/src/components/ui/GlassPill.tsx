import { useLayoutEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'

/**
 * The glass behind the current link of a menu. Put it inside the menu, which must be
 * `relative isolate`. It finds the link marked aria-current and glides there. It moves
 * with CSS alone, so it stays smooth while the new page is being built.
 */
export default function GlassPill({ className = 'rounded-xl' }: { className?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const { pathname, search } = useLocation()

  useLayoutEffect(() => {
    const pill = ref.current
    const menu = pill?.parentElement
    if (!pill || !menu) return
    const place = (glide: boolean) => {
      const link = menu.querySelector<HTMLElement>('[aria-current="page"]')
      if (!link) {
        pill.style.opacity = '0'
        return
      }
      const from = menu.getBoundingClientRect()
      const to = link.getBoundingClientRect()
      // Coming from a page that is not in this menu, it appears in place.
      pill.style.transition = glide && pill.style.opacity === '1' ? '' : 'none'
      pill.style.width = `${to.width}px`
      pill.style.height = `${to.height}px`
      pill.style.transform = `translate(${to.left - from.left - menu.clientLeft + menu.scrollLeft}px, ${to.top - from.top - menu.clientTop + menu.scrollTop}px)`
      pill.style.opacity = '1'
    }
    place(true)
    let first = true
    const watch = new ResizeObserver(() => {
      if (!first) place(false)
      first = false
    })
    watch.observe(menu)
    return () => watch.disconnect()
  }, [pathname, search])

  return <span ref={ref} aria-hidden className={`glass-pill ${className}`} />
}
