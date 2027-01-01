// The admin panel is its own page (admin.html), at /admin on the main site or on
// its own address. When they are on different addresses, set both at build time:
// VITE_ADMIN_SITE_URL=https://admin.example.com VITE_MAIN_SITE_URL=https://example.com
const ADMIN = (import.meta.env.VITE_ADMIN_SITE_URL as string | undefined) || '/admin'
const MAIN = (import.meta.env.VITE_MAIN_SITE_URL as string | undefined) || ''

export const adminUrl = ADMIN

/** A page of the main site, from inside the admin panel. */
export function siteUrl(path = '/'): string {
  return `${MAIN}${path}`
}
