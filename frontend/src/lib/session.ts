/** The academic session now, for example 2026/2027. It turns over in October, as on the server. */
export function currentSession(today = new Date()): string {
  const start = today.getMonth() >= 9 ? today.getFullYear() : today.getFullYear() - 1
  return `${start}/${start + 1}`
}
