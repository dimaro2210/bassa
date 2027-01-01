import { useEffect, useSyncExternalStore } from 'react'
import { apiPost } from './api'

// One shared answer per person, so every Follow button for them on the page changes together.
const states = new Map<string, boolean>()
const seeded = new WeakSet<object>()
const listeners = new Set<() => void>()

function show(handle: string, following: boolean): void {
  if (states.get(handle) === following) return
  states.set(handle, following)
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** `source` is the API answer the value came from. Each is used once, so an old one cannot undo a newer tap. */
export function useFollowing(handle: string, following: boolean, source: object): boolean {
  useEffect(() => {
    if (seeded.has(source)) return
    seeded.add(source)
    show(handle, following)
  }, [handle, following, source])
  return useSyncExternalStore(subscribe, () => states.get(handle)) ?? following
}

/** Changes at once, then is stored. Goes back and throws if that fails. */
export async function setFollowing(handle: string, following: boolean): Promise<void> {
  show(handle, following)
  try {
    await apiPost(`/people/${encodeURIComponent(handle)}/follow/`, { following })
  } catch (error) {
    show(handle, !following)
    throw error
  }
}
