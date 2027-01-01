import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { applyLiveCounts } from './publicationSocial'
import type { PublicationCounts, PublicPublication } from './types'

const API_BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? '/api'

export type RealtimeTopic =
  | 'publication'
  | 'blog'
  | 'voice'
  | 'safety'
  | 'announcement'
  | 'election'
  | 'showcase'
  | 'mention'

export type ConnectionState = 'live' | 'reconnecting'

interface RealtimeContextValue {
  status: ConnectionState
  subscribeTopic: (topics: RealtimeTopic[], handler: () => void) => () => void
  subscribePublication: (handler: (pub: PublicPublication) => void) => () => void
}

const RealtimeContext = createContext<RealtimeContextValue | null>(null)

export function RealtimeProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<ConnectionState>('reconnecting')
  const topicListenersRef = useRef<Map<RealtimeTopic, Set<() => void>>>(new Map())
  const pubListenersRef = useRef<Set<(pub: PublicPublication) => void>>(new Set())

  const emitTopic = useCallback((topic: RealtimeTopic) => {
    const set = topicListenersRef.current.get(topic)
    if (!set) return
    for (const cb of set) cb()
  }, [])

  // Browsers allow only a few open connections per site, shared by all tabs.
  // A hidden tab lets go of its stream and catches up when it is shown again.
  useEffect(() => {
    let source: EventSource | null = null
    let lastMentions = ''

    function connect() {
      if (source || document.hidden) return
      source = new EventSource(`${API_BASE}/realtime/stream/`, { withCredentials: true })
      listen(source)
    }
    function disconnect() {
      source?.close()
      source = null
    }
    function onVisibility() {
      if (document.hidden) {
        disconnect()
        return
      }
      connect()
      for (const topic of topicListenersRef.current.keys()) emitTopic(topic)
    }

    function listen(source: EventSource) {

    source.onopen = () => setStatus('live')
    source.onerror = () => setStatus('reconnecting')

    source.addEventListener('ready', () => {
      setStatus('live')
    })

    source.addEventListener('publication', (event) => {
      try {
        const pub = JSON.parse((event as MessageEvent).data) as PublicPublication
        for (const cb of pubListenersRef.current) cb(pub)
        emitTopic('publication')
      } catch {
        // Ignore malformed SSE payload.
      }
    })

    source.addEventListener('social', (event) => {
      try {
        applyLiveCounts((JSON.parse((event as MessageEvent).data) as { posts: PublicationCounts[] }).posts)
      } catch {
        // Ignore malformed SSE payload.
      }
    })

    source.addEventListener('mentions', (event) => {
      const data = (event as MessageEvent<string>).data
      if (data === lastMentions) return
      lastMentions = data
      emitTopic('mention')
    })

    source.addEventListener('update', (event) => {
      try {
        const data = JSON.parse((event as MessageEvent).data) as { topic?: RealtimeTopic }
        if (data.topic) emitTopic(data.topic)
      } catch {
        // Ignore malformed SSE payload.
      }
    })
    }

    connect()
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      disconnect()
    }
  }, [emitTopic])

  const subscribeTopic = useCallback((topics: RealtimeTopic[], handler: () => void) => {
    for (const topic of topics) {
      let set = topicListenersRef.current.get(topic)
      if (!set) {
        set = new Set()
        topicListenersRef.current.set(topic, set)
      }
      set.add(handler)
    }
    return () => {
      for (const topic of topics) {
        topicListenersRef.current.get(topic)?.delete(handler)
      }
    }
  }, [])

  const subscribePublication = useCallback((handler: (pub: PublicPublication) => void) => {
    pubListenersRef.current.add(handler)
    return () => {
      pubListenersRef.current.delete(handler)
    }
  }, [])

  const value = useMemo<RealtimeContextValue>(
    () => ({ status, subscribeTopic, subscribePublication }),
    [status, subscribeTopic, subscribePublication],
  )

  return <RealtimeContext.Provider value={value}>{children}</RealtimeContext.Provider>
}

export function useRealtimeStatus(): ConnectionState {
  const ctx = useContext(RealtimeContext)
  return ctx?.status ?? 'reconnecting'
}

export function useRealtimePublication(handler: (pub: PublicPublication) => void): void {
  const ctx = useContext(RealtimeContext)
  const handlerRef = useRef(handler)
  handlerRef.current = handler

  useEffect(() => {
    if (!ctx) return
    return ctx.subscribePublication((pub) => handlerRef.current(pub))
  }, [ctx])
}

/** Subscribe the current view to live server updates on one or more modules. */
export function useRealtimeRefresh(topics: RealtimeTopic | RealtimeTopic[], onUpdate: () => void): void {
  const ctx = useContext(RealtimeContext)
  const callbackRef = useRef(onUpdate)
  callbackRef.current = onUpdate
  const key = Array.isArray(topics) ? topics.join(',') : topics

  useEffect(() => {
    if (!ctx) return
    const list = key.split(',') as RealtimeTopic[]
    return ctx.subscribeTopic(list, () => callbackRef.current())
  }, [ctx, key])
}
