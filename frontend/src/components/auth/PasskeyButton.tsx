import { Fingerprint } from 'lucide-react'
import { useState } from 'react'
import { ICON } from '../../lib/icons'
import { passkeyProblem, signInWithPasskey, useCanUsePasskeys } from '../../lib/passkeys'
import type { Me } from '../../lib/types'

/** Sign in with the fingerprint, face or screen lock. Shows only on devices that have one. */
export default function PasskeyButton({ onDone, onProblem }: { onDone: (me: Me | null) => void | Promise<void>; onProblem: (text: string | null) => void }) {
  const can = useCanUsePasskeys()
  const [busy, setBusy] = useState(false)
  if (!can) return null

  async function press() {
    setBusy(true)
    onProblem(null)
    try {
      await onDone(await signInWithPasskey())
    } catch (error) {
      onProblem(passkeyProblem(error))
    }
    setBusy(false)
  }

  return (
    <button type="button" onClick={press} disabled={busy} className="btn-outline w-full disabled:opacity-70">
      <Fingerprint size={ICON.md} aria-hidden />
      {busy ? 'Waiting for your device…' : 'Use fingerprint or face'}
    </button>
  )
}
