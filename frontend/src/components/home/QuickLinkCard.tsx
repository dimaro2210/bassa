import type { LucideIcon } from 'lucide-react'
import { ArrowRight, ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ICON } from '../../lib/icons'

export interface QuickLink {
  to: string
  title: string
  text: string
  action: string
  icon: LucideIcon
}

/**
 * UAT "Quick Access" card: red disc icon, green heading, underline action.
 * On phones it becomes a compact row so eight links fit in a short scroll.
 */
export default function QuickLinkCard({ to, title, text, action, icon: Icon }: QuickLink) {
  return (
    <Link
      to={to}
      className="card card-interactive group flex items-center gap-4 p-4 sm:block sm:px-8 sm:py-10 sm:text-center"
    >
      <span className="icon-disc h-14 w-14 sm:mx-auto sm:mb-6 sm:h-20 sm:w-20">
        <Icon size={ICON.xl} aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <h3 className="text-lg font-bold text-success sm:mb-3 sm:text-2xl">{title}</h3>
        <p className="text-sm leading-relaxed text-fg-muted sm:mb-6 sm:text-base">{text}</p>
        <span className="link-underline hidden sm:inline-flex">
          {action} <ArrowRight size={ICON.sm} aria-hidden />
        </span>
      </span>
      <ChevronRight size={ICON.md} className="shrink-0 text-fg-muted sm:hidden" aria-hidden />
    </Link>
  )
}
