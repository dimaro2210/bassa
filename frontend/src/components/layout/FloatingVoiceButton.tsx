import { Lock } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../lib/useAuth'

/**
 * Floating Student Voice shortcut across the hub.
 * Redirects unauthenticated users to /login?next=/voice first.
 */
export default function FloatingVoiceButton() {
  const { me } = useAuth()
  const { pathname } = useLocation()
  const navigate = useNavigate()

  if (pathname.startsWith('/voice') || pathname === '/login') return null

  const authenticated = Boolean(me?.authenticated)

  function handleClick() {
    if (authenticated) {
      navigate('/voice')
    } else {
      navigate('/login?next=%2Fvoice')
    }
  }

  return (
    <div className="fixed bottom-20 right-4 z-[950] md:bottom-6 md:right-6">
      <button
        type="button"
        onClick={handleClick}
        aria-label={authenticated ? 'Open Student Voice' : 'Log in to open Student Voice'}
        title={authenticated ? 'Student Voice' : 'Student Voice (Log in required)'}
        className="group relative flex items-center gap-2.5 rounded-full bg-card/95 p-1.5 pr-4 shadow-float ring-1 ring-line backdrop-blur-md transition-all duration-200 hover:-translate-y-0.5 hover:ring-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
      >
        <span className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full shadow-sm sm:h-14 sm:w-14">
          <img
            src="/images/student-voice-icon.png"
            alt="Student Voice"
            className="h-full w-full rounded-full object-cover transition-transform duration-200 group-hover:scale-105"
          />
          {!authenticated && (
            <span
              aria-hidden
              className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-brand-strong text-white ring-2 ring-card"
            >
              <Lock size={10} />
            </span>
          )}
        </span>
        <span className="hidden text-left sm:block">
          <span className="block text-xs font-extrabold tracking-tight text-heading">
            Student Voice
          </span>
          <span className="block text-[11px] font-medium text-fg-muted">
            {authenticated ? 'Share an idea' : 'Sign in to post'}
          </span>
        </span>
      </button>
    </div>
  )
}
