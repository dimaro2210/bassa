import { FileUp, UsersRound } from 'lucide-react'
import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { ApiError, apiPostForm, useApi } from '../../lib/api'
import { ICON } from '../../lib/icons'
import { ErrorState } from '../ui/States'

interface StudentListStatus {
  total: number
  without_email: number
  updated_at: string | null
}

/** Upload the official student list. Only students on it can register and vote. */
export default function StudentListCard() {
  const list = useApi<StudentListStatus>('/control/electoral/student-list/')
  const fileRef = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [mode, setMode] = useState<'add' | 'replace'>('add')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [rowErrors, setRowErrors] = useState<string[]>([])

  async function upload(e: FormEvent) {
    e.preventDefault()
    if (!file) return
    if (
      mode === 'replace' &&
      list.data?.total &&
      !window.confirm(`Replace all ${list.data.total} students? Anyone missing from the new file will not be able to vote.`)
    ) {
      return
    }
    setSaving(true)
    setSaved(null)
    setError(null)
    setRowErrors([])
    const body = new FormData()
    body.append('file', file)
    body.append('mode', mode)
    try {
      const result = await apiPostForm<StudentListStatus>('/control/electoral/student-list/', body)
      setSaved(`Saved. The list now has ${result.total} students.`)
      setFile(null)
      if (fileRef.current) fileRef.current.value = ''
      list.refreshSilent()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'The file could not be uploaded. Try again.')
      if (err instanceof ApiError) setRowErrors(err.fields.errors ?? [])
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="space-y-4">
      <h3 className="flex items-center gap-2 text-lg font-bold text-heading">
        <UsersRound size={ICON.md} aria-hidden /> Official Student List
      </h3>
      <form onSubmit={upload} className="card space-y-4 p-5">
        {list.error && <ErrorState onRetry={list.retry} />}
        {list.data && (
          <div className="space-y-1 text-sm">
            <p className="font-bold text-fg">
              {list.data.total === 0
                ? 'No students listed yet. Nobody can vote until you upload the list.'
                : `${list.data.total} students listed`}
              {list.data.updated_at && (
                <span className="font-normal text-fg-muted">
                  {' '}· updated {new Date(list.data.updated_at).toLocaleDateString('en-GB')}
                </span>
              )}
            </p>
            {list.data.without_email > 0 && (
              <p className="text-signal">
                Students with no email: {list.data.without_email}. They are matched by name only. Add emails to stop
                someone registering as another student.
              </p>
            )}
          </div>
        )}

        <p className="text-sm text-fg-muted">
          Upload a CSV file. The first row needs the headings <strong>matric_number</strong> and{' '}
          <strong>full_name</strong>. You can also add <strong>email</strong> (recommended) and{' '}
          <strong>department</strong>.
        </p>

        <div>
          <label htmlFor="student-list-file" className="mb-1.5 block text-sm font-semibold">
            CSV file
          </label>
          <input
            ref={fileRef}
            id="student-list-file"
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="min-h-11 w-full text-sm text-fg-muted"
          />
        </div>

        <fieldset>
          <legend className="mb-1 text-sm font-semibold">What should this file do?</legend>
          {(
            [
              ['add', 'Add new students and update existing ones'],
              ['replace', 'Replace the whole list'],
            ] as const
          ).map(([value, label]) => (
            <label key={value} className="flex min-h-11 items-center gap-2 text-sm">
              <input
                type="radio"
                name="student-list-mode"
                value={value}
                checked={mode === value}
                onChange={() => setMode(value)}
              />
              {label}
            </label>
          ))}
        </fieldset>

        {error && (
          <div role="alert" className="rounded-xl border-2 border-signal p-3 text-sm text-signal">
            <p className="font-bold">{error}</p>
            {rowErrors.length > 0 && (
              <ul className="mt-2 list-disc space-y-1 pl-5">
                {rowErrors.map((row) => (
                  <li key={row}>{row}</li>
                ))}
              </ul>
            )}
          </div>
        )}
        {saved && (
          <p role="status" className="text-sm font-semibold text-success">
            {saved}
          </p>
        )}

        <button type="submit" disabled={!file || saving} className="btn-maroon text-sm disabled:opacity-60">
          <FileUp size={ICON.sm} aria-hidden /> {saving ? 'Uploading…' : 'Upload student list'}
        </button>
      </form>
    </section>
  )
}
