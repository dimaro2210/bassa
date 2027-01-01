import { CircleAlert, CircleCheck, CircleDashed, RefreshCw } from 'lucide-react'
import { useApi } from '../../lib/api'
import { ICON } from '../../lib/icons'
import { ErrorState, SkeletonText } from '../ui/States'

interface Connection {
  name: string
  state: 'ok' | 'off' | 'broken'
  text: string
}

const LOOK = {
  ok: { icon: CircleCheck, tone: 'text-success', label: 'Working' },
  off: { icon: CircleDashed, tone: 'text-fg-muted', label: 'Not set up' },
  broken: { icon: CircleAlert, tone: 'text-signal', label: 'Not working' },
}

/** Photo storage, email and the cache, tried each time this page opens. */
export default function ConnectionsCard() {
  const { data, error, loading, retry, refreshSilent } = useApi<{ results: Connection[] }>('/control/connections/')
  return (
    <div className="space-y-4">
      <button type="button" onClick={refreshSilent} className="btn-outline !bg-card">
        <RefreshCw size={ICON.sm} aria-hidden /> Check again
      </button>
      {loading && (
        <div role="status">
          <p className="mb-3 text-fg-muted">Trying each one. This can take a few seconds.</p>
          <SkeletonText lines={5} />
        </div>
      )}
      {error && !data && <ErrorState onRetry={retry} />}
      <ul className="divide-y divide-line rounded-[24px] bg-card px-5">
        {data?.results.map((connection) => {
          const look = LOOK[connection.state]
          return (
            <li key={connection.name} className="flex gap-4 py-5">
              <look.icon size={ICON.lg} className={`shrink-0 ${look.tone}`} aria-hidden />
              <div>
                <p className="text-lg font-bold text-fg">
                  {connection.name} <span className={`text-base font-semibold ${look.tone}`}>{look.label}</span>
                </p>
                <p className="text-fg-muted">{connection.text}</p>
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
