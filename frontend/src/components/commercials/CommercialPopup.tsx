import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { apiGet, apiPost } from '../../lib/api'
import type { Commercial } from '../../lib/types'
import { useAuth } from '../../lib/useAuth'
import CommercialCard from './CommercialCard'

const SEEN = 'bassa:commercials'
/** Where somebody is in the middle of something. */
const BUSY = ['/login', '/invitation', '/settings', '/help', '/alert', '/scams']

function seenBefore(): Record<string, string> {
  try {
    return JSON.parse(window.localStorage.getItem(SEEN) ?? '{}') as Record<string, string>
  } catch {
    return {}
  }
}

function isDue(item: Commercial): boolean {
  const last = seenBefore()[item.id]
  if (!last || item.often === 'ALWAYS') return true
  return item.often === 'DAILY' && new Date(last).toDateString() !== new Date().toDateString()
}

function remember(id: number) {
  try {
    const all = Object.entries({ ...seenBefore(), [id]: new Date().toISOString() })
    window.localStorage.setItem(SEEN, JSON.stringify(Object.fromEntries(all.slice(-50))))
  } catch {
    // Storage is blocked, so it may show again next time.
  }
}

/** Greets people with the newest commercial when they open the app. One each time, so nobody has to close a pile. */
export default function CommercialPopup() {
  const { me } = useAuth()
  const { pathname } = useLocation()
  const [next, setNext] = useState<Commercial | null>(null)
  const [open, setOpen] = useState(false)
  const [done, setDone] = useState(false)
  const person = me === null ? undefined : me.authenticated ? me.id : 0
  const busy = BUSY.some((path) => pathname.startsWith(path))

  useEffect(() => {
    if (person === undefined || done) return
    const controller = new AbortController()
    apiGet<Commercial[]>('/commercials/now/', controller.signal)
      .then((items) => setNext(items.find(isDue) ?? null))
      .catch(() => undefined)
    return () => controller.abort()
  }, [person, done])

  // Waits until nothing else is open, such as the welcome tour.
  useEffect(() => {
    if (!next || open || done || busy) return
    const timer = window.setInterval(() => {
      if (document.hidden || document.querySelector('[role="dialog"], [aria-modal="true"]')) return
      setOpen(true)
      remember(next.id)
      apiPost(`/commercials/${next.id}/count/`, { what: 'view' }).catch(() => undefined)
    }, 1500)
    return () => window.clearInterval(timer)
  }, [next, open, done, busy])

  if (!next || !open) return null
  return (
    <CommercialCard
      item={next}
      onClose={() => {
        setOpen(false)
        setDone(true)
      }}
      onTap={() => void apiPost(`/commercials/${next.id}/count/`, { what: 'tap' }).catch(() => undefined)}
    />
  )
}
