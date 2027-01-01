import { AnimatePresence, animate, motion, useMotionValue, useReducedMotion, useSpring, useTransform, useVelocity } from 'framer-motion'
import { Compass, Download, Leaf, Moon, Plus } from 'lucide-react'
import { Fragment, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import type { ComponentType, PointerEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ICON } from '../../lib/icons'
import { useDataSaver, useTheme } from '../../lib/storage'
import { useAuth } from '../../lib/useAuth'
import { useAppTour } from '../ui/AppTour'
import { WhatsAppIcon } from '../ui/SocialIcons'
import InstallApp from './InstallApp'
import WhatsAppSupport from './WhatsAppSupport'
import { GAP, bendMap, canBend, holePath, joinedShape, openShape, panelSize } from './liquidGlass'
import { fullNav, publicNav, publicTabNav, tabNav } from './navigation'
import type { NavItem } from './navigation'

interface Tile {
  label: string
  icon: ComponentType<{ size?: number; 'aria-hidden'?: boolean }>
  /** Where it goes, or what it does. */
  to?: string
  press?: () => void
  /** For switches: whether it is on. */
  on?: boolean
}

const HEIGHT = 60
/** How far the lifted lens reaches past the selected tab, on each side. */
const LIFT = 7
const GLIDE = { stiffness: 900, damping: 46, mass: 0.7 }
const TILE = 78
const PANEL_PAD = 10

/** The phone's tab bar. These two stay around it, so their own panels outlive the More panel. */
export default function BottomTabBar() {
  return (
    <InstallApp>
      {(install) => <WhatsAppSupport>{(openWhatsApp) => <Bar install={install} openWhatsApp={openWhatsApp} />}</WhatsAppSupport>}
    </InstallApp>
  )
}

/**
 * Liquid glass. A lens marks the selected tab: it glides to the next one, stretching
 * as it goes, and can be dragged along the bar. The round More button is joined to the
 * end; pressing it makes the bar itself grow into a panel with everything else.
 */
function Bar({ install, openWhatsApp }: { install: (() => void) | null; openWhatsApp: (() => void) | null }) {
  const { me } = useAuth()
  const { pathname, search } = useLocation()
  const navigate = useNavigate()
  const still = useReducedMotion()
  const [dataSaver, setDataSaver] = useDataSaver()
  const [theme, setTheme] = useTheme()
  const { startCurrentPageTour } = useAppTour()
  const filterId = useId()
  const panelId = useId()

  const tabs: NavItem[] = me?.authenticated ? tabNav : publicTabNav
  const elsewhere = new Set(['/login', ...tabs.map((tab) => tab.to)])
  const tiles: Tile[] = [
    ...(me?.authenticated ? fullNav : publicNav)
      .filter((item) => !elsewhere.has(item.to))
      .map((item) => ({ label: item.short ?? item.label, icon: item.icon, to: item.to })),
    ...(openWhatsApp ? [{ label: 'WhatsApp', icon: WhatsAppIcon, press: openWhatsApp }] : []),
    ...(install ? [{ label: 'Install app', icon: Download, press: install }] : []),
    { label: 'Page tour', icon: Compass, press: startCurrentPageTour },
    { label: 'Dark mode', icon: Moon, press: () => setTheme(theme === 'dark' ? 'light' : 'dark'), on: theme === 'dark' },
    { label: 'Data saver', icon: Leaf, press: () => setDataSaver(!dataSaver), on: dataSaver },
  ]

  const barRef = useRef<HTMLElement>(null)
  const [width, setWidth] = useState(0)
  useLayoutEffect(() => {
    const bar = barRef.current
    if (!bar) return
    const watch = new ResizeObserver(() => setWidth(bar.clientWidth))
    watch.observe(bar)
    return () => watch.disconnect()
  }, [])

  const barWidth = Math.max(0, width - HEIGHT - GAP)
  const tabWidth = barWidth / tabs.length
  const size = Math.max(1, tabWidth - 8)
  const place = (index: number) => tabWidth * (index + 0.5)

  const selected = tabs.findIndex((tab) => pathname === tab.to || (tab.to !== '/' && pathname.startsWith(`${tab.to}/`)))

  // Where the lens is, and how far it is lifted off the bar (0 to 1).
  const centre = useSpring(0, GLIDE)
  const lift = useSpring(0, { stiffness: 900, damping: 42 })
  const shown = useSpring(0, { stiffness: 900, damping: 50 })
  const [lifted, setLifted] = useState(false)
  const settling = useRef<number | undefined>(undefined)
  const wasShown = useRef(false)

  function moveTo(index: number) {
    // Coming from a page with no tab, the lens appears in place instead of flying in.
    if (still || !wasShown.current) centre.jump(place(index))
    else centre.set(place(index))
    wasShown.current = true
    shown.set(1)
  }
  function raise() {
    window.clearTimeout(settling.current)
    if (still) return
    setLifted(true)
    lift.set(1)
  }
  function settle() {
    window.clearTimeout(settling.current)
    settling.current = window.setTimeout(() => {
      lift.set(0)
      if (selected >= 0) moveTo(selected)
      else {
        wasShown.current = false
        shown.set(0)
      }
      settling.current = window.setTimeout(() => setLifted(false), 200)
    }, 110)
  }

  // A new page: glide there. A new bar width: be there at once.
  const before = useRef({ selected: -2, width: 0, tabs: 0 })
  useEffect(() => {
    if (!width) return
    const last = before.current
    before.current = { selected, width, tabs: tabs.length }
    if (last.width !== width || last.tabs !== tabs.length) wasShown.current = false
    if (selected < 0) {
      wasShown.current = false
      shown.set(0)
      return
    }
    if (last.selected === selected && wasShown.current) return
    if (wasShown.current) raise()
    moveTo(selected)
    settle()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, width, tabs.length])
  useEffect(() => () => window.clearTimeout(settling.current), [])

  // Dragging along the bar.
  const drag = useRef<{ id: number; startX: number; moved: boolean } | null>(null)
  const swallowClick = useRef(false)
  const nearest = (x: number) => tabs.reduce((best, _, i) => (Math.abs(place(i) - x) < Math.abs(place(best) - x) ? i : best), 0)
  const inside = (event: PointerEvent) => event.clientX - (barRef.current?.getBoundingClientRect().left ?? 0)

  function onPointerDown(event: PointerEvent<HTMLElement>) {
    if (!event.isPrimary || event.button !== 0) return
    swallowClick.current = false
    drag.current = { id: event.pointerId, startX: event.clientX, moved: false }
    raise()
    moveTo(nearest(inside(event)))
  }
  function onPointerMove(event: PointerEvent<HTMLElement>) {
    const now = drag.current
    if (!now || now.id !== event.pointerId) return
    if (!now.moved) {
      if (Math.abs(event.clientX - now.startX) < 8) return
      now.moved = true
      event.currentTarget.setPointerCapture(event.pointerId)
    }
    const x = inside(event)
    const first = place(0)
    const last = place(tabs.length - 1)
    // Past either end it gives a little, like a rubber band.
    centre.set(x < first ? first - (first - x) * 0.15 : x > last ? last + (x - last) * 0.15 : x)
  }
  function onPointerUp(event: PointerEvent<HTMLElement>) {
    const now = drag.current
    drag.current = null
    if (!now) return
    if (now.moved && event.type === 'pointerup') {
      swallowClick.current = true
      const index = nearest(inside(event))
      moveTo(index)
      navigate(tabs[index].to)
    }
    settle()
  }

  // The lens is drawn at its lifted size and scaled, so moving it never re-lays out the page.
  const lensWidth = Math.max(1, Math.round(size + LIFT * 2))
  const lensHeight = HEIGHT - 8 + LIFT * 2
  const speed = useVelocity(centre)
  const stretch = useTransform(speed, [-2400, 0, 2400], [0.26, 0, 0.26])
  const outerWidth = useTransform(() => (size + lift.get() * LIFT * 2) * (1 + stretch.get()))
  const outerHeight = useTransform(() => (HEIGHT - 8 + lift.get() * LIFT * 2) * (1 - stretch.get() * 0.5))
  const scaleX = useTransform(() => outerWidth.get() / lensWidth)
  const scaleY = useTransform(() => outerHeight.get() / lensHeight)
  const lensX = useTransform(() => centre.get() - lensWidth / 2)
  const magnified = useTransform(() => {
    const zoom = 1 + lift.get() * 0.14
    const kx = (zoom * (1 + stretch.get() * 0.5)) / scaleX.get()
    const ky = zoom / scaleY.get()
    return `translate(${lensWidth / 2 - centre.get() * kx}px, ${(lensHeight - HEIGHT * ky) / 2}px) scale(${kx}, ${ky})`
  })
  const hole = useTransform(() =>
    shown.get() < 0.5 || !width ? 'none' : `path(evenodd, "${holePath(barWidth, HEIGHT, centre.get(), outerWidth.get(), outerHeight.get())}")`,
  )

  // More: 0 is the bar, 1 is the panel.
  const [open, setOpen] = useState(false)
  const grow = useMotionValue(0)
  const columns = barWidth >= 262 ? 4 : 3
  const panelHeight = Math.min(Math.ceil(tiles.length / columns) * TILE + PANEL_PAD * 2, Math.round(window.innerHeight * 0.72))
  const moreRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (still) {
      grow.jump(open ? 1 : 0)
      return
    }
    const playing = animate(grow, open ? 1 : 0, { type: 'spring', duration: open ? 0.36 : 0.26, bounce: open ? 0.22 : 0 })
    return () => playing.stop()
  }, [open, still, grow])
  useEffect(() => setOpen(false), [pathname, search])
  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setOpen(false)
      moreRef.current?.focus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  const panel = () => panelSize(grow.get(), barWidth, HEIGHT, panelHeight)
  const shape = (dy: number) => {
    if (!barWidth) return ''
    if (grow.get() > 0.01) return openShape(width, HEIGHT, panel(), dy)
    // The neck thickens as the lens comes near, as if the two drops were merging.
    const near = Math.max(0, 1 - (barWidth - centre.get()) / (tabWidth * 1.2))
    return joinedShape(width, HEIGHT, 0.12 + Math.min(1, near) * lift.get(), dy)
  }
  const outline = useTransform(() => shape(0))
  // The glass is only as tall as it needs to be: blurring the page is slow work.
  const room = useTransform(() => (grow.get() > 0.01 ? Math.ceil(panel().h - HEIGHT) + 2 : 0))
  const roomTop = useTransform(() => -room.get())
  const roomHeight = useTransform(() => HEIGHT + room.get())
  const clip = useTransform(() => `path("${shape(room.get())}")`)
  const fade = (from: number, to: number) => Math.min(1, Math.max(0, (grow.get() - from) / (to - from)))
  const tabsOpacity = useTransform(() => 1 - fade(0, 0.3))
  const tabsBlur = useTransform(() => (grow.get() > 0.01 ? `blur(${fade(0, 0.25) * 7}px)` : 'none'))
  const tabsScale = useTransform(() => 1 - fade(0, 0.35) * 0.4)
  const tilesOpacity = useTransform(() => fade(0.4, 0.8))
  const tilesBlur = useTransform(() => (grow.get() < 0.95 ? `blur(${(1 - fade(0.45, 0.95)) * 9}px)` : 'none'))
  const tilesScaleX = useTransform(() => (barWidth ? panel().w / barWidth : 1))
  const tilesScaleY = useTransform(() => panel().h / panelHeight)
  const tilesVisible = useTransform(() => (grow.get() > 0.02 ? 'visible' : 'hidden'))
  const turn = useTransform(() => grow.get() * 45)
  const bending = lifted && canBend && !dataSaver && !still

  const faces = (inLens: boolean) =>
    tabs.map((tab, index) => (
      <span
        key={tab.to}
        className={`absolute inset-y-0 flex flex-col items-center justify-center gap-0.5 text-xs font-semibold ${
          inLens ? 'text-[var(--lens-ink)]' : 'text-fg-muted'
        }`}
        style={{ left: tabWidth * index, width: tabWidth }}
      >
        <tab.icon size={ICON.lg} fill={inLens ? 'currentColor' : 'none'} fillOpacity={0.25} />
        {tab.label}
      </span>
    ))

  return (
    <>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-[899] touch-none bg-black/25 md:hidden"
          />
        )}
      </AnimatePresence>
      <nav
        ref={barRef}
        data-tour="mobile-nav-bar"
        aria-label="Sections"
        className="liquid-bar fixed inset-x-3 bottom-[max(0.625rem,env(safe-area-inset-bottom))] z-[900] mx-auto max-w-md select-none md:hidden"
        style={{ height: HEIGHT }}
      >
        {width > 0 && (
        <div aria-hidden className="pointer-events-none">
          <svg className="liquid-shadow absolute inset-0 overflow-visible" width={width} height={HEIGHT}>
            <motion.path d={outline} />
          </svg>
          <motion.div className="liquid-fill absolute inset-x-0" style={{ top: roomTop, height: roomHeight, clipPath: clip }} />
          <svg className="absolute inset-0 overflow-visible" width={width} height={HEIGHT} fill="none">
            <defs>
              <linearGradient id={`${filterId}rim`} x1="0" y1="0" x2="0.25" y2="1">
                <stop stopColor="var(--glass-edge)" />
                <stop offset="0.45" stopColor="var(--glass-edge)" stopOpacity="0.15" />
                <stop offset="1" stopColor="var(--glass-edge)" stopOpacity="0.8" />
              </linearGradient>
              {bending && (
                <filter id={filterId} x="0" y="0" width={lensWidth} height={lensHeight} filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
                  <feImage href={bendMap(lensWidth, lensHeight)} x="0" y="0" width={lensWidth} height={lensHeight} result="map" />
                  {/* Red, green and blue bend by different amounts, which colours the edges like real glass. */}
                  {[
                    ['r', 17, '1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0'],
                    ['g', 14, '0 0 0 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 1 0'],
                    ['b', 11, '0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0 0 1 0'],
                  ].map(([name, scale, only]) => (
                    <Fragment key={name}>
                      <feDisplacementMap in="SourceGraphic" in2="map" scale={scale} xChannelSelector="R" yChannelSelector="G" result={`${name}1`} />
                      <feColorMatrix in={`${name}1`} values={String(only)} result={String(name)} />
                    </Fragment>
                  ))}
                  <feBlend in="r" in2="g" mode="screen" result="rg" />
                  <feBlend in="rg" in2="b" mode="screen" />
                </filter>
              )}
            </defs>
            <motion.path d={outline} stroke="var(--glass-line)" />
            <motion.path d={outline} stroke={`url(#${filterId}rim)`} />
          </svg>

          <motion.div
            className="absolute inset-y-0 left-0"
            style={{ width: barWidth, opacity: tabsOpacity, filter: tabsBlur, scale: tabsScale }}
          >
            <motion.div className="absolute inset-0" style={{ clipPath: hole }}>
              {faces(false)}
            </motion.div>

            <motion.div
              className="liquid-lens absolute left-0 overflow-hidden"
              style={{ width: lensWidth, height: lensHeight, top: (HEIGHT - lensHeight) / 2, x: lensX, scaleX, scaleY, opacity: shown }}
            >
              <div className="absolute inset-0" style={{ filter: bending ? `url(#${filterId})` : undefined }}>
                <motion.div className="absolute left-0 top-0 origin-top-left" style={{ width: barWidth, height: HEIGHT, transform: magnified }}>
                  {faces(true)}
                </motion.div>
              </div>
              <motion.span className="liquid-lens-rim absolute inset-0" style={{ opacity: lift }} />
            </motion.div>
          </motion.div>
        </div>
        )}

        {/* The real links. What they look like is drawn above. */}
        <ul
          inert={open}
          className="absolute inset-y-0 left-0 touch-pan-y"
          style={{ width: barWidth }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onClickCapture={(event) => {
            if (!swallowClick.current) return
            swallowClick.current = false
            event.preventDefault()
            event.stopPropagation()
          }}
        >
          {tabs.map((tab, index) => (
            <li key={tab.to}>
              <Link
                to={tab.to}
                draggable={false}
                aria-current={index === selected ? 'page' : undefined}
                className="absolute inset-y-0 rounded-full"
                style={{ left: tabWidth * index, width: tabWidth }}
              >
                <span className="sr-only">{tab.label}</span>
              </Link>
            </li>
          ))}
        </ul>

        <motion.button
          ref={moreRef}
          type="button"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          aria-controls={panelId}
          whileTap={still ? undefined : { scale: 1.14, backgroundColor: 'var(--press)' }}
          transition={{ type: 'spring', stiffness: 500, damping: 22 }}
          className="absolute inset-y-0 right-0 flex flex-col items-center justify-center gap-0.5 rounded-full text-xs font-semibold text-fg-muted"
          style={{ width: HEIGHT, backgroundColor: 'rgb(255 255 255 / 0)' }}
        >
          <motion.span aria-hidden style={{ rotate: turn }}>
            <Plus size={ICON.lg} strokeWidth={2.25} />
          </motion.span>
          {open ? 'Close' : 'More'}
        </motion.button>

        <motion.div
          id={panelId}
          inert={!open}
          className={`no-scrollbar absolute bottom-0 left-0 origin-bottom overflow-y-auto overscroll-contain rounded-[30px] ${open ? '' : 'pointer-events-none'}`}
          style={{
            width: barWidth,
            height: panelHeight,
            padding: PANEL_PAD,
            opacity: tilesOpacity,
            filter: tilesBlur,
            scaleX: tilesScaleX,
            scaleY: tilesScaleY,
            visibility: tilesVisible,
          }}
        >
          <ul className="grid" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
            {tiles.map((tile) => {
              const here = tile.to === pathname + (search.includes('view=past') ? search : '')
              const look = 'group flex w-full flex-col items-center gap-1 rounded-2xl pt-1.5 text-[11px] font-semibold leading-tight text-fg-muted'
              const inside = (
                <>
                  <span
                    className={`flex h-11 w-11 items-center justify-center rounded-[14px] transition-[background-color,scale] duration-150 group-active:scale-90 ${
                      here || tile.on ? 'bg-uat-blue text-white' : 'bg-[var(--tile)] text-fg group-hover:bg-[var(--press)]'
                    }`}
                  >
                    <tile.icon size={ICON.md} aria-hidden />
                  </span>
                  <span className="w-full truncate text-center">{tile.label}</span>
                </>
              )
              return (
                <li key={tile.label} style={{ height: TILE }}>
                  {tile.to ? (
                    <Link to={tile.to} onClick={() => setOpen(false)} aria-current={here ? 'page' : undefined} className={look}>
                      {inside}
                    </Link>
                  ) : (
                    <button
                      type="button"
                      aria-pressed={tile.on}
                      onClick={() => {
                        // A switch stays in view, so people see it change.
                        if (tile.on === undefined) setOpen(false)
                        tile.press?.()
                      }}
                      className={look}
                    >
                      {inside}
                    </button>
                  )}
                </li>
              )
            })}
          </ul>
        </motion.div>
      </nav>
    </>
  )
}
