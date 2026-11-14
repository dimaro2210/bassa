import { useCallback, useEffect, useState } from 'react'

// localStorage and sessionStorage can throw (private mode, blocked storage).
// These helpers fail quietly so the site still works without them.

function read(store: 'local' | 'session', key: string): string | null {
  try {
    return (store === 'local' ? window.localStorage : window.sessionStorage).getItem(key)
  } catch {
    return null
  }
}

function write(store: 'local' | 'session', key: string, value: string): void {
  try {
    ;(store === 'local' ? window.localStorage : window.sessionStorage).setItem(key, value)
  } catch {
    // Storage unavailable: keep the value in memory only.
  }
}

export function useStoredState<T>(
  key: string,
  initial: T,
  store: 'local' | 'session' = 'local',
): [T, (value: T) => void] {
  const [value, setValue] = useState<T>(() => {
    const raw = read(store, key)
    if (raw === null) return initial
    try {
      return JSON.parse(raw) as T
    } catch {
      return initial
    }
  })

  const update = useCallback(
    (next: T) => {
      setValue(next)
      write(store, key, JSON.stringify(next))
    },
    [key, store],
  )

  return [value, update]
}

/** Data saver mode: hides decorative photos to save mobile data. */
export function useDataSaver(): [boolean, (on: boolean) => void] {
  const [on, setOn] = useStoredState('bassa:data-saver', false)
  useEffect(() => {
    document.documentElement.classList.toggle('data-saver', on)
  }, [on])
  return [on, setOn]
}
