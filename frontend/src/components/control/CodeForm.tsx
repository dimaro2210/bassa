import { useState } from 'react'
import type { FormEvent } from 'react'
import { ApiError } from '../../lib/api'
import { field } from './styles'

export function problemText(error: unknown): string {
  return error instanceof ApiError ? error.message : 'That did not work. Check your connection and try again.'
}

/** The 6-digit code from an email. */
export default function CodeForm({
  email,
  button,
  onConfirm,
  onResend,
}: {
  email: string
  button: string
  onConfirm: (code: string) => Promise<void>
  onResend: () => Promise<void>
}) {
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<{ bad?: boolean; text: string } | null>(null)

  async function run(action: () => Promise<void>, done?: string) {
    setBusy(true)
    setNote(null)
    try {
      await action()
      if (done) setNote({ text: done })
    } catch (error) {
      setNote({ bad: true, text: problemText(error) })
    }
    setBusy(false)
  }

  return (
    <form
      onSubmit={(event: FormEvent) => {
        event.preventDefault()
        void run(() => onConfirm(code))
      }}
      className="space-y-4"
    >
      <label className="block">
        <span className="mb-1 block font-semibold text-fg">6-digit code</span>
        <input
          required
          autoFocus
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]{6}"
          maxLength={6}
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
          className={`${field} text-center text-2xl font-bold tracking-[0.4em]`}
        />
        <span className="mt-1 block text-sm text-fg-muted">Sent to {email}. Check spam if you don't see it.</span>
      </label>
      {note && (
        <p role={note.bad ? 'alert' : 'status'} className={`font-semibold ${note.bad ? 'text-signal' : 'text-success'}`}>
          {note.text}
        </p>
      )}
      <button type="submit" disabled={busy || code.length !== 6} className="btn-maroon w-full disabled:opacity-40">
        {busy ? 'Checking…' : button}
      </button>
      <button
        type="button"
        disabled={busy}
        onClick={() => void run(onResend, 'A new code is on its way.')}
        className="min-h-11 w-full font-semibold text-link"
      >
        Send another code
      </button>
    </form>
  )
}
