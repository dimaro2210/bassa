import { ArrowUpRight, Search } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { describeAction } from '../components/control/activity'
import { ErrorState } from '../components/ui/States'
import { useApi } from '../lib/api'
import { timeAgo } from '../lib/format'
import { ICON } from '../lib/icons'
import { useRealtimeRefresh } from '../lib/realtime'
import type { DashboardResponse, DashboardStatus, DashboardTable } from '../lib/types'
import type { Area } from './areas'
import ColumnChart from './ColumnChart'

const panel = 'rounded-[24px] bg-card p-5'
const number = (n: number) => n.toLocaleString('en-GB')
const AREA_PATHS: Record<string, string> = { alert: 'alert', creative: 'creative', electoral: 'electoral' }

function Status({ status }: { status: DashboardStatus }) {
  const color = { good: 'var(--series-1)', bad: 'var(--signal)', wait: 'var(--tone-wait)', off: 'var(--fg-muted)' }[status.tone]
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-sm text-fg">
      <span aria-hidden className="h-2 w-2 rounded-full" style={{ background: color }} />
      {status.label}
    </span>
  )
}

/** One admin area's first screen. The server sends the same parts for all four. */
export default function Dashboard({ area }: { area: Area }) {
  const { data, error, loading, retry, refreshSilent } = useApi<DashboardResponse>(`/control/dashboard/${area.branch}/`)
  useRealtimeRefresh(['publication', 'blog', 'voice', 'safety', 'announcement', 'election', 'showcase'], refreshSilent)

  // Who is online changes without any other event, so ask again now and then.
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (!document.hidden) refreshSilent()
    }, 30_000)
    return () => window.clearInterval(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (error && !data) return <ErrorState onRetry={retry} />
  if (loading || !data)
    return (
      <div role="status" aria-label="Loading" className="grid animate-pulse gap-4 md:grid-cols-2 xl:grid-cols-3">
        {[0, 1, 2].map((n) => (
          <div key={n} className="h-72 rounded-[24px] bg-card" />
        ))}
      </div>
    )

  const to = (section: string, branch?: string, filter?: string) =>
    `/${branch ? AREA_PATHS[branch] : area.path}/${section}${filter ? `?show=${filter}` : ''}`
  const [first, second] = area.actions
  const { main, tiles, progress, side } = data
  const share = progress.total > 0 ? Math.min(100, (progress.value / progress.total) * 100) : 0

  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      <section aria-label={main.label} className={`${panel} flex flex-col`}>
        <p className="text-fg-muted">{main.label}</p>
        <p className="mt-1 text-4xl font-semibold tracking-tight text-heading sm:text-5xl">{number(main.value)}</p>
        <p className="mt-1 text-sm text-fg-muted">{main.note}</p>
        <div className="mt-5 grid grid-cols-2 gap-2">
          <Link to={to(first.section)} state={{ create: first.create }} className="btn-maroon !px-3 text-center">
            {first.label}
          </Link>
          <Link to={to(second.section)} state={{ create: second.create }} className="btn-outline !px-3 text-center">
            {second.label}
          </Link>
        </div>
        <ul className="mt-4 grid flex-1 grid-cols-3 gap-2 rounded-[20px] bg-canvas p-2">
          {main.parts.map((part) => (
            <li key={part.label}>
              <Link
                to={to(part.section, undefined, part.filter)}
                className="flex h-full flex-col justify-between gap-2 rounded-2xl bg-card p-3 transition-colors hover:bg-line"
              >
                <span className="text-sm leading-tight text-fg-muted">{part.label}</span>
                <span className="text-xl font-semibold text-heading">{number(part.value)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section aria-label="At a glance" className={`${panel} !p-3`}>
        <ul className="grid h-full grid-cols-2 gap-3">
          {tiles.map((tile, i) => (
            <li key={tile.label}>
              <Link
                to={to(tile.section, tile.area)}
                className={`flex h-full min-h-32 flex-col justify-between rounded-[20px] p-4 transition-[filter,background-color] ${
                  i === 0 ? 'bg-[#15803d] text-white hover:brightness-110' : 'bg-canvas text-fg hover:bg-line'
                }`}
              >
                <span className="flex items-start justify-between gap-2">
                  <span className={`leading-tight ${i === 0 ? 'text-white' : 'text-fg-muted'}`}>{tile.label}</span>
                  <ArrowUpRight size={ICON.md} className="shrink-0" aria-hidden />
                </span>
                <span>
                  <span className="block text-3xl font-semibold">{number(tile.value)}</span>
                  <span className={`mt-1 block text-sm leading-tight ${i === 0 ? 'text-white' : 'text-fg-muted'}`}>{tile.note}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className={`${panel} md:col-span-2 xl:col-span-1`}>
        <ColumnChart chart={data.chart} />
      </section>

      <div className="flex flex-col gap-4 md:col-span-2 md:grid md:grid-cols-2 xl:col-span-1 xl:flex">
        <section className={panel}>
          <h2 className="font-semibold text-heading">{progress.label}</h2>
          <div
            role="meter"
            aria-label={progress.label}
            aria-valuemin={0}
            aria-valuemax={progress.total}
            aria-valuenow={progress.value}
            className="mt-4 h-2.5 overflow-hidden rounded-full"
            style={{ background: 'color-mix(in srgb, var(--series-1) 18%, var(--card))' }}
          >
            <div className="h-full rounded-full" style={{ width: `${share}%`, background: 'var(--series-1)' }} />
          </div>
          <p className="mt-3 flex justify-between text-sm text-fg-muted">
            <span>
              <strong className="text-fg">{number(progress.value)}</strong> of {number(progress.total)}
            </span>
            <span>{Math.round(share)}%</span>
          </p>
        </section>

        <section className={`${panel} flex-1`}>
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="font-semibold text-heading">{side.title}</h2>
            <Link to={to(side.section)} className="inline-flex min-h-11 items-center rounded-full bg-canvas px-4 text-sm font-semibold text-fg hover:bg-line">
              Open
            </Link>
          </div>
          {side.items.length === 0 && <p className="text-fg-muted">{side.empty}</p>}
          <ul className="space-y-2">
            {side.items.map((item, i) => (
              <li key={i} className="flex items-center justify-between gap-3 rounded-2xl bg-canvas px-4 py-3">
                <span className="min-w-0">
                  <span className="block truncate font-semibold text-fg">{item.title}</span>
                  <span className="block truncate text-sm text-fg-muted">{item.note}</span>
                </span>
                <Status status={item.status} />
              </li>
            ))}
          </ul>
        </section>
      </div>

      <ActivityTable table={data.table} link={to} />
    </div>
  )
}

const SHOWN = 8

function ActivityTable({ table, link }: { table: DashboardTable; link: (section: string) => string }) {
  const [search, setSearch] = useState('')
  const [only, setOnly] = useState('')

  const rows = useMemo(
    () =>
      table.rows.map((row) => ({
        ...row,
        cells: row.action
          ? [...row.cells, describeAction({ action: row.action, object_type: row.object_type ?? '' })]
          : row.cells,
      })),
    [table],
  )
  const kinds = [...new Set(rows.flatMap((r) => (r.status ? [r.status.label] : [])))]
  const words = search.trim().toLowerCase()
  const found = rows.filter(
    (row) =>
      (!only || row.status?.label === only) &&
      (!words || [...row.cells, row.status?.label ?? ''].join(' ').toLowerCase().includes(words)),
  )

  return (
    <section aria-label={table.title} className={`${panel} md:col-span-2`}>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <h2 className="mr-auto text-lg font-semibold text-heading">{table.title}</h2>
        <div className="relative max-sm:w-full">
          <Search size={ICON.sm} className="absolute left-4 top-1/2 -translate-y-1/2 text-fg-muted" aria-hidden />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label={`Search ${table.title.toLowerCase()}`}
            placeholder="Search"
            className="min-h-11 w-full rounded-full bg-canvas pl-10 pr-4 text-fg outline-none placeholder:text-fg-muted focus:ring-2 focus:ring-link sm:w-52"
          />
        </div>
        {kinds.length > 1 && (
          <select
            aria-label="Filter by status"
            value={only}
            onChange={(e) => setOnly(e.target.value)}
            className="min-h-11 rounded-full bg-canvas px-4 font-semibold text-fg max-sm:flex-1"
          >
            <option value="">All statuses</option>
            {kinds.map((kind) => (
              <option key={kind}>{kind}</option>
            ))}
          </select>
        )}
        <Link to={link(table.section)} className="inline-flex min-h-11 items-center rounded-full bg-canvas px-4 font-semibold text-fg hover:bg-line">
          See all
        </Link>
      </div>

      {found.length === 0 ? (
        <p className="py-10 text-center text-fg-muted">{rows.length === 0 ? table.empty : 'Nothing matches.'}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-left">
            <thead>
              <tr>
                {table.columns.map((column) => (
                  <th key={column} scope="col" className="bg-canvas px-4 py-3 text-sm font-semibold text-fg-muted first:rounded-l-2xl last:rounded-r-2xl">
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {found.slice(0, SHOWN).map((row) => (
                <tr key={row.id}>
                  {row.cells.map((cell, i) => (
                    <td key={i} className={`max-w-64 truncate px-4 py-3 ${i === 0 ? 'font-semibold text-fg' : 'text-fg-muted'}`}>
                      {typeof cell === 'number' ? number(cell) : cell}
                    </td>
                  ))}
                  {row.status && (
                    <td className="px-4 py-3">
                      <Status status={row.status} />
                    </td>
                  )}
                  <td className="whitespace-nowrap px-4 py-3 text-fg-muted">
                    <time dateTime={row.date}>{timeAgo(row.date)}</time>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
