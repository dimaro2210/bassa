import { useEffect, useSyncExternalStore } from 'react'
import { apiPost } from './api'
import type { PublicationCounts, PublicationSocial, PublicPublication } from './types'

// One shared copy of each post's likes, comments and saves, so the feed, the
// post's own page and the comment sheet always agree. It is filled from the API,
// then kept current by the live stream (see realtime.tsx).
const states = new Map<number, PublicationSocial>()
const seeded = new WeakSet<PublicationSocial>()
const listeners = new Set<() => void>()

function changed(): void {
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function applySocial(next: PublicationSocial): void {
  states.set(next.id, next)
  changed()
}

/** New public numbers from the live stream. They never touch this person's own like or save. */
export function applyLiveCounts(posts: PublicationCounts[]): void {
  let any = false
  for (const post of posts) {
    const current = states.get(post.id)
    if (!current) continue
    if (
      current.like_count === post.like_count &&
      current.comment_count === post.comment_count &&
      current.last_comment_id === post.last_comment_id
    )
      continue
    states.set(post.id, { ...current, ...post })
    any = true
  }
  if (any) changed()
}

/** Each API answer is taken once, so an old cached one cannot undo newer live numbers. */
function seed(social: PublicationSocial): void {
  if (seeded.has(social)) return
  seeded.add(social)
  applySocial(social)
}

export function usePublicationSocial(pub: PublicPublication): PublicationSocial {
  useEffect(() => seed(pub.social), [pub.social])
  return useSyncExternalStore(subscribe, () => states.get(pub.id)) ?? pub.social
}

// Taps are sent one after another, so the server always ends on the last one.
let queue: Promise<unknown> = Promise.resolve()

/** Show the like or save at once, then store it. Puts it back and throws if that fails. */
export function setMark(pub: PublicPublication, field: 'liked' | 'saved', on: boolean): Promise<void> {
  const show = (value: boolean) => {
    const now = states.get(pub.id) ?? pub.social
    if (now[field] === value) return
    const step = field === 'liked' ? (value ? 1 : -1) : 0
    applySocial({ ...now, [field]: value, like_count: Math.max(0, now.like_count + step) })
  }
  show(on)
  const path = `/publications/posts/${encodeURIComponent(pub.slug)}/${field === 'liked' ? 'like' : 'save'}/`
  const request = queue.then(async () => {
    try {
      const saved = await apiPost<PublicationSocial>(path, { [field]: on })
      // If the person tapped again meanwhile, that later answer decides.
      if (saved && states.get(pub.id)?.[field] === on) applySocial(saved)
    } catch (error) {
      show(!on)
      throw error
    }
  })
  queue = request.catch(() => undefined)
  return request
}
