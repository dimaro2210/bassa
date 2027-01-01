import { useDeferredValue } from 'react'
import { useApi } from '../../lib/api'
import { field } from '../control/styles'

/** Only what a username may hold: small letters, numbers and underscores. */
export function tidyUsername(text: string): string {
  return text.toLowerCase().replace(/^@/, '').replace(/[\s.-]+/g, '_').replace(/[^a-z0-9_]/g, '').slice(0, 30)
}

/** A first idea from someone's name: "Ada Obi" becomes ada_obi. */
export function usernameFrom(name: string): string {
  return tidyUsername(name.trim().normalize('NFKD').replace(/[\u0300-\u036f]/g, ''))
}

/** Choose a username, and hear at once whether it is free. */
export default function UsernameField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const asked = useDeferredValue(value)
  const { data } = useApi<{ username: string; problem: string | null }>(
    asked.length >= 3 ? `/auth/username/?u=${encodeURIComponent(asked)}` : null,
  )
  const answer = data?.username === value ? data : null
  return (
    <label className="block">
      <span className="mb-1 block font-semibold text-fg">Username</span>
      <span className="relative block">
        <span aria-hidden className="absolute left-4 top-1/2 -translate-y-1/2 text-fg-muted">
          @
        </span>
        <input
          required
          minLength={3}
          maxLength={30}
          autoCapitalize="none"
          autoComplete="off"
          spellCheck={false}
          value={value}
          onChange={(e) => onChange(tidyUsername(e.target.value))}
          aria-describedby="username-hint"
          className={`${field} !pl-9`}
        />
      </span>
      <span
        id="username-hint"
        role="status"
        className={`mt-1 block text-sm ${answer ? (answer.problem ? 'font-semibold text-signal' : 'font-semibold text-success') : 'text-fg-muted'}`}
      >
        {answer ? (answer.problem ?? `@${value} is yours to use`) : 'Everyone sees this. People use it to find and mention you.'}
      </span>
    </label>
  )
}
