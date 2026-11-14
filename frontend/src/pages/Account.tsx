import { ExternalLink, LogOut } from 'lucide-react'
import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import PageHero from '../components/ui/PageHero'
import { SkeletonText } from '../components/ui/States'
import { useAuth } from '../lib/useAuth'
import { ICON } from '../lib/icons'

// The Django admin. Same origin in development (Vite proxy); set
// VITE_ADMIN_URL in production, for example https://api.bassa.uat.com/admin/
const ADMIN_URL = (import.meta.env.VITE_ADMIN_URL as string | undefined) ?? '/admin/'

/** Signed-in home: who you are, your roles, and the way into the admin. */
export default function Account() {
  const { me, logout } = useAuth()
  const navigate = useNavigate()
  const [error, setError] = useState<string | null>(null)

  if (me === null) {
    return (
      <div className="mx-auto max-w-md px-4 py-16">
        <SkeletonText lines={3} />
      </div>
    )
  }
  if (!me.authenticated) return <Navigate to="/login?next=/account" replace />

  async function signOut() {
    setError(null)
    try {
      await logout()
      navigate('/', { replace: true })
    } catch {
      setError("Couldn't log you out. Check your connection, then try again.")
    }
  }

  return (
    <>
      <PageHero title={`Hello, ${me.name.split(' ')[0]}`} subtitle="You are logged in to Bassa." crumbs={[{ label: 'Account' }]} />
      <section className="mx-auto max-w-md px-4 py-12 sm:py-16">
        <div className="card space-y-6 p-6 sm:p-8">
          <dl className="space-y-3">
            <div>
              <dt className="eyebrow">Name</dt>
              <dd className="text-lg font-semibold">{me.name}</dd>
            </div>
            <div>
              <dt className="eyebrow">Email</dt>
              <dd className="break-all">{me.email || 'Not set'}</dd>
            </div>
            <div>
              <dt className="eyebrow">Roles</dt>
              <dd>
                {me.roles.length > 0 ? (
                  <ul className="mt-1 flex flex-wrap gap-2">
                    {me.roles.map((role) => (
                      <li key={role} className="rounded-full bg-brand-strong px-3 py-1 text-sm font-semibold text-white">
                        {role}
                      </li>
                    ))}
                  </ul>
                ) : (
                  'No roles yet'
                )}
              </dd>
            </div>
          </dl>

          {error && (
            <p role="alert" className="font-semibold text-signal">
              {error}
            </p>
          )}

          <div className="flex flex-col gap-3">
            {me.can_open_admin && (
              <a href={ADMIN_URL} className="btn-maroon">
                Open Admin
                <ExternalLink size={ICON.sm} aria-hidden />
              </a>
            )}
            <button type="button" onClick={signOut} className="btn-outline">
              <LogOut size={ICON.md} aria-hidden />
              Log Out
            </button>
          </div>
        </div>
      </section>
    </>
  )
}
