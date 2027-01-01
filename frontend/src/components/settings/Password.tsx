import { useState } from 'react'
import type { FormEvent } from 'react'
import { apiPost } from '../../lib/api'
import { problemText } from '../control/CodeForm'
import { field } from '../control/styles'
import SaveBar from './SaveBar'
import type { Note } from './SaveBar'

export default function Password() {
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [again, setAgain] = useState('')
  const [saving, setSaving] = useState(false)
  const [note, setNote] = useState<Note>(null)

  async function save(event: FormEvent) {
    event.preventDefault()
    if (next !== again) {
      setNote({ bad: true, text: 'The two new passwords are different.' })
      return
    }
    setSaving(true)
    setNote(null)
    try {
      await apiPost('/auth/change-password/', { current_password: current, new_password: next })
      setCurrent('')
      setNext('')
      setAgain('')
      setNote({ text: 'Password changed' })
    } catch (error) {
      setNote({ bad: true, text: problemText(error) })
    }
    setSaving(false)
  }

  const boxes = [
    { label: 'Current password', value: current, set: setCurrent, auto: 'current-password' },
    { label: 'New password', value: next, set: setNext, auto: 'new-password' },
    { label: 'New password again', value: again, set: setAgain, auto: 'new-password' },
  ]
  return (
    <form onSubmit={save} className="max-w-md space-y-6">
      {boxes.map((box, index) => (
        <label key={box.label} className="block">
          <span className="mb-1 block font-semibold text-fg">{box.label}</span>
          <input
            type="password"
            required
            minLength={index === 0 ? undefined : 8}
            autoComplete={box.auto}
            value={box.value}
            onChange={(e) => box.set(e.target.value)}
            className={field}
          />
        </label>
      ))}
      <SaveBar saving={saving} note={note} label="Change password" />
    </form>
  )
}
