import { useState } from 'react'
import type { FormEvent } from 'react'
import { useApi } from '../../lib/api'
import type { DepartmentSummary } from '../../lib/types'
import { problemText } from '../control/CodeForm'
import { field } from '../control/styles'

export interface MembershipDetails {
  matric_number: string
  department: string
  level: string
}

const LEVELS = ['100L', '200L', '300L', '400L', '500L']

/** Department, level and matric number, for checking whether someone is a BASSA member. */
export default function MembershipForm({
  button,
  onSubmit,
}: {
  button: string
  onSubmit: (details: MembershipDetails) => Promise<void>
}) {
  const { data: departments } = useApi<DepartmentSummary[]>('/departments/')
  const [department, setDepartment] = useState('')
  const [level, setLevel] = useState('')
  const [matric, setMatric] = useState('')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const code = departments?.find((d) => d.slug === department)?.matric_code || '04'

  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setProblem(null)
    try {
      await onSubmit({ matric_number: matric, department, level })
    } catch (error) {
      setProblem(problemText(error))
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <label className="block">
        <span className="mb-1 block font-semibold text-fg">Department</span>
        <select required value={department} onChange={(e) => setDepartment(e.target.value)} className={field}>
          <option value="">Choose your department</option>
          {departments?.map((d) => (
            <option key={d.slug} value={d.slug}>
              {d.name}
            </option>
          ))}
          <option value="other">My department is not listed</option>
        </select>
      </label>
      <label className="block">
        <span className="mb-1 block font-semibold text-fg">Level</span>
        <select required value={level} onChange={(e) => setLevel(e.target.value)} className={field}>
          <option value="">Choose your level</option>
          {LEVELS.map((l) => (
            <option key={l} value={l}>
              {l}
            </option>
          ))}
        </select>
      </label>
      <label className="block">
        <span className="mb-1 block font-semibold text-fg">Matric number</span>
        <input
          required
          value={matric}
          onChange={(e) => setMatric(e.target.value.toUpperCase())}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          placeholder={`UAT26/03/${code}/0001`}
          className={field}
        />
        <span className="mt-1 block text-sm text-fg-muted">As on your school ID. Only BASSA admins can see it.</span>
      </label>
      {problem && (
        <p role="alert" className="font-semibold text-signal">
          {problem}
        </p>
      )}
      <button type="submit" disabled={busy} className="btn-maroon w-full">
        {busy ? 'Please wait…' : button}
      </button>
    </form>
  )
}
