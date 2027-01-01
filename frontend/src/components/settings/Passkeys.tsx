import { Fingerprint, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { apiDelete, apiGet } from '../../lib/api'
import { formatDate } from '../../lib/format'
import { ICON } from '../../lib/icons'
import { addPasskey, passkeyProblem, useCanUsePasskeys } from '../../lib/passkeys'
import type { Passkey } from '../../lib/passkeys'
import { field } from '../control/styles'

/** Turning on fingerprint or face login, and the devices that have it. */
export default function Passkeys() {
  const can = useCanUsePasskeys()
  const [devices, setDevices] = useState<Passkey[] | null>(null)
  const [asking, setAsking] = useState(false)
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<{ bad?: boolean; text: string } | null>(null)

  const load = useCallback(
    () =>
      apiGet<{ results: Passkey[] }>('/auth/passkeys/')
        .then((found) => setDevices(found.results))
        .catch(() => setNote({ bad: true, text: 'Your devices could not be loaded. Refresh the page.' })),
    [],
  )
  useEffect(() => void load(), [load])

  async function turnOn(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setNote(null)
    try {
      await addPasskey(password)
      setAsking(false)
      setPassword('')
      setNote({ text: 'Done. Next time, press "Use fingerprint or face" on the Log In page.' })
      await load()
    } catch (error) {
      const text = passkeyProblem(error)
      setNote(text ? { bad: true, text } : { text: 'Stopped. Nothing was changed.' })
    }
    setBusy(false)
  }

  async function remove(device: Passkey) {
    if (!window.confirm(`Stop fingerprint and face login on this ${device.device}?`)) return
    setNote(null)
    try {
      await apiDelete(`/auth/passkeys/${device.id}/`)
      await load()
    } catch (error) {
      setNote({ bad: true, text: passkeyProblem(error) ?? 'That did not work. Try again.' })
    }
  }

  return (
    <div className="max-w-md space-y-6">
      <p className="text-fg-muted">
        Log in with your fingerprint, face or screen lock instead of typing your password. They stay on your device. BASSA never receives them.
      </p>

      {devices && devices.length > 0 && (
        <ul className="divide-y divide-line">
          {devices.map((device) => (
            <li key={device.id} className="flex items-center gap-4 py-3">
              <Fingerprint size={ICON.lg} className="shrink-0 text-link" aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold text-fg">{device.device}</span>
                <span className="block text-sm text-fg-muted">
                  {device.last_used_at ? `Last used ${formatDate(device.last_used_at)}` : `Added ${formatDate(device.created_at)}`}
                </span>
              </span>
              <button
                type="button"
                onClick={() => void remove(device)}
                aria-label={`Remove ${device.device}`}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-fg-muted hover:bg-fg/5 hover:text-signal"
              >
                <Trash2 size={ICON.md} aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}

      {can === false && (
        <p className="text-fg-muted">This device or browser has no fingerprint, face or screen lock to use. Open BASSA on your phone to turn it on there.</p>
      )}

      {can && !asking && (
        <button type="button" onClick={() => setAsking(true)} className="btn-maroon">
          <Fingerprint size={ICON.md} aria-hidden /> Turn on for this device
        </button>
      )}

      {asking && (
        <form onSubmit={turnOn} className="space-y-4">
          <label className="block">
            <span className="mb-1 block font-semibold text-fg">Your password, to confirm it is you</span>
            <input
              required
              autoFocus
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={field}
            />
          </label>
          <div className="flex items-center gap-2">
            <button type="submit" disabled={busy} className="btn-maroon">
              {busy ? 'Waiting…' : 'Continue'}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setAsking(false)
                setPassword('')
                setNote(null)
              }}
              className="min-h-11 rounded-full px-4 font-semibold text-fg-muted hover:bg-fg/5 hover:text-fg"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {note && (
        <p role={note.bad ? 'alert' : 'status'} className={`font-semibold ${note.bad ? 'text-signal' : 'text-success'}`}>
          {note.text}
        </p>
      )}
    </div>
  )
}
