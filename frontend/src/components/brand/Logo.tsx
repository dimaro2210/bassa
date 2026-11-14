import { Link } from 'react-router-dom'

interface LogoProps {
  variant?: 'light' | 'dark'
  compact?: boolean
}

/**
 * Bassa lockup in the style of the UAT portal logo: the university seal,
 * a bold green wordmark and a red subtitle line. On dark backgrounds
 * (footer) the text turns white.
 */
export default function Logo({ variant = 'light', compact = false }: LogoProps) {
  const dark = variant === 'dark'
  return (
    <Link to="/" className="flex min-h-11 items-center gap-2.5" aria-label="Bassa home">
      <img
        src="/images/uat.jpeg"
        alt=""
        width={48}
        height={48}
        className={`h-11 w-11 shrink-0 rounded-full sm:h-12 sm:w-12 ${dark ? 'bg-white p-0.5' : ''}`}
      />
      <span className="flex flex-col leading-none">
        <span
          className={`text-2xl font-extrabold tracking-wide ${dark ? 'text-white' : 'text-wordmark'}`}
        >
          BASSA
        </span>
        {!compact && (
          <span
            className={`mt-1 text-[0.6875rem] font-semibold uppercase tracking-wide sm:text-xs ${
              dark ? 'text-white' : 'text-signal'
            }`}
          >
            Basic &amp; Applied Sciences
          </span>
        )}
      </span>
    </Link>
  )
}
