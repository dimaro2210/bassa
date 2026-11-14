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
