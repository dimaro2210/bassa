import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ICON } from '../../lib/icons'

/** One line of a menu: a page, an address outside this app, or an action. */
export default function MenuItem({
  icon: Icon,
  to,
  href,
  onClick,
  current = false,
  after,
  children,
}: {
  icon: LucideIcon
  to?: string
  href?: string
  onClick?: () => void
  current?: boolean
  after?: ReactNode
  children: ReactNode
}) {
  const look = `flex min-h-12 w-full items-center gap-4 rounded-2xl px-4 text-left font-semibold text-fg transition-colors ${
    current ? 'bg-link/10' : 'hover:bg-fg/5'
  }`
  const inside = (
    <>
      <Icon size={ICON.md} className={`shrink-0 ${current ? 'text-link' : 'text-fg-muted'}`} aria-hidden />
      <span className="min-w-0 flex-1">{children}</span>
      {after}
    </>
  )
  return (
    <li>
      {to ? (
        <Link to={to} onClick={onClick} aria-current={current ? 'page' : undefined} className={look}>
          {inside}
        </Link>
      ) : href ? (
        <a href={href} className={look}>
          {inside}
        </a>
      ) : (
        <button type="button" onClick={onClick} className={look}>
          {inside}
        </button>
      )}
    </li>
  )
}
