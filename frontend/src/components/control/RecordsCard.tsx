import { ChevronRight, Plus, Search } from 'lucide-react'
import { useDeferredValue, useState } from 'react'
import type { FormEvent } from 'react'
import { ApiError, apiDelete, apiPatchForm, apiPostForm, useApi } from '../../lib/api'
import { ICON } from '../../lib/icons'
import type { RecordField, RecordListResponse, RecordRow, RecordTypesResponse } from '../../lib/types'
import Sheet from '../publications/Sheet'
import { EmptyState, ErrorState, SkeletonText } from '../ui/States'
import { field } from './styles'

/** Lists and simple forms for the site's records. The server describes each form. */
export default function RecordsCard() {
  const types = useApi<RecordTypesResponse>('/control/records/')
  const [key, setKey] = useState('departments')

  return (
    <div className="space-y-5">
      <div>
        <select
          aria-label="Which records"
          value={key}
          onChange={(e) => setKey(e.target.value)}
          className={`${field} sm:!w-auto`}
        >
          {(types.data?.results ?? [{ key: 'departments', label: 'Departments', count: 0 }]).map((t) => (
            <option key={t.key} value={t.key}>
              {t.label} ({t.count})
            </option>
          ))}
        </select>
      </div>
      <RecordTable key={key} type={key} onChanged={types.refreshSilent} />
    </div>
  )
}

function RecordTable({ type, onChanged }: { type: string; onChanged: () => void }) {
  const [search, setSearch] = useState('')
  const query = useDeferredValue(search.trim())
  const { data, error, retry, refreshSilent } = useApi<RecordListResponse>(
    `/control/records/${type}/?q=${encodeURIComponent(query)}`,
  )
  const [last, setLast] = useState<RecordListResponse | null>(null)
  if (data && data !== last) setLast(data)
  const list = data ?? last
  const [editing, setEditing] = useState<RecordRow | 'new' | null>(null)

  if (!list) return error ? <ErrorState onRetry={retry} /> : <SkeletonText lines={6} />

  return (
    <>
      <div className="flex flex-wrap gap-3">
        {list.can_add && (
          <>
            <div className="relative min-w-0 flex-1 basis-56">
              <Search size={ICON.md} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-fg-muted" aria-hidden />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label={`Search ${list.label}`}
                placeholder={`Search ${list.label.toLowerCase()}`}
                className={`${field} !pl-11`}
              />
            </div>
            <button type="button" onClick={() => setEditing('new')} className="btn-maroon max-sm:w-full">
              <Plus size={ICON.md} aria-hidden />
              Add {list.singular.toLowerCase()}
            </button>
          </>
        )}
      </div>

      {list.results.length === 0 ? (
        <EmptyState title={query ? 'Nothing matches.' : 'Nothing here yet.'} />
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-card bg-card shadow-card">
          {list.results.map((row) => (
            <li key={row.id}>
              <button
                type="button"
                onClick={() => setEditing(row)}
                className="flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-canvas sm:px-5"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold text-fg">{row.title}</span>
                  {row.subtitle && <span className="block truncate text-sm text-fg-muted">{row.subtitle}</span>}
                </span>
                <ChevronRight size={ICON.md} className="shrink-0 text-fg-muted" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
      {list.total > list.results.length && (
        <p className="text-fg-muted">
          Showing the first {list.results.length} of {list.total}. Search to find the rest.
        </p>
      )}

      {editing && (
        <RecordForm
          type={type}
          list={list}
          row={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null)
            refreshSilent()
            onChanged()
          }}
        />
      )}
    </>
  )
}

function RecordForm({
  type,
  list,
  row,
  onClose,
  onSaved,
}: {
  type: string
  list: RecordListResponse
  row: RecordRow | null
  onClose: () => void
  onSaved: () => void
}) {
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const [fieldProblems, setFieldProblems] = useState<Record<string, string[]>>({})
  const path = `/control/records/${type}/`

  async function run(action: () => Promise<unknown>) {
    setBusy(true)
    setProblem(null)
    setFieldProblems({})
    try {
      await action()
      onSaved()
    } catch (err) {
      setProblem(err instanceof ApiError ? err.message : 'That did not work. Check your connection and try again.')
      if (err instanceof ApiError) setFieldProblems(err.fields)
      setBusy(false)
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const body = new FormData(event.currentTarget)
    // An empty file box means "leave it as it is".
    for (const f of list.fields) {
      const value = body.get(f.name)
      if (value instanceof File && value.size === 0) body.delete(f.name)
    }
    void run(() => (row ? apiPatchForm(`${path}${row.id}/`, body) : apiPostForm(path, body)))
  }

  return (
    <Sheet cancel title={row ? row.title : `Add ${list.singular.toLowerCase()}`} onClose={onClose}>
      <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col">
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
          {list.fields.map((f) => (
            <FieldInput key={f.name} f={f} value={row ? row.values[f.name] : f.default} problems={fieldProblems[f.name]} />
          ))}
        </div>
        <div className="border-t border-line px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
          {problem && (
            <p role="alert" className="mb-2 text-sm font-semibold text-signal">
              {problem}
            </p>
          )}
          <div className="flex gap-3">
            {row && list.can_add && (
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  if (window.confirm(`Delete ${row.title}? This cannot be undone.`))
                    void run(() => apiDelete(`${path}${row.id}/`))
                }}
                className="min-h-11 rounded-full px-5 font-semibold text-signal hover:bg-signal/10"
              >
                Delete
              </button>
            )}
            <button type="submit" disabled={busy} className="btn-maroon flex-1">
              {busy ? 'Saving…' : 'Save'}
            </button>
          </div>
        </div>
      </form>
    </Sheet>
  )
}

const INPUT_TYPES: Partial<Record<RecordField['kind'], string>> = {
  email: 'email',
  url: 'url',
  number: 'number',
  date: 'date',
}

function FieldInput({ f, value, problems }: { f: RecordField; value: unknown; problems?: string[] }) {
  const id = `record-${f.name}`
  const hint = problems?.join(' ') || f.help
  const shared = {
    id,
    name: f.name,
    'aria-invalid': problems ? true : undefined,
    'aria-describedby': hint ? `${id}-hint` : undefined,
  }
  const note = hint && (
    <p id={`${id}-hint`} className={`mt-1 text-sm ${problems ? 'font-semibold text-signal' : 'text-fg-muted'}`}>
      {hint}
    </p>
  )

  if (f.kind === 'yesno') {
    return (
      <div>
        <label className="flex min-h-11 items-center gap-3 font-semibold text-fg">
          <input {...shared} type="checkbox" defaultChecked={value === true} value="true" className="h-5 w-5 accent-brand-strong" />
          {f.label}
        </label>
        {note}
      </div>
    )
  }

  const text = value === null || value === undefined ? '' : String(value)
  return (
    <div>
      <label htmlFor={id} className="mb-1 block font-semibold text-fg">
        {f.label}
        {!f.required && <span className="font-normal text-fg-muted"> (optional)</span>}
      </label>
      {f.kind === 'longtext' ? (
        <textarea {...shared} rows={4} defaultValue={text} maxLength={f.max_length ?? undefined} className={`${field} py-3`} />
      ) : f.kind === 'choice' ? (
        <select {...shared} defaultValue={text} className={field}>
          <option value="">{f.required ? 'Choose one' : 'None'}</option>
          {f.choices?.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
      ) : f.kind === 'image' || f.kind === 'file' ? (
        <div className="space-y-2">
          {text && f.kind === 'image' && <img src={text} alt="Current" className="max-h-40 rounded-xl" />}
          {text && f.kind === 'file' && (
            <a href={text} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center font-semibold text-link underline">
              Open the current file
            </a>
          )}
          <input
            {...shared}
            type="file"
            accept={f.kind === 'image' ? 'image/jpeg,image/png,image/webp,image/gif' : 'application/pdf'}
            className={`${field} file:mr-3 file:rounded-lg file:border-0 file:bg-link/15 file:px-3 file:py-1.5 file:font-semibold file:text-link`}
          />
          {text && (
            <label className="flex min-h-11 items-center gap-3 text-fg">
              <input type="checkbox" name={`${f.name}-clear`} className="h-5 w-5 accent-brand-strong" />
              Remove the current {f.kind === 'image' ? 'photo' : 'file'}
            </label>
          )}
        </div>
      ) : (
        <input {...shared} type={INPUT_TYPES[f.kind] ?? 'text'} defaultValue={text} maxLength={f.max_length ?? undefined} className={field} />
      )}
      {note}
    </div>
  )
}
