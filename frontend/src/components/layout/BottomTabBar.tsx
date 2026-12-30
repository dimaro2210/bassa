import { MoreHorizontal } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { ICON } from '../../lib/icons'
import { useAuth } from '../../lib/useAuth'
import { publicTabNav, tabNav } from './navigation'

interface BottomTabBarProps {
  onOpenMenu: () => void
}

const tabClass =
  'flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[0.75rem] font-semibold transition-colors duration-150 active:opacity-70'

/**
 * Phone-only tab bar: Home, Guides, Voice, Leaders, More (blueprint
 * section 2). The selected tab uses a filled icon and the green label.
 */
export default function BottomTabBar({ onOpenMenu }: BottomTabBarProps) {
  const { me } = useAuth()
  const items = me?.authenticated ? tabNav : publicTabNav

  return (
    <nav
      data-tour="mobile-nav-bar"
      aria-label="Sections"
      className="bar-surface fixed inset-x-0 bottom-0 z-[900] border-t border-line pb-[env(safe-area-inset-bottom)] shadow-bar-up md:hidden"
    >
      <ul className="flex">
        {items.map((item) => (
          <li key={item.to} className="flex flex-1">
            <NavLink
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `${tabClass} ${isActive ? 'text-success' : 'text-fg-muted hover:text-link'}`
              }
            >
              {({ isActive }) => (
                <>
                  <item.icon
                    size={ICON.lg}
                    fill={isActive ? 'currentColor' : 'none'}
                    fillOpacity={isActive ? 0.2 : 0}
                    aria-hidden
                  />
                  {item.label}
                </>
              )}
            </NavLink>
          </li>
        ))}
        <li className="flex flex-1">
          <button
            type="button"
            onClick={onOpenMenu}
            aria-haspopup="dialog"
            className={`${tabClass} text-fg-muted hover:text-link`}
          >
            <MoreHorizontal size={ICON.lg} aria-hidden />
            More
          </button>
        </li>
      </ul>
    </nav>
  )
}
