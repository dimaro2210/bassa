import { MoreHorizontal } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { ICON } from '../../lib/icons'
import { useAuth } from '../../lib/useAuth'
import { publicTabNav, tabNav } from './navigation'

interface BottomTabBarProps {
  onOpenMenu: () => void
}

const tabClass =
  'flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 text-xs font-semibold transition-[color,transform] duration-200 active:scale-95'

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
      className="glass fixed inset-x-3 bottom-[max(0.625rem,env(safe-area-inset-bottom))] z-[900] mx-auto max-w-md rounded-[28px] md:hidden"
    >
      <ul className="flex">
        {items.map((item) => (
          <li key={item.to} className="flex min-w-0 flex-1">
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
        <li className="flex min-w-0 flex-1">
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
