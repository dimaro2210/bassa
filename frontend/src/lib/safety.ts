import type { LucideIcon } from 'lucide-react'
import {
  AlertOctagon,
  Banknote,
  Hand,
  Laptop,
  ShieldAlert,
  UserX,
} from 'lucide-react'
import type {
  AccusedRole,
  SafetyCategory,
  SafetyReportStatusCode,
  SafetyUrgency,
} from './types'

export interface SafetyCategoryOption {
  value: SafetyCategory
  label: string
  hint: string
  icon: LucideIcon
}

export const SAFETY_CATEGORIES: SafetyCategoryOption[] = [
  {
    value: 'PHYSICAL_BULLYING',
    label: 'Physical Bullying & Assault',
    hint: 'Hitting, pushing, fighting, or physical intimidation on campus',
    icon: Hand,
  },
  {
    value: 'CYBER_BULLYING',
    label: 'Cyberbullying & Online Abuse',
    hint: 'Harassment in chats or social media, blackmail, doxxing, or leaked photos',
    icon: Laptop,
  },
  {
    value: 'THREAT_INTIMIDATION',
    label: 'Threats & Intimidation',
    hint: 'Verbal threats, stalking, group coercion, or feeling unsafe',
    icon: AlertOctagon,
  },
  {
    value: 'CHEATED_EXTORTION',
    label: 'Cheated or Extorted',
    hint: 'Unfair treatment, forced levies, withheld grades, or fee scams',
    icon: Banknote,
  },
  {
    value: 'LECTURER_MISCONDUCT',
    label: 'Lecturer Harassment / Coercion',
    hint: 'A lecturer or staff asking to sleep with you, sex-for-grades, or unwanted advances',
    icon: UserX,
  },
  {
    value: 'OTHER_SAFETY',
    label: 'Other Safety Concern',
    hint: 'Any other urgent welfare, harassment, or personal safety issue',
    icon: ShieldAlert,
  },
]

export const URGENCY_OPTIONS: { value: SafetyUrgency; label: string; hint: string }[] = [
  {
    value: 'STANDARD',
    label: 'Standard review',
    hint: 'Confidential Welfare & Ethics review',
  },
  {
    value: 'URGENT',
    label: 'Urgent — ongoing threat',
    hint: 'Prioritised immediately because you feel in danger or pressured now',
  },
]

export const ACCUSED_ROLES: { value: AccusedRole; label: string }[] = [
  { value: 'FELLOW_STUDENT', label: 'Fellow student(s)' },
  { value: 'LECTURER_STAFF', label: 'Lecturer or staff member' },
  { value: 'GROUP_OR_OUTSIDER', label: 'Group, cult, or outsider' },
  { value: 'PREFER_NOT_TO_SAY', label: 'Prefer not to say' },
]

export const SAFETY_STATUS_STEPS: { code: SafetyReportStatusCode; label: string; text: string }[] = [
  { code: 'RECEIVED', label: 'Received', text: 'Your confidential report reached BASSA Welfare & Ethics.' },
  { code: 'UNDER_REVIEW', label: 'Under review', text: 'A vetted Welfare moderator is reviewing the report.' },
  { code: 'ACTION_TAKEN', label: 'Action taken', text: 'BASSA has acted and left an update below.' },
  { code: 'CLOSED', label: 'Closed', text: 'This safety report has been concluded.' },
]
