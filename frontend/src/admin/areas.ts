import {
  Activity,
  AppWindow,
  BadgeCheck,
  Banknote,
  BookOpen,
  Database,
  FileText,
  Flag,
  Globe,
  GraduationCap,
  Landmark,
  LayoutDashboard,
  LifeBuoy,
  ListChecks,
  Megaphone,
  MessageSquare,
  Newspaper,
  PenLine,
  Plug,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Users,
  Vote,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { AdminBranch } from '../lib/types'

export interface Section {
  id: string
  label: string
  icon: LucideIcon
  about: string
}

export interface Area {
  branch: AdminBranch
  /** The word in the address: /admin/super/students. */
  path: string
  label: string
  about: string
  /** The two buttons on the dashboard's first card. */
  actions: [{ label: string; section: string; create?: boolean }, { label: string; section: string; create?: boolean }]
  sections: Section[]
}

const overview: Section = { id: 'overview', label: 'Overview', icon: LayoutDashboard, about: '' }

export const AREAS: Area[] = [
  {
    branch: 'software',
    path: 'super',
    label: 'Super admin',
    about: 'Everything happening on the site, in one place.',
    actions: [
      { label: 'Invite admin', section: 'admins', create: true },
      { label: 'View accounts', section: 'students' },
    ],
    sections: [
      overview,
      { id: 'students', label: 'Accounts', icon: GraduationCap, about: 'Everyone who signed up, BASSA and Non-BASSA. Open one to see what they did, warn, email or suspend them.' },
      { id: 'reports', label: 'Reported', icon: Flag, about: 'Accounts people have reported.' },
      { id: 'help', label: 'Help', icon: LifeBuoy, about: 'Messages from Help and support.' },
      { id: 'admins', label: 'Admins', icon: ShieldCheck, about: 'Invite people to help run the site, and manage those who do.' },
      { id: 'records', label: 'Records', icon: Database, about: 'Departments, staff, leaders, alumni and more.' },
      { id: 'details', label: 'Details', icon: Globe, about: 'Contact links and the About page.' },
      { id: 'connections', label: 'Connections', icon: Plug, about: 'Whether photos, email and the cache are working.' },
      { id: 'handover', label: 'Handover', icon: Users, about: 'Change who holds each office.' },
      { id: 'privacy', label: 'Privacy', icon: FileText, about: 'Requests to remove or correct personal data.' },
      { id: 'activity', label: 'Activity', icon: Activity, about: 'What every admin did.' },
    ],
  },
  {
    branch: 'creative',
    path: 'creative',
    label: 'Creative',
    about: 'The feed, blog, announcements, guides and showcase.',
    actions: [
      { label: 'New post', section: 'feed', create: true },
      { label: 'Write a blog', section: 'blog' },
    ],
    sections: [
      overview,
      { id: 'feed', label: 'Feed', icon: Newspaper, about: 'Every post in Public Information. Pin, hide or delete any of them.' },
      { id: 'commercials', label: 'Commercials', icon: Sparkles, about: 'Announcements that float up when people open the app.' },
      { id: 'blog', label: 'Blog', icon: PenLine, about: 'Write and publish articles.' },
      { id: 'announcements', label: 'Notices', icon: Megaphone, about: 'Announcements on the home page.' },
      { id: 'guides', label: 'Guides', icon: BookOpen, about: 'Step by step help for students.' },
      { id: 'showcase', label: 'Showcase', icon: AppWindow, about: 'Approve student apps and creative profiles.' },
    ],
  },
  {
    branch: 'alert',
    path: 'alert',
    label: 'Alert',
    about: 'Safety reports, Student Voice and scam warnings.',
    actions: [
      { label: 'Open reports', section: 'reports' },
      { label: 'Student Voice', section: 'voice' },
    ],
    sections: [
      overview,
      { id: 'reports', label: 'Reports', icon: ShieldAlert, about: 'Bullying, threats, harassment and misconduct.' },
      { id: 'voice', label: 'Voice', icon: MessageSquare, about: 'Ideas, suggestions and complaints from students.' },
      { id: 'scams', label: 'Scams', icon: Banknote, about: 'Warning signs, official fees and payment channels.' },
    ],
  },
  {
    branch: 'electoral',
    path: 'electoral',
    label: 'Electoral',
    about: 'Elections, candidates and the list of students who can vote.',
    actions: [
      { label: 'Manage elections', section: 'elections' },
      { label: 'Candidates', section: 'candidates' },
    ],
    sections: [
      overview,
      { id: 'elections', label: 'Elections', icon: Vote, about: 'Create elections and open or close each stage.' },
      { id: 'candidates', label: 'Candidates', icon: UserCheck, about: 'Verify payments and approve who goes on the ballot.' },
      { id: 'members', label: 'Members', icon: BadgeCheck, about: 'Check who is a BASSA member.' },
      { id: 'students', label: 'Voters', icon: ListChecks, about: 'The official student list. Only students on it can vote.' },
      { id: 'settings', label: 'Bank account', icon: Landmark, about: 'The bank account for candidate form payments.' },
    ],
  },
]

/** One heading in the menu and the pages under it. */
export interface MenuGroup {
  area: Area
  sections: Section[]
}

/**
 * The pages this admin can open, all in one menu. A Super admin has every area
 * on the same page and a single overview, so there is nothing to switch between.
 */
export function menuFor(areas: Area[]): MenuGroup[] {
  const isSuper = areas.some((a) => a.branch === 'software')
  return areas.map((area) => ({
    area,
    sections: isSuper && area.branch !== 'software' ? area.sections.filter((s) => s.id !== 'overview') : area.sections,
  }))
}
