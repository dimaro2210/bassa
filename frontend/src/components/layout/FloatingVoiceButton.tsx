import { Lock } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../lib/useAuth'

/**
 * Floating Student Voice shortcut across the hub.
 * Redirects unauthenticated users to /login?next=/voice first.
 */
export default function FloatingVoiceButton({ hidden = false }: { hidden?: boolean }) {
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
    // Signed-in phones already have Voice in the tab bar.
    <div
      inert={hidden}
      className={`fixed bottom-24 right-4 z-[850] md:bottom-6 md:right-6 transition-[opacity,transform,left] duration-300 ${hidden ? 'pointer-events-none translate-y-6 opacity-0' : ''} ${
        authenticated ? 'max-md:hidden' : ''
      }`}
    >
      <button
        type="button"
        onClick={handleClick}
        aria-label={authenticated ? 'Open Student Voice' : 'Log in to open Student Voice'}
        title={authenticated ? 'Student Voice' : 'Student Voice (Log in required)'}
        className="group relative flex items-center gap-2.5 glass rounded-full p-1 transition-transform duration-200 hover:-translate-y-0.5 active:scale-95 xl:p-1.5 xl:pr-4"
      >
        <span className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full md:h-12 md:w-12">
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
        <span className="hidden text-left xl:block">
          <span className="block text-xs font-extrabold tracking-tight text-heading">
            Student Voice
          </span>
          <span className="block text-xs font-medium text-fg-muted">
            {authenticated ? 'Share an idea' : 'Sign in to post'}
          </span>
        </span>
      </button>
    </div>
  )
}
