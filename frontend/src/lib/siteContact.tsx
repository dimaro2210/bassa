import { createContext, useContext } from 'react'
import type { ReactNode } from 'react'
import { useApi } from './api'

/** Official links, edited by the Super Admin under Control Center > Site Details. */
export interface SiteContact {
  email: string
  whatsapp_group_url: string
  whatsapp_channel_url: string
  tiktok_url: string
  /** Whoever holds the Director of Welfare office now. */
  welfare_name: string
  welfare_whatsapp: string
  /** Whether the voting page is open. Undefined until loaded. */
  voting_live?: boolean
}

const EMPTY: SiteContact = {
  email: '',
  whatsapp_group_url: '',
  whatsapp_channel_url: '',
  tiktok_url: '',
  welfare_name: '',
  welfare_whatsapp: '',
}

const SiteContactContext = createContext<SiteContact>(EMPTY)

export function SiteContactProvider({ children }: { children: ReactNode }) {
  const { data } = useApi<SiteContact>('/contact/')
  return <SiteContactContext.Provider value={data ?? EMPTY}>{children}</SiteContactContext.Provider>
}

/** Fields are empty until loaded, or when an admin has left them out. Hide the link then. */
export function useSiteContact(): SiteContact {
  return useContext(SiteContactContext)
}

/** "https://tiktok.com/@uatfbas" becomes "@uatfbas". */
export function tiktokHandle(url: string): string {
  return url.match(/@[\w.]+/)?.[0] ?? 'TikTok'
}
