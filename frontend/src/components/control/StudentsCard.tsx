import { ChevronLeft, ChevronRight, Flag, Search } from 'lucide-react'
import { useDeferredValue, useState } from 'react'
import { Link } from 'react-router-dom'
import { useApi } from '../../lib/api'
import { timeAgo } from '../../lib/format'
import { ICON } from '../../lib/icons'
import { useRealtimeRefresh } from '../../lib/realtime'
import type { StudentAccount, StudentListResponse } from '../../lib/types'
import { EmptyState, ErrorState, SkeletonText } from '../ui/States'
import { field } from './styles'

export type StudentFilter = '' | 'bassa' | 'non_bassa' | 'online' | 'new' | 'unverified' | 'suspended' | 'flagged'

const FILTERS: { value: StudentFilter; label: string }[] = [
  { value: '', label: 'Everyone' },
  { value: 'bassa', label: 'BASSA' },
  { value: 'non_bassa', label: 'Non-BASSA' },
  { value: 'online', label: 'Online now' },
  { value: 'new', label: 'New this week' },
  { value: 'unverified', label: 'Email not verified' },
  { value: 'flagged', label: 'Flagged' },
  { value: 'suspended', label: 'Suspended' },
]

export function seen(student: StudentAccount): string {
  if (!student.is_active) return 'Suspended'
  if (student.is_online) return 'Online now'
  return student.last_seen ? `Last seen ${timeAgo(student.last_seen)}` : 'Not seen yet'
}

/** Every account: search, and open one. */
export default function StudentsCard({ initialFilter = '' }: { initialFilter?: StudentFilter }) {
  const [search, setSearch] = useState('')
  const query = useDeferredValue(search.trim())
  const [show, setShow] = useState<StudentFilter>(initialFilter)
  const [department, setDepartment] = useState('')
  const [page, setPage] = useState(1)
  const { data, error, retry, refreshSilent } = useApi<StudentListResponse>(
    `/control/students/?q=${encodeURIComponent(query)}&show=${show}&department=${department}&page=${page}`,
  )
  // Keep the last list on screen while the next one loads.
  const [last, setLast] = useState<StudentListResponse | null>(null)
  if (data && data !== last) setLast(data)
  const list = data ?? last
  // A new account sends the Super admin a notice, which arrives here at once.
  useRealtimeRefresh('mention', refreshSilent)

  return (
    <div className="space-y-5">
      <div className="grid gap-3 md:grid-cols-[2fr_1fr_1fr]">
        <div className="relative">
          <Search size={ICON.md} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-fg-muted" aria-hidden />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(1)
            }}
            aria-label="Search accounts"
            placeholder="Name, email or matric number"
            className={`${field} !pl-11`}
          />
        </div>
        <select
          aria-label="Show"
          value={show}
          onChange={(e) => {
            setShow(e.target.value as StudentFilter)
            setPage(1)
          }}
          className={field}
        >
          {FILTERS.map((f) => (
            <option key={f.value} value={f.value}>
              {f.label}
            </option>
          ))}
        </select>
        <select
          aria-label="Department"
          value={department}
          onChange={(e) => {
            setDepartment(e.target.value)
            setPage(1)
          }}
          className={field}
        >
          <option value="">All departments</option>
          {list?.departments.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>
      </div>

      {!list && !error && <SkeletonText lines={6} />}
      {error && !list && <ErrorState onRetry={retry} />}
      {list && list.results.length === 0 && (
        <EmptyState title={query || show || department ? 'Nobody matches.' : 'Nobody has signed up yet.'} />
      )}

      {list && list.results.length > 0 && (
        <>
          <p className="text-fg-muted" role="status">
            {list.total === 1 ? '1 account' : `${list.total.toLocaleString('en-GB')} accounts`}
          </p>
          <ul className="divide-y divide-line overflow-hidden rounded-card bg-card shadow-card">
            {list.results.map((student) => (
              <li key={student.id}>
                <Link
                  to={`/super/students/${student.id}`}
                  className="grid w-full gap-x-4 gap-y-0.5 px-4 py-3 text-left transition-colors hover:bg-canvas sm:px-5 md:grid-cols-[1.4fr_1.4fr_auto] md:items-center"
                >
                  <span className="min-w-0">
                    <span className="flex items-center gap-1.5 font-bold text-fg">
                      <span className="truncate">{student.name}</span>
                      {student.is_flagged && <Flag size={14} aria-label="Flagged" className="shrink-0 fill-current text-signal" />}
                    </span>
                    <span className="block truncate text-sm text-fg-muted">{student.matric_number || student.email}</span>
                  </span>
                  <span className="min-w-0 truncate text-sm text-fg-muted">
                    {[student.kind, student.department, student.level].filter(Boolean).join(', ')}
                  </span>
                  <span
                    className={`text-sm font-semibold ${
                      !student.is_active ? 'text-signal' : student.is_online ? 'text-success' : 'text-fg-muted'
                    }`}
                  >
                    {seen(student)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          {list.pages > 1 && (
            <nav aria-label="Pages" className="flex items-center justify-center gap-4">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
                aria-label="Previous page"
                className="flex h-11 w-11 items-center justify-center rounded-full bg-card shadow-card disabled:opacity-40"
              >
                <ChevronLeft size={ICON.md} aria-hidden />
              </button>
              <span className="tabular-nums text-fg-muted">
                {page} of {list.pages}
              </span>
              <button
                type="button"
                disabled={page >= list.pages}
                onClick={() => setPage(page + 1)}
                aria-label="Next page"
                className="flex h-11 w-11 items-center justify-center rounded-full bg-card shadow-card disabled:opacity-40"
              >
                <ChevronRight size={ICON.md} aria-hidden />
              </button>
            </nav>
          )}
        </>
      )}

    </div>
  )
}
