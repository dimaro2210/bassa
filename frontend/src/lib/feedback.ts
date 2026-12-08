import type { LucideIcon } from 'lucide-react'
import { CircleAlert, Lightbulb, MessageCircle, MessageSquarePlus } from 'lucide-react'
import type { FeedbackCategory, FeedbackStatusCode } from './types'

export interface CategoryOption {
  value: FeedbackCategory
  label: string
  hint: string
  icon: LucideIcon
  /** Response target in days. Keep in step with FEEDBACK_TARGET_HOURS in Django settings. */
  days: number
}

export const CATEGORIES: CategoryOption[] = [
  { value: 'IDEA', label: 'Idea', hint: 'Something new BASSA could start', icon: Lightbulb, days: 7 },
  { value: 'SUGGESTION', label: 'Suggestion', hint: 'A way to improve something', icon: MessageSquarePlus, days: 5 },
  { value: 'COMPLAINT', label: 'Complaint', hint: 'Something that went wrong', icon: CircleAlert, days: 3 },
  { value: 'OTHER', label: 'Other', hint: 'Anything else', icon: MessageCircle, days: 5 },
]

export function isCategory(value: string | null): value is FeedbackCategory {
  return CATEGORIES.some((option) => option.value === value)
}

/** Where a student came from when another page links here (?ref=...). */
export const REFERENCES: Record<string, string> = {
  scam: 'Reporting a scam',
  constitution: 'Reporting an error in the constitution',
  guide: 'Feedback on a portal guide',
  alumni: 'Submitting or updating an alumni profile',
}

export const STATUS_STEPS: { code: FeedbackStatusCode; label: string; text: string }[] = [
  { code: 'RECEIVED', label: 'Received', text: 'Your message reached BASSA.' },
  { code: 'UNDER_REVIEW', label: 'Under review', text: 'A moderator is looking into it.' },
  { code: 'RESPONDED', label: 'Responded', text: 'BASSA has replied below.' },
  { code: 'CLOSED', label: 'Closed', text: 'This submission is finished.' },
]

export function daysText(hours: number): string {
  const days = Math.round(hours / 24)
  return days === 1 ? '1 day' : `${days} days`
}
