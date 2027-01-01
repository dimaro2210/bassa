import {
  Bell,
  BookOpen,
  Building2,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  CircleUser,
  Compass,
  FileImage,
  FileText,
  Film,
  GraduationCap,
  History,
  Home,
  LifeBuoy,
  LogOut,
  ShoppingBag,
  Megaphone,
  Moon,
  Newspaper,
  Palette,
  Search,
  Settings,
  ShieldAlert,
  Sparkles,
  Sun,
  UserRound,
  Users,
  Vote,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { FormEvent, MouseEvent as ReactMouseEvent } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { formatDate } from '../../lib/format'
import { ICON } from '../../lib/icons'
import { useRealtimeStatus } from '../../lib/realtime'
import { useTheme } from '../../lib/storage'
import { useAuth } from '../../lib/useAuth'
import { WhatsAppIcon } from '../ui/SocialIcons'
import MentionNotices from '../publications/MentionNotices'
import WhatsAppSupport from './WhatsAppSupport'
import { usePublicationNotifications } from '../../lib/usePublicationNotifications'
import { useAppTour } from '../ui/AppTour'

interface DesktopSidebarProps {
  collapsed: boolean
  onToggleCollapse: () => void
}

interface SidebarLinkItem {
  to: string
  label: string
  icon: typeof Home
  end?: boolean
  badge?: number | string
  dotClass?: string
}

const GROUP_ITEMS: SidebarLinkItem[] = [
  { to: '/departments', label: 'Departments', icon: Building2, dotClass: 'bg-uat-blue text-white' },
  { to: '/executives', label: 'Executives', icon: UserRound, dotClass: 'bg-fg text-card' },
  { to: '/voting', label: 'Voting Portal', icon: Vote, dotClass: 'bg-uat-blue text-white' },
  { to: '/market', label: 'Market', icon: ShoppingBag, dotClass: 'bg-brand-strong text-white' },
  { to: '/showcase', label: 'Apps & Creatives', icon: Palette, dotClass: 'bg-brand-strong text-white' },
  { to: '/alumni', label: 'Alumni', icon: GraduationCap, dotClass: 'bg-fg-muted text-card' },
  { to: '/leadership/staff', label: 'Staff Directory', icon: Users, dotClass: 'bg-uat-blue text-white' },
  { to: '/leadership/students', label: 'Leadership Archive', icon: History, dotClass: 'bg-fg-muted text-card' },
  { to: '/constitution', label: 'Constitution', icon: FileText, dotClass: 'bg-uat-red text-white' },
  { to: '/tutorials', label: 'Portal Guides', icon: BookOpen, dotClass: 'bg-uat-blue text-white' },
  { to: '/blog', label: 'Campus Blog', icon: Newspaper, dotClass: 'bg-fg text-card' },
]

function initialsFor(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'B'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
}

export default function DesktopSidebar({ collapsed, onToggleCollapse }: DesktopSidebarProps) {
  const { me, logout } = useAuth()
  const [theme, setTheme] = useTheme()
  const { startCurrentPageTour } = useAppTour()
  const realtimeStatus = useRealtimeStatus()
  const { items: notifItems, unreadCount, lastReadId, markAllRead, openPublication, unreadMentions } =
    usePublicationNotifications()
  const totalUnread = unreadCount + unreadMentions
  const { pathname, search } = useLocation()
  const navigate = useNavigate()

  const [query, setQuery] = useState('')
  const [notifOpen, setNotifOpen] = useState(false)
  const [hoveredTip, setHoveredTip] = useState<{ label: string; top: number } | null>(null)
  const [loggingOut, setLoggingOut] = useState(false)
  const [browserPerm, setBrowserPerm] = useState<NotificationPermission | 'unsupported'>(() =>
    typeof Notification === 'undefined' ? 'unsupported' : Notification.permission,
  )

  const searchInputRef = useRef<HTMLInputElement>(null)
  const notifWrapRef = useRef<HTMLLIElement>(null)
  const notifDialogRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!notifOpen) return
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node
      if (
        notifWrapRef.current &&
        !notifWrapRef.current.contains(target) &&
        (!notifDialogRef.current || !notifDialogRef.current.contains(target))
      ) {
        setNotifOpen(false)
      }
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setNotifOpen(false)
    }
    window.addEventListener('mousedown', onDown)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('mousedown', onDown)
      window.removeEventListener('keydown', onKey)
    }
  }, [notifOpen])

  if (!me?.authenticated) return null

  const menuItems: SidebarLinkItem[] = [
    { to: '/', label: 'Home', icon: Home, end: true },
    { to: '/start', label: 'Student Hub', icon: Sparkles },
    {
      to: '/publications',
      label: 'Public Info',
      icon: Newspaper,
      badge: unreadCount > 0 ? (unreadCount > 99 ? '99+' : unreadCount) : undefined,
    },
    { to: '/voice', label: 'Student Voice', icon: Megaphone },
    { to: '/alert', label: 'Safety Alert', icon: ShieldAlert },
  ]

  function handleSearchSubmit(e: FormEvent) {
    e.preventDefault()
    const trimmed = query.trim()
    navigate(trimmed ? `/search?q=${encodeURIComponent(trimmed)}` : '/search')
  }

  function handleCollapsedSearchClick() {
    if (collapsed) {
      onToggleCollapse()
      window.setTimeout(() => searchInputRef.current?.focus(), 180)
    } else {
      searchInputRef.current?.focus()
    }
  }

  async function handleLogout() {
    if (loggingOut) return
    setLoggingOut(true)
    try {
      await logout()
      navigate('/', { replace: true })
    } finally {
      setLoggingOut(false)
    }
  }

  async function enableBrowserAlerts() {
    if (typeof Notification === 'undefined') return
    try {
      const result = await Notification.requestPermission()
      setBrowserPerm(result)
    } catch {
      // Ignore permission prompt errors.
    }
  }

  function showTip(label: string, el: HTMLElement) {
    if (!collapsed) return
    const rect = el.getBoundingClientRect()
    setHoveredTip({ label, top: rect.top + rect.height / 2 })
  }

  function clearTip() {
    setHoveredTip(null)
  }

  const subline =
    me.student?.matric_number || me.branch_title || me.email || `@${me.username}`

  return (
    <aside
      aria-label="Desktop workspace navigation"
      className={`glass fixed inset-y-0 left-0 z-[1000] hidden flex-col transition-[width] duration-300 ease-glide md:flex ${
        collapsed ? 'w-[76px]' : 'w-[264px]'
      }`}
    >
      {/* Floating circular collapse/expand button on sidebar edge */}
      <button
        type="button"
        onClick={() => {
          setHoveredTip(null)
          onToggleCollapse()
        }}
        aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        className="absolute -right-3.5 top-7 z-20 flex h-7 w-7 items-center justify-center rounded-full bg-uat-blue text-white shadow-md ring-2 ring-canvas before:absolute before:-inset-2 before:content-[''] transition-transform duration-150 hover:scale-110 active:scale-95"
      >
        {collapsed ? <ChevronRight size={16} aria-hidden /> : <ChevronLeft size={16} aria-hidden />}
      </button>

      {/* Top Brand Header */}
      <div className={`flex h-18 shrink-0 items-center px-4 ${collapsed ? 'justify-center px-2' : 'gap-3'}`}>
        <Link
          to="/"
          className={`flex min-h-11 items-center gap-2.5 rounded-xl focus-visible:outline-none ${
            collapsed ? 'justify-center' : ''
          }`}
          aria-label="BASSA Home"
          onMouseEnter={(e) => showTip('BASSA Student Hub', e.currentTarget)}
          onMouseLeave={clearTip}
        >
          <img
            src="/images/bassa-logo.webp?v=xmas"
            alt=""
            width={40}
            height={40}
            className="h-10 w-10 shrink-0 object-contain"
          />
          {!collapsed && (
            <span className="flex min-w-0 flex-col leading-none">
              <span className="text-xl font-extrabold tracking-wide text-wordmark">BASSA</span>
              <span className="mt-1 flex items-center gap-1.5 truncate text-xs font-semibold uppercase tracking-wider text-fg-muted">
                <span>Science Hub</span>
                <span
                  title={realtimeStatus === 'live' ? 'Real-time stream connected' : 'Reconnecting real-time stream'}
                  className="inline-flex items-center gap-1 rounded-full bg-canvas px-1.5 py-0.5 text-xs font-bold tracking-normal text-success ring-1 ring-line"
                >
                  <span
                    aria-hidden
                    className={`h-1.5 w-1.5 rounded-full ${
                      realtimeStatus === 'live' ? 'bg-success' : 'bg-fg-muted'
                    }`}
                  />
                  {realtimeStatus === 'live' ? 'LIVE' : 'SYNC'}
                </span>
              </span>
            </span>
          )}
        </Link>
      </div>

      {/* Search bar */}
      <div className="shrink-0 px-3 pb-3">
        {collapsed ? (
          <button
            type="button"
            onClick={handleCollapsedSearchClick}
            onMouseEnter={(e) => showTip('Search portal', e.currentTarget)}
            onMouseLeave={clearTip}
            aria-label="Search portal"
            className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-canvas text-fg-muted transition-colors hover:border-link hover:text-fg"
          >
            <Search size={18} aria-hidden />
          </button>
        ) : (
          <form onSubmit={handleSearchSubmit} role="search" className="relative">
            <Search
              size={16}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-fg-muted"
              aria-hidden
            />
            <input
              ref={searchInputRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search..."
              aria-label="Search portal"
              className="h-11 w-full rounded-xl border border-line bg-canvas pl-9 pr-3 text-sm text-fg outline-none transition-colors placeholder:text-fg-muted focus:border-link"
            />
          </form>
        )}
      </div>

      {/* Scrollable Navigation Body */}
      <nav
        data-tour="desktop-nav"
        aria-label="Primary sidebar"
        className="no-scrollbar min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-3 py-1"
      >
        {/* Menu Section */}
        <div>
          {!collapsed && (
            <p className="mb-1.5 px-2.5 text-xs font-bold uppercase tracking-wider text-fg-muted">
              Menu
            </p>
          )}
          <ul className="space-y-1">
            {menuItems.map((item) => {
              const Icon = item.icon
              return (
                <li key={item.to} className="relative">
                  <NavLink
                    to={item.to}
                    end={item.end}
                    onMouseEnter={(e) => showTip(item.label, e.currentTarget)}
                    onMouseLeave={clearTip}
                    className={({ isActive }) =>
                      `group relative flex min-h-11 items-center rounded-xl text-sm font-medium transition-colors duration-150 ${
                        collapsed ? 'justify-center px-0' : 'gap-3 px-3'
                      } ${
                        isActive
                          ? 'bg-canvas font-semibold text-fg ring-1 ring-line'
                          : 'text-fg-muted hover:bg-canvas/70 hover:text-fg'
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        {isActive && (
                          <span
                            aria-hidden
                            className="absolute -left-3 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-uat-red"
                          />
                        )}
                        <Icon
                          size={18}
                          className={`shrink-0 ${isActive ? 'text-fg' : 'text-fg-muted group-hover:text-fg'}`}
                          aria-hidden
                        />
                        {!collapsed && <span className="min-w-0 flex-1 truncate">{item.label}</span>}
                        {!collapsed && item.badge !== undefined && (
                          <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-uat-red px-1.5 text-xs font-bold leading-none text-white">
                            {item.badge}
                          </span>
                        )}
                        {collapsed && item.badge !== undefined && (
                          <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-uat-red ring-2 ring-card" />
                        )}
                      </>
                    )}
                  </NavLink>
                </li>
              )
            })}

            {/* Notifications Drawer Trigger (matches Notification pill in reference UI) */}
            <li ref={notifWrapRef} data-tour="notifications" className="relative">
              <button
                type="button"
                onClick={() => {
                  clearTip()
                  setNotifOpen((prev) => !prev)
                }}
                onMouseEnter={(e: ReactMouseEvent<HTMLButtonElement>) =>
                  showTip(
                    totalUnread > 0 ? `Notifications (${totalUnread})` : 'Notifications',
                    e.currentTarget,
                  )
                }
                onMouseLeave={clearTip}
                aria-expanded={notifOpen}
                aria-haspopup="dialog"
                className={`group relative flex min-h-11 w-full items-center rounded-xl text-sm font-medium transition-colors duration-150 ${
                  collapsed ? 'justify-center px-0' : 'gap-3 px-3'
                } ${
                  notifOpen
                    ? 'bg-canvas font-semibold text-fg ring-1 ring-line'
                    : 'text-fg-muted hover:bg-canvas/70 hover:text-fg'
                }`}
              >
                {notifOpen && (
                  <span
                    aria-hidden
                    className="absolute -left-3 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-uat-red"
                  />
                )}
                <span className="relative flex shrink-0 items-center justify-center">
                  <Bell size={18} aria-hidden />
                  {collapsed && totalUnread > 0 && (
                    <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-uat-red ring-2 ring-card" />
                  )}
                </span>
                {!collapsed && <span className="min-w-0 flex-1 truncate text-left">Notification</span>}
                {!collapsed && totalUnread > 0 && (
                  <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-uat-red px-1.5 text-xs font-bold leading-none text-white">
                    {totalUnread > 99 ? '99+' : totalUnread}
                  </span>
                )}
              </button>
            </li>

            <WhatsAppSupport>
              {(open) =>
                open && (
                <li>
                  <button
                    type="button"
                    onClick={() => {
                      clearTip()
                      open()
                    }}
                    onMouseEnter={(e) => showTip('WhatsApp Support', e.currentTarget)}
                    onMouseLeave={clearTip}
                    aria-label="WhatsApp support"
                    aria-haspopup="dialog"
                    className={`flex min-h-11 w-full items-center rounded-xl text-sm font-medium text-fg-muted transition-colors duration-150 hover:bg-canvas/70 hover:text-fg ${
                      collapsed ? 'justify-center px-0' : 'gap-3 px-3'
                    }`}
                  >
                    <span className="shrink-0 text-success">
                      <WhatsAppIcon size={18} />
                    </span>
                    {!collapsed && <span className="min-w-0 flex-1 truncate text-left">WhatsApp Support</span>}
                  </button>
                </li>
                )
              }
            </WhatsAppSupport>
          </ul>
        </div>

        {/* Account & Admin Controls Divider Section */}
        <div className="border-t border-line pt-3">
          <ul className="space-y-1">
            <li>
              <NavLink
                to="/settings"
                onMouseEnter={(e) => showTip('Settings', e.currentTarget)}
                onMouseLeave={clearTip}
                className={({ isActive }) =>
                  `group relative flex min-h-11 items-center rounded-xl text-sm font-medium transition-colors duration-150 ${
                    collapsed ? 'justify-center px-0' : 'gap-3 px-3'
                  } ${
                    isActive
                      ? 'bg-canvas font-semibold text-fg ring-1 ring-line'
                      : 'text-fg-muted hover:bg-canvas/70 hover:text-fg'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <span
                        aria-hidden
                        className="absolute -left-3 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-uat-red"
                      />
                    )}
                    <Settings size={18} className="shrink-0" aria-hidden />
                    {!collapsed && <span className="min-w-0 flex-1 truncate">Settings</span>}
                  </>
                )}
              </NavLink>
            </li>
            <li>
              <NavLink
                to="/help"
                onMouseEnter={(e) => showTip('Help and support', e.currentTarget)}
                onMouseLeave={clearTip}
                className={({ isActive }) =>
                  `group relative flex min-h-11 items-center rounded-xl text-sm font-medium transition-colors duration-150 ${
                    collapsed ? 'justify-center px-0' : 'gap-3 px-3'
                  } ${
                    isActive
                      ? 'bg-canvas font-semibold text-fg ring-1 ring-line'
                      : 'text-fg-muted hover:bg-canvas/70 hover:text-fg'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <span
                        aria-hidden
                        className="absolute -left-3 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-uat-red"
                      />
                    )}
                    <LifeBuoy size={18} className="shrink-0" aria-hidden />
                    {!collapsed && <span className="min-w-0 flex-1 truncate">Help and support</span>}
                  </>
                )}
              </NavLink>
            </li>
            <li>
              <button
                type="button"
                onClick={() => {
                  clearTip()
                  startCurrentPageTour()
                }}
                onMouseEnter={(e) => showTip('Take Page Tour', e.currentTarget)}
                onMouseLeave={clearTip}
                className={`group relative flex min-h-11 w-full items-center rounded-xl text-sm font-medium text-fg-muted transition-colors duration-150 hover:bg-canvas/70 hover:text-fg ${
                  collapsed ? 'justify-center px-0' : 'gap-3 px-3'
                }`}
              >
                <Compass size={18} className="shrink-0 text-link" aria-hidden />
                {!collapsed && <span className="min-w-0 flex-1 truncate text-left">Page Tour</span>}
              </button>
            </li>
          </ul>
        </div>

        {/* Group / Campus Modules Section */}
        <div className="border-t border-line pt-3">
          {!collapsed && (
            <p className="mb-1.5 px-2.5 text-xs font-bold uppercase tracking-wider text-fg-muted">
              Campus
            </p>
          )}
          <ul className="space-y-1">
            {GROUP_ITEMS.map((item) => {
              const Icon = item.icon
              const active =
                pathname === item.to ||
                (item.to !== '/' && pathname.startsWith(`${item.to}/`) && !search.includes('view=past'))
              return (
                <li key={item.to}>
                  <Link
                    to={item.to}
                    onMouseEnter={(e) => showTip(item.label, e.currentTarget)}
                    onMouseLeave={clearTip}
                    className={`group relative flex min-h-11 items-center rounded-xl text-sm font-medium transition-colors duration-150 ${
                      collapsed ? 'justify-center px-0' : 'gap-3 px-3'
                    } ${
                      active
                        ? 'bg-canvas font-semibold text-fg ring-1 ring-line'
                        : 'text-fg-muted hover:bg-canvas/70 hover:text-fg'
                    }`}
                  >
                    {active && (
                      <span
                        aria-hidden
                        className="absolute -left-3 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-uat-red"
                      />
                    )}
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full shadow-xs ${
                        item.dotClass || 'bg-brand-strong text-white'
                      }`}
                    >
                      <Icon size={13} aria-hidden />
                    </span>
                    {!collapsed && (
                      <>
                        <span className="min-w-0 flex-1 truncate">{item.label}</span>
                        <ChevronRight
                          size={15}
                          className="shrink-0 text-fg-muted/70 transition-transform group-hover:translate-x-0.5 group-hover:text-fg"
                          aria-hidden
                        />
                      </>
                    )}
                  </Link>
                </li>
              )
            })}
          </ul>
        </div>
      </nav>

      {/* Bottom Pinned Footer: Light/Dark Switcher + User Profile Row */}
      <div className="shrink-0 space-y-3 border-t border-line p-3 [@media(max-height:560px)]:hidden">
        {collapsed ? (
          <button
            type="button"
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            onMouseEnter={(e) =>
              showTip(theme === 'dark' ? 'Switch to Light' : 'Switch to Dark', e.currentTarget)
            }
            onMouseLeave={clearTip}
            aria-label={theme === 'dark' ? 'Switch to Light mode' : 'Switch to Dark mode'}
            className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-canvas text-fg transition-colors hover:border-link"
          >
            {theme === 'dark' ? <Sun size={18} aria-hidden /> : <Moon size={18} aria-hidden />}
          </button>
        ) : (
          <div
            role="group"
            aria-label="Theme mode"
            className="grid grid-cols-2 gap-1 rounded-xl border border-line bg-canvas p-1"
          >
            <button
              type="button"
              onClick={() => setTheme('light')}
              aria-pressed={theme === 'light'}
              className={`flex min-h-11 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-all ${
                theme === 'light'
                  ? 'bg-card text-fg shadow-xs ring-1 ring-line'
                  : 'text-fg-muted hover:text-fg'
              }`}
            >
              <Sun size={14} aria-hidden />
              Light
            </button>
            <button
              type="button"
              onClick={() => setTheme('dark')}
              aria-pressed={theme === 'dark'}
              className={`flex min-h-11 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-all ${
                theme === 'dark'
                  ? 'bg-card text-fg shadow-xs ring-1 ring-line'
                  : 'text-fg-muted hover:text-fg'
              }`}
            >
              <Moon size={14} aria-hidden />
              Dark
            </button>
          </div>
        )}

        {/* User Profile + Logout */}
        {collapsed ? (
          <div data-tour="account-link" className="flex flex-col items-center gap-2">
            <Link
              to={me.handle ? `/people/${me.handle}` : '/settings'}
              onMouseEnter={(e) => showTip(`${me.name} · Profile`, e.currentTarget)}
              onMouseLeave={clearTip}
              aria-label={`Profile: ${me.name}`}
              className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-full border border-line bg-canvas font-bold text-link transition-transform hover:scale-105"
            >
              {me.avatar_url ? (
                <img src={me.avatar_url} alt="" className="h-full w-full object-cover" />
              ) : (
                <span className="text-xs">{initialsFor(me.name)}</span>
              )}
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              onMouseEnter={(e) => showTip('Log out', e.currentTarget)}
              onMouseLeave={clearTip}
              aria-label="Log out"
              className="flex h-11 w-11 items-center justify-center rounded-xl text-fg-muted transition-colors hover:bg-canvas hover:text-signal"
            >
              <LogOut size={16} aria-hidden />
            </button>
          </div>
        ) : (
          <div data-tour="account-link" className="flex items-center gap-2 rounded-xl px-1.5 py-1">
            <Link
              to={me.handle ? `/people/${me.handle}` : '/settings'}
              className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg p-1 transition-colors hover:bg-canvas"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-line bg-canvas font-bold text-link">
                {me.avatar_url ? (
                  <img src={me.avatar_url} alt="" className="h-full w-full object-cover" />
                ) : (
                  <CircleUser size={20} aria-hidden />
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-bold text-fg">{me.name}</span>
                <span className="line-clamp-2 text-xs leading-snug text-fg-muted">{subline}</span>
              </span>
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              aria-label="Log out"
              title="Log out"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-fg-muted transition-colors hover:bg-canvas hover:text-signal"
            >
              <LogOut size={17} aria-hidden />
            </button>
          </div>
        )}
      </div>

      {/* Unclipped Floating Tooltip for Collapsed State */}
      {collapsed && hoveredTip && (
        <div
          role="tooltip"
          style={{ top: hoveredTip.top }}
          className="pointer-events-none fixed left-[86px] z-[1300] -translate-y-1/2 whitespace-nowrap rounded-lg bg-fg px-3 py-1.5 text-xs font-semibold text-card shadow-float"
        >
          {hoveredTip.label}
        </div>
      )}

      {/* Notifications Popover anchored cleanly beside the sidebar */}
      {notifOpen && (
        <div
          ref={notifDialogRef}
          role="dialog"
          aria-label="Public information notifications"
          className={`card fixed top-20 z-[1250] w-[min(360px,calc(100vw-6.5rem))] overflow-hidden border border-line p-0 shadow-float ${
            collapsed ? 'left-[88px]' : 'left-[276px]'
          }`}
        >
          <MentionNotices onOpen={() => setNotifOpen(false)} />
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <div>
              <p className="text-sm font-bold text-heading">Public Information</p>
              <p className="text-xs text-fg-muted">Live school &amp; campus publications</p>
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={markAllRead}
                className="inline-flex min-h-11 items-center gap-1 rounded-full px-2.5 text-xs font-semibold text-link hover:bg-link/10"
              >
                <CheckCheck size={14} aria-hidden />
                Mark read
              </button>
            )}
          </div>

          {browserPerm === 'default' && (
            <div className="flex items-center justify-between gap-2 border-b border-line bg-canvas px-4 py-2 text-xs">
              <span className="text-fg-muted">Get desktop pop-up alerts?</span>
              <button
                type="button"
                onClick={enableBrowserAlerts}
                className="font-bold text-link hover:underline"
              >
                Enable
              </button>
            </div>
          )}

          <div className="max-h-80 divide-y divide-line overflow-y-auto">
            {notifItems.length === 0 ? (
              <div className="px-4 py-8 text-center text-sm text-fg-muted">
                No public announcements yet.
              </div>
            ) : (
              notifItems.map((pub) => {
                const unread = pub.id > lastReadId
                return (
                  <button
                    key={pub.id}
                    type="button"
                    onClick={() => {
                      setNotifOpen(false)
                      openPublication(pub)
                    }}
                    className={`flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-canvas ${
                      unread ? 'bg-brand/5' : ''
                    }`}
                  >
                    {pub.image_url ? (
                      <img
                        src={pub.image_url}
                        alt=""
                        className="h-11 w-11 shrink-0 rounded-lg object-cover"
                      />
                    ) : (
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-brand/15 text-success">
                        {pub.media_kind === 'VIDEO' ? (
                          <Film size={ICON.md} aria-hidden />
                        ) : pub.media_kind === 'IMAGE' ? (
                          <FileImage size={ICON.md} aria-hidden />
                        ) : (
                          <Newspaper size={ICON.md} aria-hidden />
                        )}
                      </span>
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5">
                        {unread && <span className="h-2 w-2 shrink-0 rounded-full bg-uat-red" />}
                        <span className="line-clamp-2 text-sm font-bold leading-snug text-fg">{pub.title}</span>
                      </span>
                      <span className="mt-0.5 block truncate text-xs text-fg-muted">
                        {pub.publisher_name} · {formatDate(pub.published_at)}
                      </span>
                    </span>
                  </button>
                )
              })
            )}
          </div>

          <div className="border-t border-line bg-canvas px-4 py-2.5 text-center">
            <Link
              to="/publications"
              onClick={() => setNotifOpen(false)}
              className="text-xs font-bold text-link hover:underline"
            >
              Open Public Information Board →
            </Link>
          </div>
        </div>
      )}
    </aside>
  )
}
