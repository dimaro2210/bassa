import type { LucideIcon } from 'lucide-react'
import {
  BookOpen,
  Building2,
  FileText,
  Home,
  Info,
  LogIn,
  Megaphone,
  MessageSquare,
  Newspaper,
  ShieldAlert,
  Sparkles,
  UserRound,
  Users,
} from 'lucide-react'

export interface NavItem {
  to: string
  label: string
  icon: LucideIcon
}

/** Desktop header links. */
export const primaryNav: NavItem[] = [
  { to: '/', label: 'Home', icon: Home },
  { to: '/start', label: 'Start Here', icon: Sparkles },
  { to: '/about', label: 'About', icon: Info },
  { to: '/departments', label: 'Departments', icon: Building2 },
  { to: '/leadership/staff', label: 'Staff', icon: Users },
  { to: '/constitution', label: 'Constitution', icon: FileText },
]

/** Phone bottom tab bar (blueprint section 2). "More" opens the full menu. */
export const tabNav: NavItem[] = [
  { to: '/', label: 'Home', icon: Home },
  { to: '/tutorials', label: 'Guides', icon: BookOpen },
  { to: '/voice', label: 'Voice', icon: MessageSquare },
  { to: '/leadership/students', label: 'Leaders', icon: UserRound },
]

/** Everything, shown in the full-screen menu. */
export const fullNav: NavItem[] = [
  ...primaryNav,
  { to: '/leadership/students', label: 'Student Leaders', icon: UserRound },
  { to: '/tutorials', label: 'Portal Guides', icon: BookOpen },
  { to: '/scams', label: 'Scam Alert', icon: ShieldAlert },
  { to: '/voice', label: 'Student Voice', icon: Megaphone },
  { to: '/blog', label: 'Blog', icon: Newspaper },
  { to: '/login', label: 'Log In', icon: LogIn },
]
