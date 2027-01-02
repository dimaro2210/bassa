import { ChevronLeft, ChevronRight, Search } from 'lucide-react'
import { useDeferredValue, useState } from 'react'
import { siteUrl } from '../../lib/adminSite'
import { ApiError, apiDelete, apiPatch, useApi } from '../../lib/api'
import { formatDate, timeAgo } from '../../lib/format'
import { ICON } from '../../lib/icons'
import { useRealtimeRefresh } from '../../lib/realtime'
import type { StudentAccount, StudentAccountDetail, StudentListResponse } from '../../lib/types'
import Sheet from '../publications/Sheet'
import { EmptyState, ErrorState, SkeletonText } from '../ui/States'
import { field } from './styles'

export type StudentFilter = '' | 'bassa' | 'non_bassa' | 'online' | 'new' | 'unverified' | 'suspended'

const FILTERS: { value: StudentFilter; label: string }[] = [
  { value: '', label: 'Everyone' },
  { value: 'bassa', label: 'BASSA' },
  { value: 'non_bassa', label: 'Non-BASSA' },
  { value: 'online', label: 'Online now' },
  { value: 'new', label: 'New this week' },
  { value: 'unverified', label: 'Email not verified' },
  { value: 'suspended', label: 'Suspended' },
]

function seen(student: StudentAccount): string {
  if (!student.is_active) return 'Suspended'
  if (student.is_online) return 'Online now'
  return student.last_seen ? `Last seen ${timeAgo(student.last_seen)}` : 'Not seen yet'
}

/** Every account: search, open one, and suspend or delete it if needed. */
export default function StudentsCard({ initialFilter = '' }: { initialFilter?: StudentFilter }) {
  const [search, setSearch] = useState('')
  const query = useDeferredValue(search.trim())
  const [show, setShow] = useState<StudentFilter>(initialFilter)
  const [department, setDepartment] = useState('')
  const [page, setPage] = useState(1)
  const [openId, setOpenId] = useState<number | null>(null)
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
                <button
                  type="button"
                  onClick={() => setOpenId(student.id)}
                  className="grid w-full gap-x-4 gap-y-0.5 px-4 py-3 text-left transition-colors hover:bg-canvas sm:px-5 md:grid-cols-[1.4fr_1.4fr_auto] md:items-center"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-bold text-fg">{student.name}</span>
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
                </button>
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

      {openId !== null && <StudentSheet id={openId} onClose={() => setOpenId(null)} onChanged={refreshSilent} />}
    </div>
  )
}

function StudentSheet({ id, onClose, onChanged }: { id: number; onClose: () => void; onChanged: () => void }) {
  const { data: student, error, retry } = useApi<StudentAccountDetail>(`/control/students/${id}/`)
  const [problem, setProblem] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)

  async function setActive(next: boolean) {
    if (!next && !window.confirm('Suspend this account? They are signed out now and cannot sign in until you let them back in.')) return
    setProblem(null)
    try {
      await apiPatch(`/control/students/${id}/`, { is_active: next })
      retry()
      onChanged()
    } catch {
      setProblem('That did not work. Try again.')
    }
  }

  async function remove() {
    if (!student) return
    const typed = window.prompt(
      `Delete ${student.name} (${student.email}) for good? Their posts, comments and photos go too, and it cannot be undone.\n\nType DELETE to go on.`,
    )
    if (typed?.trim().toUpperCase() !== 'DELETE') return
    setProblem(null)
    setDeleting(true)
    try {
      await apiDelete(`/control/students/${id}/`)
      onChanged()
      onClose()
    } catch (error) {
      setProblem(error instanceof ApiError && error.status === 400 ? error.message : 'That did not work. Try again.')
      setDeleting(false)
    }
  }

  const facts: [string, string][] = student
    ? [
        ['Account', student.kind],
        ...(student.matric_number ? [['Matric number', student.matric_number] as [string, string]] : []),
        ['Email', `${student.email}${student.email_verified ? '' : ' (not verified)'}`],
        ...(student.matric_number
          ? ([
              ['Department', student.department || 'Not set'],
              ['Level', student.level],
            ] as [string, string][])
          : []),
        ['Joined', formatDate(student.date_joined)],
        ['Activity', seen(student)],
      ]
    : []

  return (
    <Sheet title={student?.name ?? 'Account'} onClose={onClose}>
      <div className="min-h-0 flex-1 space-y-6 overflow-y-auto p-4">
        {!student && !error && <SkeletonText lines={6} />}
        {error && !student && <ErrorState onRetry={retry} />}
        {student && (
          <>
            <dl className="grid grid-cols-[auto_1fr] gap-x-5 gap-y-2">
              {facts.map(([label, value]) => (
                <div key={label} className="contents">
                  <dt className="text-fg-muted">{label}</dt>
                  <dd className="font-semibold text-fg [overflow-wrap:anywhere]">{value}</dd>
                </div>
              ))}
            </dl>
            <section>
              <h3 className="font-bold text-heading">Posts ({student.post_count})</h3>
              {student.posts.length === 0 && <p className="mt-1 text-fg-muted">None yet.</p>}
              <ul>
                {student.posts.map((post) => (
                  <li key={post.slug} className="flex min-h-11 items-center gap-2">
                    {post.is_published ? (
                      <a href={siteUrl(`/publications/${post.slug}`)} target="_blank" rel="noreferrer" className="min-w-0 truncate font-semibold text-link hover:underline">
                        {post.title}
                      </a>
                    ) : (
                      <span className="min-w-0 truncate text-fg-muted">{post.title} (hidden)</span>
                    )}
                  </li>
                ))}
              </ul>
            </section>
            <section>
              <h3 className="font-bold text-heading">Comments ({student.comment_count})</h3>
              {student.comments.length === 0 && <p className="mt-1 text-fg-muted">None yet.</p>}
              <ul className="space-y-3 pt-2">
                {student.comments.map((comment, i) => (
                  <li key={i}>
                    <p className="text-fg [overflow-wrap:anywhere]">{comment.body}</p>
                    <a href={siteUrl(`/publications/${comment.post_slug}`)} target="_blank" rel="noreferrer" className="text-sm text-link hover:underline">
                      On {comment.post_title}
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          </>
        )}
      </div>
      {student && (
        <div className="border-t border-line px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
          {problem && (
            <p role="alert" className="mb-2 text-sm font-semibold text-signal">
              {problem}
            </p>
          )}
          <button
            type="button"
            onClick={() => void setActive(!student.is_active)}
            className={
              student.is_active
                ? 'min-h-11 w-full rounded-full font-semibold text-signal ring-1 ring-signal hover:bg-signal/10'
                : 'btn-maroon w-full'
            }
          >
            {student.is_active ? 'Suspend account' : 'Let back in'}
          </button>
          <button
            type="button"
            disabled={deleting}
            onClick={() => void remove()}
            className="mt-1 min-h-11 w-full rounded-full font-semibold text-fg-muted hover:bg-fg/5 hover:text-signal"
          >
            {deleting ? 'Deleting…' : 'Delete account'}
          </button>
        </div>
      )}
    </Sheet>
  )
}
