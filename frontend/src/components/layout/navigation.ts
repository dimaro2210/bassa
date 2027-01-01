import type { LucideIcon } from 'lucide-react'
import {
  BookOpen,
  Building2,
  FileText,
  GraduationCap,
  History,
  LifeBuoy,
  Home,
  Info,
  LogIn,
  Megaphone,
  MessageSquare,
  Newspaper,
  Palette,
  Search,
  ShieldAlert,
  ShoppingBag,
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

/** Public header links visible before login (minimal guest preview). */
export const publicNav: NavItem[] = [
  { to: '/', label: 'Home', icon: Home },
  { to: '/publications', label: 'Public Info', icon: Newspaper },
  { to: '/about', label: 'About', icon: Info },
  { to: '/voice', label: 'Student Voice', icon: Megaphone },
  { to: '/alert', label: 'Safety Alert', icon: ShieldAlert },
  { to: '/help', label: 'Help', icon: LifeBuoy },
]

/** Desktop header links when signed in. */
export const primaryNav: NavItem[] = [
  { to: '/', label: 'Home', icon: Home },
  { to: '/start', label: 'Student Hub', icon: Sparkles },
  { to: '/publications', label: 'Public Info', icon: Newspaper },
  { to: '/departments', label: 'Departments', icon: Building2 },
  { to: '/executives', label: 'Executives', icon: UserRound },
  { to: '/voting', label: 'Voting', icon: Vote },
  { to: '/showcase', label: 'Creatives', icon: Palette },
  { to: '/alumni', label: 'Alumni', icon: GraduationCap },
]

/** Public bottom bar tabs before login. */
export const publicTabNav: NavItem[] = [
  { to: '/', label: 'Home', icon: Home },
  { to: '/publications', label: 'Info', icon: Newspaper },
  { to: '/alert', label: 'Alert', icon: ShieldAlert },
  { to: '/login', label: 'Log In', icon: LogIn },
]

/** Phone bottom tab bar when signed in. "More" opens the full menu. */
export const tabNav: NavItem[] = [
  { to: '/', label: 'Home', icon: Home },
  { to: '/publications', label: 'Info', icon: Newspaper },
  { to: '/search', label: 'Search', icon: Search },
  { to: '/voice', label: 'Voice', icon: MessageSquare },
]

/** Everything, shown in the full-screen menu. */
export const fullNav: NavItem[] = [
  { to: '/', label: 'Home', icon: Home },
  { to: '/start', label: 'Student Hub', icon: Sparkles },
  { to: '/publications', label: 'Public Information', icon: Newspaper },
  { to: '/about', label: 'About', icon: Info },
  { to: '/departments', label: 'Departments', icon: Building2 },
  { to: '/executives', label: 'Current Executives', icon: UserRound },
  { to: '/voting', label: 'Voting Portal', icon: Vote },
  { to: '/market', label: 'Market', icon: ShoppingBag },
  { to: '/showcase', label: 'Apps & Creatives', icon: Palette },
  { to: '/alumni', label: 'Alumni', icon: GraduationCap },
  { to: '/leadership/staff', label: 'Staff Directory', icon: Users },
  { to: '/leadership/students?view=past', label: 'Past Executives', icon: History },
  { to: '/leadership/students', label: 'Leadership Archive', icon: UserRound },
  { to: '/constitution', label: 'Constitution', icon: FileText },
  { to: '/tutorials', label: 'Portal Guides', icon: BookOpen },
  { to: '/alert', label: 'Safety Alert', icon: ShieldAlert },
  { to: '/voice', label: 'Student Voice', icon: Megaphone },
  { to: '/blog', label: 'Blog', icon: Newspaper },
  { to: '/help', label: 'Help and support', icon: LifeBuoy },
  { to: '/login', label: 'Log In', icon: LogIn },
]
