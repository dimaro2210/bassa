import { useEffect, useRef } from 'react'
import { apiPost } from './api'
import type { PublicPublication } from './types'
import { useAuth } from './useAuth'

// Posts seen on this visit, told to the server a few at a time.
const told = new Set<number>()
let waiting: number[] = []
let timer: number | undefined

function send() {
  window.clearTimeout(timer)
  timer = undefined
  if (waiting.length === 0) return
  const ids = waiting.slice(0, 50)
  waiting = waiting.slice(50)
  apiPost('/publications/views/', { ids }).catch(() => ids.forEach((id) => told.delete(id)))
}

function seen(id: number) {
  if (told.has(id)) return
  told.add(id)
  waiting.push(id)
  timer ??= window.setTimeout(send, 4000)
}
document.addEventListener('visibilitychange', () => document.hidden && send())

/** The post's own page: opening it is a view. */
export function useOpened(pub: PublicPublication | null) {
  const { me } = useAuth()
  const id = pub && !pub.is_mine && me?.authenticated ? pub.id : null
  useEffect(() => {
    if (id !== null) seen(id)
  }, [id])
}

/** Counts a view once the post has been in the middle of the screen for a second. Never your own. */
export function useSeen<T extends HTMLElement>(pub: PublicPublication) {
  const ref = useRef<T>(null)
  const { me } = useAuth()
  const counts = me?.authenticated === true && !pub.is_mine
  useEffect(() => {
    if (!counts || !ref.current) return
    let wait: number | undefined
    const watch = new IntersectionObserver(
      ([entry]) => {
        window.clearTimeout(wait)
        if (entry.isIntersecting) wait = window.setTimeout(() => seen(pub.id), 1000)
      },
      { rootMargin: '-49% 0px -49% 0px' },
    )
    watch.observe(ref.current)
    return () => {
      window.clearTimeout(wait)
      watch.disconnect()
    }
  }, [counts, pub.id])
  return ref
}
