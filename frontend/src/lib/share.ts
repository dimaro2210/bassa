import { useSyncExternalStore } from 'react'

interface Shared {
  title: string
  url: string
}

let current: Shared | null = null
const listeners = new Set<() => void>()
function show(next: Shared | null) {
  current = next
  for (const listener of listeners) listener()
}

/** What ShareSheet.tsx is offering to share now. */
export const useShared = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => current,
  )
export const closeShare = () => show(null)

/** Opens the phone's own share panel, with every app on it. Elsewhere, ours. */
export async function share(title: string, url: string): Promise<void> {
  if (typeof navigator.share === 'function' && window.matchMedia('(pointer: coarse)').matches) {
    try {
      await navigator.share({ title, url })
      return
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return // closed without sharing
    }
  }
  show({ title, url })
}
