import { Link } from 'react-router-dom'

interface LogoProps {
  variant?: 'light' | 'dark'
  compact?: boolean
  /** Only the logo picture, for the signed-in phone header. */
  markOnly?: boolean
  /** The same, but only on phones. */
  markOnPhones?: boolean
}

/**
 * Bassa lockup in the style of the UAT portal logo: the university seal,
 * a bold green wordmark and a red subtitle line. On dark backgrounds
 * (footer) the text turns white.
 */
export default function Logo({ variant = 'light', compact = false, markOnly = false, markOnPhones = false }: LogoProps) {
  const dark = variant === 'dark'
  return (
    <Link to="/" className="flex min-h-11 min-w-0 items-center gap-2.5" aria-label="Bassa home">
      <img
        src="/images/bassa-logo.webp?v=xmas"
        alt=""
        width={48}
        height={48}
        className="h-11 w-11 shrink-0 object-contain sm:h-12 sm:w-12"
      />
      {!markOnly && (
        <span className={`flex flex-col leading-none ${markOnPhones ? 'max-md:hidden' : ''}`}>
          <span className={`text-2xl font-extrabold tracking-wide ${dark ? 'text-white' : 'text-wordmark'}`}>
            BASSA
          </span>
          {!compact && (
            <span
              className={`mt-1 whitespace-nowrap text-xs font-semibold uppercase max-[389px]:hidden sm:tracking-wide ${
                dark ? 'text-white' : 'text-signal'
              }`}
            >
              Basic &amp; Applied Sciences
            </span>
          )}
        </span>
      )}
    </Link>
  )
}
