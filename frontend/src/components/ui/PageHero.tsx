import { ChevronRight } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ICON } from '../../lib/icons'

interface Crumb {
  to?: string
  label: string
}

interface PageHeroProps {
  title: string
  subtitle?: string
  image?: string
  crumbs?: Crumb[]
  children?: ReactNode
  tone?: 'photo' | 'danger'
  className?: string
}

/**
 * Inner-page banner: a UAT campus photo under the same dark diagonal
 * overlay the portal slider uses. With data saver on, the photo is hidden
 * and the green brand colour shows instead.
 */
export default function PageHero({
  title,
  subtitle,
  image = '/images/uat_studt2.webp',
  crumbs = [],
  children,
  tone = 'photo',
  className = '',
}: PageHeroProps) {
  const danger = tone === 'danger'
  return (
    <section
      className={`relative flex min-h-56 items-end overflow-hidden sm:min-h-72 ${
        danger ? 'bg-uat-red' : 'bg-brand-strong'
      } ${className}`}
    >
      {!danger && (
        <>
          <img
            src={image}
            alt=""
            className="decorative-img absolute inset-0 h-full w-full object-cover"
            loading="eager"
          />
          <div className="hero-overlay decorative-img absolute inset-0" />
        </>
      )}
      <div className="relative z-[2] mx-auto w-full max-w-[1400px] animate-slide-up px-4 pb-8 pt-10 text-white sm:px-8 lg:px-12">
        {crumbs.length > 0 && (
          <nav aria-label="Breadcrumb" className="mb-3 text-sm text-white">
            <ol className="flex flex-wrap items-center gap-1">
              <li>
                <Link to="/" className="inline-flex min-h-11 min-w-11 items-center hover:underline">
                  Home
                </Link>
              </li>
              {crumbs.map((crumb) => (
                <li key={crumb.label} className="flex items-center gap-1">
                  <ChevronRight size={ICON.sm} aria-hidden />
                  {crumb.to ? (
                    <Link to={crumb.to} className="inline-flex min-h-11 min-w-11 items-center hover:underline">
                      {crumb.label}
                    </Link>
                  ) : (
                    <span aria-current="page">{crumb.label}</span>
                  )}
                </li>
              ))}
            </ol>
          </nav>
        )}
        <h1 className="text-[clamp(1.75rem,1.2rem+2.4vw,3rem)] font-bold leading-tight text-shadow-hero">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-3 max-w-2xl text-[clamp(1rem,0.9rem+0.45vw,1.25rem)] text-white text-shadow-hero-sm">
            {subtitle}
          </p>
        )}
        {children}
      </div>
    </section>
  )
}
