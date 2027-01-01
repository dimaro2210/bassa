import { useSyncExternalStore } from 'react'

/** Chrome and Edge send this when the site can be installed. TypeScript does not know it yet. */
interface InstallPromptEvent extends Event {
  prompt: () => Promise<{ outcome: 'accepted' | 'dismissed' }>
}

let waiting: InstallPromptEvent | null = null
let installed =
  window.matchMedia('(display-mode: standalone)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true
const listeners = new Set<() => void>()
const changed = () => listeners.forEach((listener) => listener())

// The event comes once, early, so it is kept here until someone presses Install app.
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault()
  waiting = event as InstallPromptEvent
  installed = false
  changed()
})
window.addEventListener('appinstalled', () => {
  waiting = null
  installed = true
  changed()
})

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** True when the site is open as an app, or was just installed. */
export const useInstalled = () => useSyncExternalStore(subscribe, () => installed)

/** Opens the browser's own install box. False when it has none to show. */
export async function askToInstall(): Promise<boolean> {
  const event = waiting
  if (!event) return false
  waiting = null // Each event can be used only once.
  try {
    await event.prompt()
    return true
  } catch {
    return false
  }
}

export type Device = 'apple' | 'android' | 'computer'

export function thisDevice(): Device {
  // An iPad says it is a Mac, but a Mac has no touch screen.
  if (/iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)) return 'apple'
  return /Android/.test(navigator.userAgent) ? 'android' : 'computer'
}
