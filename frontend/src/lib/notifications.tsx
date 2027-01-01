import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { apiGet, apiPost } from './api'
import { useRealtimePublication, useRealtimeRefresh } from './realtime'
import type { MentionsResponse, PeopleNotices, PublicationNotificationsResponse, PublicPublication } from './types'
import { useAuth } from './useAuth'
import { NotificationsContext } from './usePublicationNotifications'
import type { NotificationsContextValue } from './usePublicationNotifications'

const LAST_READ_KEY = 'bassa:pub-last-read-id'

function readLastReadId(): number {
  try {
    const raw = window.localStorage.getItem(LAST_READ_KEY)
    const parsed = raw ? Number.parseInt(raw, 10) : 0
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0
  } catch {
    return 0
  }
}

function saveLastReadId(id: number): void {
  try {
    window.localStorage.setItem(LAST_READ_KEY, String(id))
  } catch {
    // Storage disabled.
  }
}

export function PublicationNotificationsProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate()
  const [items, setItems] = useState<PublicPublication[]>([])
  const [lastReadId, setLastReadId] = useState<number>(readLastReadId)
  const [liveToast, setLiveToast] = useState<PublicPublication | null>(null)
  const latestIdRef = useRef<number>(0)
  const toastTimerRef = useRef<number | null>(null)

  const showToastFor = useCallback(
    (pub: PublicPublication) => {
      setLiveToast(pub)
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current)
      toastTimerRef.current = window.setTimeout(() => {
        setLiveToast((current) => (current?.id === pub.id ? null : current))
      }, 10000)

      if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        try {
          const native = new Notification(`${pub.publisher_name}: ${pub.title}`, {
            body: pub.summary || 'New Public Information uploaded. Click to view.',
            icon: '/images/icon-192.png',
          })
          native.onclick = () => {
            window.focus()
            navigate(`/publications/${encodeURIComponent(pub.slug)}`)
            native.close()
          }
        } catch {
          // Ignore browser notification errors in restricted contexts.
        }
      }
    },
    [navigate],
  )

  const mergeIncoming = useCallback(
    (incoming: PublicPublication, triggerToast: boolean) => {
      setItems((prev) => {
        if (prev.some((p) => p.id === incoming.id)) return prev
        return [incoming, ...prev].slice(0, 15)
      })
      if (incoming.id > latestIdRef.current) {
        latestIdRef.current = incoming.id
      }
      if (triggerToast) showToastFor(incoming)
    },
    [showToastFor],
  )

  useRealtimePublication(
    useCallback(
      (pub: PublicPublication) => {
        mergeIncoming(pub, true)
      },
      [mergeIncoming],
    ),
  )

  useEffect(() => {
    const controller = new AbortController()

    apiGet<PublicationNotificationsResponse>('/publications/notifications/', controller.signal)
      .then((res) => {
        if (controller.signal.aborted) return
        setItems(res.items)
        latestIdRef.current = res.latest_id
      })
      .catch(() => {
        // Keep app resilient if backend is temporarily unreachable or aborted.
      })

    return () => {
      controller.abort()
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current)
    }
  }, [])

  // Mentions, followers and visits belong to the signed-in person, so they go when they sign out.
  const { me } = useAuth()
  const myId = me?.authenticated ? me.id : undefined
  const [mine, setMine] = useState<MentionsResponse & { owner?: number }>({ unread: 0, results: [] })
  const [peopleState, setPeople] = useState<(PeopleNotices & { owner: number }) | null>(null)
  const loadMentions = useCallback(() => {
    if (myId === undefined) return
    apiGet<PeopleNotices>('/auth/notices/')
      .then((res) => setPeople({ ...res, owner: myId }))
      .catch(() => undefined)
    apiGet<MentionsResponse>('/publications/mentions/')
      .then((res) => setMine({ ...res, owner: myId }))
      .catch(() => undefined)
  }, [myId])
  useEffect(loadMentions, [loadMentions])
  useRealtimeRefresh('mention', loadMentions)
  const ownMentions = mine.owner === myId && myId !== undefined ? mine : null
  const mentions = useMemo(() => ownMentions?.results ?? [], [ownMentions])
  const unreadMentions = ownMentions?.unread ?? 0
  const people = peopleState && peopleState.owner === myId ? peopleState : null
  const unreadPeople = people?.unread ?? 0
  const markMentionsRead = useCallback(() => {
    if (unreadPeople > 0) {
      setPeople((prev) => prev && { ...prev, unread: 0 })
      apiPost('/auth/notices/').catch(loadMentions)
    }
    if (unreadMentions === 0) return
    // The new ones stay highlighted until the list is next loaded.
    setMine((prev) => ({ ...prev, unread: 0 }))
    apiPost('/publications/mentions/').catch(loadMentions)
  }, [unreadMentions, unreadPeople, loadMentions])

  const unreadCount = useMemo(
    () => items.filter((item) => item.id > lastReadId).length,
    [items, lastReadId],
  )

  const markAllRead = useCallback(() => {
    const maxId = items.reduce((m, item) => Math.max(m, item.id), latestIdRef.current)
    if (maxId > lastReadId) {
      setLastReadId(maxId)
      saveLastReadId(maxId)
    }
  }, [items, lastReadId])

  const openPublication = useCallback(
    (pub: PublicPublication) => {
      if (pub.id > lastReadId) {
        setLastReadId(pub.id)
        saveLastReadId(pub.id)
      }
      setLiveToast(null)
      navigate(`/publications/${encodeURIComponent(pub.slug)}`)
    },
    [lastReadId, navigate],
  )

  const dismissToast = useCallback(() => {
    setLiveToast(null)
  }, [])

  const prependPublication = useCallback(
    (pub: PublicPublication) => {
      mergeIncoming(pub, false)
      setLastReadId((prev) => {
        const next = Math.max(prev, pub.id)
        saveLastReadId(next)
        return next
      })
    },
    [mergeIncoming],
  )

  const value = useMemo<NotificationsContextValue>(
    () => ({
      items,
      unreadCount,
      lastReadId,
      liveToast,
      dismissToast,
      markAllRead,
      openPublication,
      prependPublication,
      mentions,
      unreadMentions,
      people,
      unreadPeople,
      markMentionsRead,
    }),
    [items, unreadCount, lastReadId, liveToast, dismissToast, markAllRead, openPublication, prependPublication, mentions, unreadMentions, people, unreadPeople, markMentionsRead],
  )

  return <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>
}
