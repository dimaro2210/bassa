/** Build a wa.me link from a phone or WhatsApp number, converting leading Nigerian 0 to 234. */
export function toWhatsappUrl(raw: string): string | null {
  const trimmed = raw.trim()
  if (!trimmed) return null
  let digits = trimmed.replace(/\D/g, '')
  if (!digits) return null
  if (digits.startsWith('0') && digits.length === 11) {
    digits = `234${digits.slice(1)}`
  }
  return `https://wa.me/${digits}`
}

/** Build a tel: href preserving a leading + and digits. */
export function toTelHref(raw: string): string | null {
  const cleaned = raw.trim().replace(/[^\d+]/g, '')
  if (!/\d/.test(cleaned)) return null
  return `tel:${cleaned}`
}
