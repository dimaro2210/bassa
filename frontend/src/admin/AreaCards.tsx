import { Link } from 'react-router-dom'
import { useApi } from '../lib/api'
import { useRealtimeRefresh } from '../lib/realtime'
import type { DashboardResponse } from '../lib/types'
import type { Area } from './areas'

/** The work of the other three admins, at the top of the Super admin's overview. */
export default function AreaCards({ areas }: { areas: Area[] }) {
  return (
    <ul className="grid gap-4 md:grid-cols-3">
      {areas.map((area) => (
        <li key={area.path}>
          <AreaCard area={area} />
        </li>
      ))}
    </ul>
  )
}

function AreaCard({ area }: { area: Area }) {
  const { data, refreshSilent } = useApi<DashboardResponse>(`/control/dashboard/${area.branch}/`)
  useRealtimeRefresh(['publication', 'blog', 'voice', 'safety', 'announcement', 'election', 'showcase'], refreshSilent)
  return (
    <section aria-label={area.label} className="flex h-full flex-col rounded-[24px] bg-card p-5">
      <h2 className="text-lg font-semibold text-heading">{area.label}</h2>
      <p className="mb-4 mt-1 min-h-6 text-fg-muted">
        {data && `${data.main.label}: ${data.main.value.toLocaleString('en-GB')}`}
      </p>
      <div className="mt-auto grid grid-cols-2 gap-2">
        {area.actions.map((action, i) => (
          <Link
            key={action.label}
            to={`/${area.path}/${action.section}`}
            state={{ create: action.create }}
            className={`${i === 0 ? 'btn-maroon' : 'btn-outline'} !px-3 text-center text-sm`}
          >
            {action.label}
          </Link>
        ))}
      </div>
    </section>
  )
}
