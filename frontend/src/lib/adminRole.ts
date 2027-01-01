import type { Me } from './types'

/** "Super admin" or the one area this admin looks after, for buttons that open the admin page. */
export function adminRole(me: Me | null): string {
  if (!me?.authenticated) return ''
  if (me.admin_branches?.includes('software')) return 'Super admin'
  return me.roles.find((role) => role.endsWith('Admin')) ?? 'admin'
}
