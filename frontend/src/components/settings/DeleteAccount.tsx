import { useState } from 'react'
import type { FormEvent } from 'react'
import { apiPost } from '../../lib/api'
import { problemText } from '../control/CodeForm'
import { field } from '../control/styles'

/** Deleting your own account for good. */
export default function DeleteAccount() {
  const [password, setPassword] = useState('')
  const [sure, setSure] = useState(false)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)

  async function remove(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setProblem(null)
    try {
      await apiPost('/auth/delete-account/', { password })
      // A full load, so nothing of the account is left in this tab.
      window.location.replace('/')
    } catch (error) {
      setProblem(problemText(error))
      setBusy(false)
    }
  }

  return (
    <form onSubmit={remove} className="max-w-md space-y-5">
      <p className="text-fg">This cannot be undone. These go for good:</p>
      <ul className="list-disc space-y-1 pl-5 text-fg">
        <li>Your profile, photos and username</li>
        <li>Your posts, videos, comments and likes</li>
        <li>Your followers, and everyone you follow</li>
      </ul>
      <p className="text-fg-muted">
        Reports you sent to BASSA stay, without your name. Votes already counted stay, and nobody can tell they were yours.
      </p>
      <label className="block">
        <span className="mb-1 block font-semibold text-fg">Your password</span>
        <input required type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className={field} />
      </label>
      <label className="flex min-h-11 items-center gap-3 font-semibold text-fg">
        <input type="checkbox" required checked={sure} onChange={(e) => setSure(e.target.checked)} className="h-5 w-5 shrink-0 accent-uat-red" />
        I understand my account cannot come back
      </label>
      {problem && (
        <p role="alert" className="font-semibold text-signal">
          {problem}
        </p>
      )}
      <button
        type="submit"
        disabled={!sure || !password || busy}
        className="inline-flex min-h-11 items-center justify-center rounded-full bg-[#b91c1c] px-6 font-semibold text-white transition-colors hover:bg-[#991b1b] disabled:opacity-40"
      >
        {busy ? 'Deleting…' : 'Delete my account'}
      </button>
    </form>
  )
}
