/** Phone share sheet when available, otherwise copy. Returns true when the link was copied. */
export async function shareLink(title: string, url: string): Promise<boolean> {
  try {
    if (navigator.share) {
      await navigator.share({ title, url })
      return false
    }
    await navigator.clipboard.writeText(url)
    return true
  } catch {
    // The user closed the share sheet, or the clipboard is blocked.
    return false
  }
}
