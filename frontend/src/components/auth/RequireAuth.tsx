import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../../lib/useAuth'
import { SkeletonCards } from '../ui/States'

/**
 * Route guard keeping member tools & directories behind student login.
 */
export default function RequireAuth() {
  const { me } = useAuth()
  const location = useLocation()

  if (me === null) {
    return (
      <section className="mx-auto max-w-[1200px] px-4 py-14 sm:px-8">
        <SkeletonCards count={3} />
      </section>
    )
  }

  if (!me.authenticated) {
    const nextUrl = `${location.pathname}${location.search}`
    return <Navigate to={`/login?next=${encodeURIComponent(nextUrl)}`} replace />
  }

  return <Outlet />
}
