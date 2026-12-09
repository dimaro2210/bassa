import type { LucideIcon } from 'lucide-react'
import {
  BookOpen,
  Building2,
  FileText,
  GraduationCap,
  History,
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
  Vote,
} from 'lucide-react'

export interface NavItem {
  to: string
  label: string
  icon: LucideIcon
}

/** Desktop header links. */
export const primaryNav: NavItem[] = [
  { to: '/', label: 'Home', icon: Home },
  { to: '/start', label: 'Student Hub', icon: Sparkles },
  { to: '/departments', label: 'Departments', icon: Building2 },
  { to: '/executives', label: 'Executives', icon: UserRound },
  { to: '/voting', label: 'Voting', icon: Vote },
  { to: '/alumni', label: 'Alumni', icon: GraduationCap },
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
  { to: '/', label: 'Home', icon: Home },
  { to: '/start', label: 'Student Hub', icon: Sparkles },
  { to: '/about', label: 'About', icon: Info },
  { to: '/departments', label: 'Departments', icon: Building2 },
  { to: '/executives', label: 'Current Executives', icon: UserRound },
  { to: '/voting', label: 'Voting Portal', icon: Vote },
  { to: '/alumni', label: 'Alumni', icon: GraduationCap },
  { to: '/leadership/staff', label: 'Staff Directory', icon: Users },
  { to: '/leadership/students?view=past', label: 'Past Executives', icon: History },
  { to: '/leadership/students', label: 'Leadership Archive', icon: UserRound },
  { to: '/constitution', label: 'Constitution', icon: FileText },
  { to: '/tutorials', label: 'Portal Guides', icon: BookOpen },
  { to: '/scams', label: 'Scam Alert', icon: ShieldAlert },
  { to: '/voice', label: 'Student Voice', icon: Megaphone },
  { to: '/blog', label: 'Blog', icon: Newspaper },
  { to: '/login', label: 'Log In', icon: LogIn },
]
