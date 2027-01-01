import { Palette, ShieldAlert, Vote } from 'lucide-react'
import type { AdminAccountRecord } from '../../lib/types'

export const CHOICES: { value: AdminAccountRecord['branch']; label: string; does: string; icon: typeof Palette }[] = [
  { value: 'CREATIVE_ADMIN', label: 'Creative Admin', does: 'Feed, blog, notices, guides and showcase', icon: Palette },
  { value: 'ALERT_ADMIN', label: 'Alert Admin', does: 'Safety reports, Student Voice and scam warnings', icon: ShieldAlert },
  { value: 'ELECTORAL_ADMIN', label: 'Electoral Admin', does: 'Elections, candidates, payments and the list of voters', icon: Vote },
]
