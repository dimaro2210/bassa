import { CircleUser, ExternalLink, LogOut, Moon, Sun } from 'lucide-react'
import { useEffect } from 'react'
import type { ReactNode } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { siteUrl } from '../lib/adminSite'
import { ICON } from '../lib/icons'
import { useTheme } from '../lib/storage'
import { firstName, useAuth } from '../lib/useAuth'
import type { Area, Section } from './areas'

function greeting(): string {
  const hour = new Date().getHours()
  return hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'
}

const railButton =
  'flex min-h-11 w-full flex-col items-center justify-center gap-1 rounded-2xl px-1 py-2 text-xs font-semibold transition-colors'
const active = 'bg-[var(--ink)] text-[var(--on-ink)]'
const idle = 'text-fg-muted hover:bg-canvas hover:text-fg'

/** The frame around every admin page: areas along the top, this area's pages down the side. */
export default function Shell({
  areas,
  area,
  section,
  children,
}: {
  areas: Area[]
  area: Area
  section: Section
  children: ReactNode
}) {
  const { me, logout } = useAuth()
  const navigate = useNavigate()
  const [theme, setTheme] = useTheme()
  const dark = theme === 'dark'
  const isOverview = section.id === 'overview'

  useEffect(() => {
    document.title = `${isOverview ? area.label : section.label} | BASSA Admin`
    window.scrollTo(0, 0)
  }, [area, section, isOverview])

  if (!me?.authenticated) return null

  const themeButton = (
    <button
      type="button"
      onClick={() => setTheme(dark ? 'light' : 'dark')}
      aria-label={dark ? 'Use light colours' : 'Use dark colours'}
      title={dark ? 'Light' : 'Dark'}
      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-fg-muted transition-colors hover:bg-canvas hover:text-fg"
    >
      {dark ? <Sun size={ICON.md} aria-hidden /> : <Moon size={ICON.md} aria-hidden />}
    </button>
  )

  return (
    <div className="min-h-dvh lg:p-5">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[3000] focus:rounded-full focus:bg-card focus:px-4 focus:py-2 focus:font-semibold"
      >
        Skip to content
      </a>
      <div className="mx-auto min-h-dvh max-w-[1500px] bg-canvas p-3 sm:p-5 lg:min-h-[calc(100dvh-2.5rem)] lg:rounded-[32px]">
        <header className="flex items-center justify-between gap-3">
          <a href={siteUrl('/')} className="flex min-h-12 shrink-0 items-center gap-2.5 rounded-full bg-card py-1 pl-1.5 pr-4" title="Open the main site">
            <img src="/images/bassa-logo.webp?v=xmas" alt="" width={36} height={36} className="h-9 w-9 rounded-full bg-white object-contain" />
            <span className="font-bold text-heading">BASSA</span>
          </a>

          {areas.length > 1 && (
            <nav aria-label="Admin areas" className="hidden rounded-full bg-card p-1 md:block">
              <ul className="flex">
                {areas.map((a) => (
                  <li key={a.path}>
                    <NavLink
                      to={`/${a.path}/overview`}
                      aria-current={a.path === area.path ? 'page' : undefined}
                      className={`flex min-h-10 items-center rounded-full px-4 font-semibold transition-colors lg:px-5 ${a.path === area.path ? active : idle}`}
                    >
                      {a.label}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </nav>
          )}

          <div className="flex min-w-0 items-center gap-2">
            <div className="flex rounded-full bg-card p-0.5 lg:hidden">
              {themeButton}
              <button
                type="button"
                onClick={() => void logout()}
                aria-label="Sign out"
                className="flex h-11 w-11 items-center justify-center rounded-full text-fg-muted hover:bg-canvas hover:text-fg"
              >
                <LogOut size={ICON.md} aria-hidden />
              </button>
            </div>
            <a
              href={siteUrl('/account')}
              title="Your account on the main site"
              className="flex min-h-12 min-w-0 items-center gap-2.5 rounded-full bg-card p-1.5 transition-colors hover:bg-line sm:pr-4"
            >
              {me.avatar_url ? (
                <img src={me.avatar_url} alt="" className="h-9 w-9 shrink-0 rounded-full object-cover" />
              ) : (
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-canvas text-fg-muted">
                  <CircleUser size={ICON.md} aria-hidden />
                </span>
              )}
              <span className="hidden min-w-0 leading-tight sm:block">
                <span className="block max-w-40 truncate text-sm font-bold text-fg">{me.name}</span>
                <span className="block max-w-40 truncate text-xs text-fg-muted">My account</span>
              </span>
              <span className="sr-only sm:hidden">My account</span>
            </a>
          </div>
        </header>

        {/* Phones: choose the area, then swipe along its pages. */}
        <div className="mt-3 space-y-3 lg:hidden">
          {areas.length > 1 && (
            <select
              aria-label="Admin area"
              value={area.path}
              onChange={(e) => navigate(`/${e.target.value}/overview`)}
              className="min-h-12 w-full rounded-full bg-card px-5 font-semibold text-fg md:hidden"
            >
              {areas.map((a) => (
                <option key={a.path} value={a.path}>
                  {a.label}
                </option>
              ))}
            </select>
          )}
          <nav aria-label={`${area.label} pages`} className="no-scrollbar -mx-3 overflow-x-auto px-3 sm:-mx-5 sm:px-5">
            <ul className="flex w-max gap-1 rounded-full bg-card p-1">
              {area.sections.map((s) => (
                <li key={s.id}>
                  <NavLink
                    to={`/${area.path}/${s.id}`}
                    className={`flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-semibold ${s.id === section.id ? active : idle}`}
                  >
                    <s.icon size={ICON.sm} aria-hidden />
                    {s.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        <div className="mt-5 flex gap-5">
          <aside className="sticky top-5 hidden w-[88px] shrink-0 flex-col justify-between gap-5 self-start lg:flex lg:h-[calc(100dvh-8.5rem)]">
            <nav
              aria-label={`${area.label} pages`}
              className="no-scrollbar min-h-0 overflow-y-auto rounded-[28px] bg-card p-1.5"
            >
              <ul className="space-y-1">
                {area.sections.map((s) => (
                  <li key={s.id}>
                    <NavLink to={`/${area.path}/${s.id}`} className={`${railButton} ${s.id === section.id ? active : idle}`}>
                      <s.icon size={ICON.md} aria-hidden />
                      {s.label}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </nav>
            <div className="flex shrink-0 flex-col items-center rounded-[28px] bg-card p-1.5">
              {themeButton}
              <a
                href={siteUrl('/')}
                aria-label="Open the main site"
                title="Open the main site"
                className="flex h-11 w-11 items-center justify-center rounded-full text-fg-muted hover:bg-canvas hover:text-fg"
              >
                <ExternalLink size={ICON.md} aria-hidden />
              </a>
              <button
                type="button"
                onClick={() => void logout()}
                aria-label="Sign out"
                title="Sign out"
                className="flex h-11 w-11 items-center justify-center rounded-full text-fg-muted hover:bg-canvas hover:text-fg"
              >
                <LogOut size={ICON.md} aria-hidden />
              </button>
            </div>
          </aside>

          <main id="main" className="min-w-0 flex-1 pb-6">
            <h1 className="text-3xl font-semibold tracking-tight text-heading sm:text-4xl">
              {isOverview ? `${greeting()}, ${firstName(me)}` : section.label}
            </h1>
            <p className="mb-5 mt-1 text-fg-muted">{isOverview ? area.about : section.about}</p>
            {children}
          </main>
        </div>
      </div>
    </div>
  )
}
