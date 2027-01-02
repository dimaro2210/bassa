import { useEffect, useRef } from 'react'
import type { RefObject } from 'react'

// Open layers, the newest last. Only that one answers the keyboard.
const layers: object[] = []

/**
 * What every full-screen layer needs: the page behind stays still, Tab stays
 * inside, Escape closes, and focus returns to where it was. Pass active=false
 * while another layer is open on top.
 */
export function useDialog(panelRef: RefObject<HTMLElement | null>, onClose: () => void, active = true): void {
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  const activeRef = useRef(active)
  activeRef.current = active

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    panelRef.current?.focus()
    const layer = {}
    layers.push(layer)

    function onKey(event: KeyboardEvent) {
      if (!activeRef.current || layers.at(-1) !== layer) return
      if (event.key === 'Escape') closeRef.current()
      if (event.key !== 'Tab' || !panelRef.current) return
      const stops = panelRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not(:disabled), textarea, input:not(:disabled), select',
      )
      const first = stops[0]
      const last = stops[stops.length - 1]
      const focused = document.activeElement
      if (event.shiftKey && (focused === first || focused === panelRef.current)) {
        event.preventDefault()
        last?.focus()
      } else if (!event.shiftKey && focused === last) {
        event.preventDefault()
        first?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      layers.splice(layers.indexOf(layer), 1)
      document.body.style.overflow = previousOverflow
      opener?.focus({ preventScroll: true })
    }
  }, [panelRef])
}
