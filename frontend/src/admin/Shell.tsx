import { CircleUser, ExternalLink, LogOut, Moon, Sun } from 'lucide-react'
import { useEffect } from 'react'
import type { ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { siteUrl } from '../lib/adminSite'
import GlassPill from '../components/ui/GlassPill'
import { ICON } from '../lib/icons'
import { useTheme } from '../lib/storage'
import { firstName, useAuth } from '../lib/useAuth'
import type { Area, MenuGroup, Section } from './areas'

function greeting(): string {
  const hour = new Date().getHours()
  return hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'
}

const railButton =
  'flex min-h-11 w-full flex-col items-center justify-center gap-1 rounded-2xl px-1 py-2 text-xs font-semibold transition-colors'
const rowButton = 'flex min-h-11 w-full items-center gap-3 rounded-2xl px-4 font-semibold transition-colors'
const active = 'text-fg'
const idle = 'text-fg-muted hover:bg-fg/5 hover:text-fg'

/** The frame around every admin page: every page this admin can open, down the side. */
export default function Shell({
  menu,
  area,
  section,
  bare = false,
  children,
}: {
  menu: MenuGroup[]
  area: Area
  section: Section
  /** The page brings its own heading. */
  bare?: boolean
  children: ReactNode
}) {
  const { me, logout } = useAuth()
  const navigate = useNavigate()
  const [theme, setTheme] = useTheme()
  const dark = theme === 'dark'
  const isOverview = section.id === 'overview'
  // One area fits a slim strip of icons. Several need names and headings.
  const grouped = menu.length > 1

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
          <a href={siteUrl('/')} className="glass flex min-h-12 shrink-0 items-center gap-2.5 rounded-full py-1 pl-1.5 pr-1.5 sm:pr-4" title="Open the main site">
            <img src="/images/bassa-logo.webp" alt="" width={36} height={36} className="h-9 w-9 object-contain" />
            <span className="font-bold text-heading max-sm:sr-only">BASSA</span>
          </a>

          <div className="flex min-w-0 items-center gap-2">
            <div className="glass flex rounded-full p-0.5 lg:hidden">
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
              href={siteUrl(me.handle ? `/people/${me.handle}` : '/settings')}
              title="Back to my profile"
              className="flex min-h-12 min-w-0 items-center gap-2.5 glass rounded-full p-1.5 sm:pr-4"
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
                <span className="block max-w-40 truncate text-xs text-fg-muted">Back to my profile</span>
              </span>
              <span className="whitespace-nowrap pr-2 text-sm font-bold text-fg sm:hidden">My profile</span>
            </a>
          </div>
        </header>

        {/* Phones and tablets. */}
        <div className="mt-3 lg:hidden">
          {grouped ? (
            <div className="glass rounded-full">
            <select
              aria-label="Page"
              value={`/${area.path}/${section.id}`}
              onChange={(e) => navigate(e.target.value)}
              className="min-h-12 w-full rounded-full bg-transparent px-5 font-semibold text-fg"
            >
              {menu.map((group) => (
                <optgroup key={group.area.path} label={group.area.label}>
                  {group.sections.map((s) => (
                    <option key={s.id} value={`/${group.area.path}/${s.id}`}>
                      {s.label}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
            </div>
          ) : (
            <nav aria-label="Pages" className="no-scrollbar -mx-3 overflow-x-auto px-3 sm:-mx-5 sm:px-5">
              <div className="glass w-max rounded-full p-1">
                <GlassPill className="rounded-full" />
                <ul className="flex gap-1">
                {area.sections.map((s) => (
                  <li key={s.id}>
                    <Link
                      to={`/${area.path}/${s.id}`}
                      aria-current={s.id === section.id ? 'page' : undefined}
                      className={`flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-semibold ${s.id === section.id ? active : idle}`}
                    >
                      <s.icon size={ICON.sm} aria-hidden />
                      {s.label}
                    </Link>
                  </li>
                ))}
                </ul>
              </div>
            </nav>
          )}
        </div>

        <div className="mt-5 flex gap-5">
          <aside
            className={`sticky top-5 hidden ${grouped ? 'w-56' : 'w-[88px]'} shrink-0 flex-col justify-between gap-5 self-start lg:flex lg:h-[calc(100dvh-8.5rem)]`}
          >
            <div className="glass flex min-h-0 flex-col overflow-hidden rounded-[28px]">
              <nav aria-label="Pages" className="no-scrollbar relative isolate min-h-0 overflow-y-auto p-1.5">
                <GlassPill className="rounded-2xl" />
              {menu.map((group) => (
                <div key={group.area.path} className={grouped ? 'pb-3' : ''}>
                  {grouped && <h2 className="px-4 pb-1 pt-3 text-sm font-semibold text-fg-muted">{group.area.label}</h2>}
                  <ul className="space-y-1">
                    {group.sections.map((s) => (
                      <li key={s.id}>
                        <Link
                          to={`/${group.area.path}/${s.id}`}
                          aria-current={group.area === area && s.id === section.id ? 'page' : undefined}
                          className={`${grouped ? rowButton : railButton} ${group.area === area && s.id === section.id ? active : idle}`}
                        >
                          <s.icon size={ICON.md} className="shrink-0" aria-hidden />
                          {s.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
              </nav>
            </div>
            <div className={`flex shrink-0 items-center glass rounded-[28px] p-1.5 ${grouped ? 'justify-around' : 'flex-col'}`}>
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
            {!bare && (
              <>
                <h1 className="text-3xl font-semibold tracking-tight text-heading sm:text-4xl">
                  {isOverview ? `${greeting()}, ${firstName(me)}` : section.label}
                </h1>
                <p className="mb-5 mt-1 text-fg-muted">{isOverview ? area.about : section.about}</p>
              </>
            )}
            {children}
          </main>
        </div>
      </div>
    </div>
  )
}
