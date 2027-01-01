import { createContext, useContext } from 'react'
import type { MentionNotice, PeopleNotices, PublicPublication } from './types'

export interface NotificationsContextValue {
  items: PublicPublication[]
  unreadCount: number
  lastReadId: number
  liveToast: PublicPublication | null
  dismissToast: () => void
  markAllRead: () => void
  openPublication: (pub: PublicPublication) => void
  prependPublication: (pub: PublicPublication) => void
  mentions: MentionNotice[]
  unreadMentions: number
  /** New followers and profile visits. */
  people: PeopleNotices | null
  unreadPeople: number
  /** Marks mentions, followers and visits as read. */
  markMentionsRead: () => void
}

export const NotificationsContext = createContext<NotificationsContextValue | null>(null)

export function usePublicationNotifications(): NotificationsContextValue {
  const ctx = useContext(NotificationsContext)
  if (!ctx) {
    throw new Error('usePublicationNotifications must be used inside PublicationNotificationsProvider')
  }
  return ctx
}
