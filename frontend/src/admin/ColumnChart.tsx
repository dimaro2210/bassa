import { useState } from 'react'
import type { DashboardChart } from '../lib/types'

const COLORS = ['var(--series-1)', 'var(--series-2)']
const weekLabel = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })

/** A round top for the scale that splits into whole numbers. */
function scale(max: number): number[] {
  if (max <= 4) return [0, 1, 2, 3, 4]
  const rough = max / 4
  const unit = 10 ** Math.floor(Math.log10(rough))
  const step = [1, 2, 5, 10].map((m) => m * unit).find((s) => s >= rough) ?? 10 * unit
  return [0, 1, 2, 3, 4].map((n) => n * step)
}

/** Two counts side by side for each week. The same numbers are in a table for screen readers. */
export default function ColumnChart({ chart }: { chart: DashboardChart }) {
  const [hovered, setHovered] = useState<number | null>(null)
  const ticks = scale(Math.max(...chart.series.flatMap((s) => s.values)))
  const top = ticks[ticks.length - 1]
  const last = chart.weeks.length - 1

  return (
    <figure className="flex h-full flex-col">
      <figcaption className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <span>
          <span className="block text-lg font-semibold text-heading">{chart.title}</span>
          <span className="block text-sm text-fg-muted">{chart.subtitle}</span>
        </span>
        <span className="flex gap-4 pt-1 text-sm text-fg-muted" aria-hidden>
          {chart.series.map((s, i) => (
            <span key={s.name} className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: COLORS[i] }} />
              {s.name}
            </span>
          ))}
        </span>
      </figcaption>

      <div aria-hidden className="mt-5 flex min-h-48 flex-1 gap-2">
        <div className="relative mb-6 w-7 shrink-0 text-right text-xs tabular-nums text-fg-muted">
          {ticks.map((t) => (
            <span key={t} className="absolute right-0 translate-y-1/2" style={{ bottom: `${(t / top) * 100}%` }}>
              {t.toLocaleString('en-GB')}
            </span>
          ))}
        </div>
        <div className="relative flex min-w-0 flex-1">
          <div className="absolute inset-x-0 bottom-6 top-0">
            {ticks.map((t) => (
              <span key={t} className="absolute inset-x-0 border-t border-line" style={{ bottom: `${(t / top) * 100}%` }} />
            ))}
          </div>
          {chart.weeks.map((week, w) => (
            <div
              key={week}
              className="relative flex min-w-0 flex-1 flex-col"
              onPointerEnter={() => setHovered(w)}
              onPointerLeave={() => setHovered(null)}
            >
              <div className={`flex flex-1 items-end justify-center gap-0.5 rounded-lg px-0.5 transition-colors ${hovered === w ? 'bg-fg/5' : ''}`}>
                {chart.series.map((s, i) => (
                  <span
                    key={s.name}
                    className="w-full max-w-4 rounded-t-[4px]"
                    style={{ height: `${(s.values[w] / top) * 100}%`, background: COLORS[i] }}
                  />
                ))}
              </div>
              <span className={`flex h-6 justify-center whitespace-nowrap pt-1.5 text-xs text-fg-muted ${(last - w) % 2 ? 'invisible' : ''}`}>
                {weekLabel(week)}
              </span>
              {hovered === w && (
                <div
                  className={`pointer-events-none absolute top-0 z-10 w-max rounded-xl bg-[var(--ink)] px-3 py-2 text-xs text-[var(--on-ink)] ${
                    w > last / 2 ? 'right-1/2' : 'left-1/2'
                  }`}
                >
                  <p className="mb-1">Week of {weekLabel(week)}</p>
                  {chart.series.map((s, i) => (
                    <p key={s.name} className="flex items-center gap-2">
                      <span className="h-0.5 w-3 rounded" style={{ background: COLORS[i] }} />
                      <strong className="tabular-nums">{s.values[w].toLocaleString('en-GB')}</strong> {s.name}
                    </p>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      <table className="sr-only">
        <caption>{chart.title}</caption>
        <thead>
          <tr>
            <th scope="col">Week of</th>
            {chart.series.map((s) => (
              <th key={s.name} scope="col">
                {s.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {chart.weeks.map((week, w) => (
            <tr key={week}>
              <th scope="row">{weekLabel(week)}</th>
              {chart.series.map((s) => (
                <td key={s.name}>{s.values[w]}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  )
}
