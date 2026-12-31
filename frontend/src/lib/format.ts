const dateFormat = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return ''
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? '' : dateFormat.format(date)
}

const nairaFormat = new Intl.NumberFormat('en-NG', {
  style: 'currency',
  currency: 'NGN',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
})

/** "50000.00" -> "₦50,000". Amounts arrive as strings to keep precision. */
export function formatNaira(amount: string): string {
  const value = Number(amount)
  return Number.isFinite(value) ? nairaFormat.format(value) : amount
}

/** "1 October 2025 to 30 September 2026", or "Since 1 October 2026" while current. */
export function formatTenure(start: string, end: string | null): string {
  return end ? `${formatDate(start)} to ${formatDate(end)}` : `Since ${formatDate(start)}`
}

/** "now", "5m", "3h", "2d", then the full date after a week. */
export function timeAgo(iso: string): string {
  const seconds = (Date.now() - new Date(iso).getTime()) / 1000
  if (Number.isNaN(seconds)) return ''
  if (seconds < 60) return 'now'
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m`
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h`
  if (seconds < 7 * 86400) return `${Math.floor(seconds / 86400)}d`
  return formatDate(iso)
}

const countFormat = new Intl.NumberFormat('en-GB', { notation: 'compact', maximumFractionDigits: 1 })

/** 950 -> "950", 1240 -> "1.2K". */
export function formatCount(count: number): string {
  return countFormat.format(count)
}
