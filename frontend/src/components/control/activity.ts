import type { AuditRow } from '../../lib/types'

const PHRASES: Record<string, string> = {
  ADMIN_ACCOUNT_CREATED: 'created an admin account',
  ADMIN_ACCOUNT_UPDATED: 'changed an admin account',
  ADMIN_ACCOUNT_REVOKED: 'removed an admin',
  MEMBERSHIP_DECIDED: 'decided on a BASSA membership',
  MEMBERSHIP_VERIFIED: 'was verified by the student list',
  REPORT_HANDLED: 'handled a reported account',
  HELP_ANSWERED: 'answered a help message',
  ADMIN_INVITED: 'invited someone to be an admin',
  ADMIN_INVITE_ACCEPTED: 'accepted an invitation and became an admin',
  ADMIN_INVITE_DECLINED: 'turned down an admin invitation',
  ADMIN_INVITE_CANCELLED: 'cancelled an admin invitation',
  ADMIN_SIGNED_IN: 'signed in',
  LOGIN_LOCKED: 'locked an account after too many wrong passwords',
  ANONYMOUS_REPORT_OPENED: 'opened an anonymous safety report',
  STUDENT_SUSPENDED: 'suspended a student',
  STUDENT_REINSTATED: 'let a student back in',
  STUDENT_EMAIL_VERIFIED: 'verified their email',
  STUDENT_LIST_UPLOADED: 'uploaded the student list',
  PUBLICATION_UPLOADED: 'posted to the feed',
  PUBLICATION_UPDATED: 'changed a post',
  PUBLICATION_DELETED: 'deleted a post',
  PUBLICATION_COMMENT_REMOVED: 'removed a comment',
  SITE_DETAILS_UPDATED: 'changed the site details',
  TENURE_CHANGED: 'handed over an office',
  TENURE_ENDED: "ended an office holder's tenure",
  POST_STATUS_CHANGED: 'changed a blog post',
  GUIDE_STATUS_CHANGED: 'changed a guide',
  PRIVACY_REQUEST_STATUS_CHANGED: 'handled a privacy request',
}

const RECORD_VERBS: Record<string, string> = {
  RECORD_ADDED: 'added',
  RECORD_UPDATED: 'changed',
  RECORD_DELETED: 'deleted',
}

const RECORD_NAMES: Record<string, string> = {
  FacultyProfile: 'the faculty details',
  Department: 'a department',
  Programme: 'a programme',
  StaffMember: 'a staff member',
  Leader: 'a student leader',
  Office: 'an office',
  Alumnus: 'an alumnus',
  HistoryEvent: 'a history event',
  ConstitutionVersion: 'a constitution',
  BlogCategory: 'a blog category',
}

/** "TENURE_CHANGED" as words that follow the admin's name. */
export function describeAction(row: Pick<AuditRow, 'action' | 'object_type'>): string {
  if (row.action in RECORD_VERBS) return `${RECORD_VERBS[row.action]} ${RECORD_NAMES[row.object_type] ?? 'a record'}`
  return PHRASES[row.action] ?? row.action.toLowerCase().replaceAll('_', ' ')
}
