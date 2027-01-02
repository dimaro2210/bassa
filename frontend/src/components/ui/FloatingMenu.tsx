import { useEffect, useLayoutEffect, useRef } from 'react'
import type { ReactNode, RefObject } from 'react'
import { createPortal } from 'react-dom'

const EDGE = 8

/** The look of a small glass menu. As wide as its longest line, never wider than the screen. */
export const menuLook = 'glass glass-menu w-max max-w-[calc(100vw-1rem)] rounded-2xl p-1 shadow-float'

/**
 * A glass menu beside the button that opened it: under it, or over it when there is
 * more room there, and always wholly on the screen. Closes on a press elsewhere,
 * Escape, or when the page moves.
 */
export default function FloatingMenu({ button, onClose, children }: { button: RefObject<HTMLElement | null>; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const closeRef = useRef(onClose)
  useEffect(() => {
    closeRef.current = onClose
  })

  useLayoutEffect(() => {
    const menu = ref.current
    if (!menu || !button.current) return
    const place = () => {
      const from = button.current!.getBoundingClientRect()
      const { offsetWidth: width, offsetHeight: height } = menu
      const right = document.documentElement.clientWidth
      const below = window.innerHeight - from.bottom
      const up = below < height + EDGE && from.top > below
      const top = up ? from.top - height - 4 : from.bottom + 4
      menu.style.left = `${Math.max(EDGE, Math.min(from.right - width, right - width - EDGE))}px`
      menu.style.top = `${Math.max(EDGE, Math.min(top, window.innerHeight - height - EDGE))}px`
      menu.style.transformOrigin = up ? 'bottom right' : 'top right'
    }
    place()
    const watch = new ResizeObserver(place)
    watch.observe(menu)
    return () => watch.disconnect()
  }, [button])

  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      const at = e.target as Node
      if (!ref.current?.contains(at) && !button.current?.contains(at)) closeRef.current()
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      closeRef.current()
      button.current?.focus()
    }
    const onMove = (e: Event) => {
      if (!ref.current?.contains(e.target as Node)) closeRef.current()
    }
    window.addEventListener('pointerdown', onDown)
    window.addEventListener('keydown', onKey)
    window.addEventListener('scroll', onMove, { capture: true, passive: true })
    window.addEventListener('resize', onMove)
    return () => {
      window.removeEventListener('pointerdown', onDown)
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('scroll', onMove, { capture: true })
      window.removeEventListener('resize', onMove)
    }
  }, [button])

  return createPortal(
    <div ref={ref} style={{ position: 'fixed', maxHeight: 'calc(100dvh - 1rem)' }} className={`${menuLook} z-[2060] animate-menu overflow-y-auto`}>
      {children}
    </div>,
    document.body,
  )
}
