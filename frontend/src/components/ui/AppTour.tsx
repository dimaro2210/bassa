import { ChevronLeft, Compass, X } from 'lucide-react'
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useLocation } from 'react-router-dom'
import { useAuth } from '../../lib/useAuth'
import {
  PAGE_TOURS,
  WELCOME_TOUR_KEY,
  getWelcomeTour,
  tourKeyForPath,
} from '../../lib/tours'
import type { PageTourDefinition, TourStep } from '../../lib/tours'

const SEEN_APP_KEY = 'bassa:tour:seen-app-v1'
const SEEN_PAGES_KEY = 'bassa:tour:seen-pages-v1'

interface SpotlightBox {
  top: number
  left: number
  width: number
  height: number
}

interface ActiveTourState {
  tour: PageTourDefinition
  index: number
}

interface AppTourContextValue {
  isOpen: boolean
  startCurrentPageTour: () => void
  startWelcomeTour: () => void
  resetAllTours: () => void
}

const AppTourContext = createContext<AppTourContextValue | null>(null)

export function useAppTour(): AppTourContextValue {
  const ctx = useContext(AppTourContext)
  if (!ctx) throw new Error('useAppTour must be used inside <AppTourProvider>')
  return ctx
}

function readSeenApp(): boolean {
  try {
    return window.localStorage.getItem(SEEN_APP_KEY) === '1'
  } catch {
    return false
  }
}

function markSeenApp(): void {
  try {
    window.localStorage.setItem(SEEN_APP_KEY, '1')
  } catch {
    // Ignore storage restriction
  }
}

function readSeenPages(): Set<string> {
  try {
    const raw = window.localStorage.getItem(SEEN_PAGES_KEY)
    const parsed = raw ? (JSON.parse(raw) as unknown) : []
    return Array.isArray(parsed) ? new Set(parsed.map(String)) : new Set()
  } catch {
    return new Set()
  }
}

function markSeenPage(key: string): void {
  try {
    const set = readSeenPages()
    set.add(key)
    window.localStorage.setItem(SEEN_PAGES_KEY, JSON.stringify([...set]))
  } catch {
    // Ignore storage restriction
  }
}

function clearTourStorage(): void {
  try {
    window.localStorage.removeItem(SEEN_APP_KEY)
    window.localStorage.removeItem(SEEN_PAGES_KEY)
  } catch {
    // Ignore storage restriction
  }
}

function findVisibleTarget(selector: string): HTMLElement | null {
  const candidates = document.querySelectorAll<HTMLElement>(selector)
  for (const el of candidates) {
    const rect = el.getBoundingClientRect()
    if (rect.width > 0 && rect.height > 0) {
      return el
    }
  }
  return null
}

function buildClipPolygon(box: SpotlightBox | null): string | undefined {
  if (!box) return undefined
  const pad = 8
  const x1 = Math.max(0, box.left - pad)
  const y1 = Math.max(0, box.top - pad)
  const x2 = box.left + box.width + pad
  const y2 = box.top + box.height + pad
  return `polygon(evenodd, 0% 0%, 100% 0%, 100% 100%, 0% 100%, 0% 0%, ${x1}px ${y1}px, ${x2}px ${y1}px, ${x2}px ${y2}px, ${x1}px ${y2}px, ${x1}px ${y1}px)`
}

export function AppTourProvider({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  const { me } = useAuth()
  const [active, setActive] = useState<ActiveTourState | null>(null)
  const [targetBox, setTargetBox] = useState<SpotlightBox | null>(null)
  const [popoverSize, setPopoverSize] = useState<{ w: number; h: number }>({ w: 340, h: 210 })
  const popoverRef = useRef<HTMLDivElement>(null)

  const authenticated = Boolean(me?.authenticated)

  const resolveTourForCurrentPath = useCallback((): PageTourDefinition | null => {
    const pageKey = tourKeyForPath(pathname)
    if (pageKey && PAGE_TOURS[pageKey]) return PAGE_TOURS[pageKey]
    return getWelcomeTour(authenticated)
  }, [pathname, authenticated])

  const launchTour = useCallback((tour: PageTourDefinition) => {
    // Filter steps to ones present right now (keep at least 1 fallback)
    const available = tour.steps.filter((s) => findVisibleTarget(s.selector) !== null)
    const finalSteps = available.length > 0 ? available : [tour.steps[0]]
    setActive({ tour: { ...tour, steps: finalSteps }, index: 0 })
  }, [])

  const closeTour = useCallback(() => {
    setActive((curr) => {
      if (!curr) return null
      if (curr.tour.key === WELCOME_TOUR_KEY) {
        markSeenApp()
      } else {
        markSeenPage(curr.tour.key)
      }
      return null
    })
    setTargetBox(null)
  }, [])

  const startWelcomeTour = useCallback(() => {
    launchTour(getWelcomeTour(authenticated))
  }, [authenticated, launchTour])

  const startCurrentPageTour = useCallback(() => {
    const t = resolveTourForCurrentPath()
    if (t) launchTour(t)
  }, [launchTour, resolveTourForCurrentPath])

  const resetAllTours = useCallback(() => {
    clearTourStorage()
    launchTour(getWelcomeTour(authenticated))
  }, [authenticated, launchTour])

  // Auto-trigger welcome tour for first-time app users, or page tour on first visit to a page
  // A tour explains one page, so it must not follow the reader onto the next.
  useEffect(() => () => setActive(null), [pathname])

  useEffect(() => {
    // Nothing may cover an invitation that is waiting for an answer.
    if (me === null || pathname === '/invitation') return

    let cancelled = false
    let pollTimer: number | undefined
    let startTimer: number | undefined

    const scheduleCheck = () => {
      if (cancelled) return
      // Wait for GreetingPreloader splash to finish before showing spotlight tour
      if (document.querySelector('[aria-label="Loading BASSA Hub"]')) {
        pollTimer = window.setTimeout(scheduleCheck, 300)
        return
      }

      startTimer = window.setTimeout(() => {
        if (cancelled) return

        // 1. First-time user across the whole app
        if (!readSeenApp()) {
          const welcome = getWelcomeTour(authenticated)
          const available = welcome.steps.filter((s) => findVisibleTarget(s.selector) !== null)
          if (available.length > 0) {
            markSeenApp()
            const pageKey = tourKeyForPath(pathname)
            if (pageKey === 'home') markSeenPage('home')
            setActive({ tour: { ...welcome, steps: available }, index: 0 })
            return
          }
        }

        // 2. First time visiting this specific page
        const pageKey = tourKeyForPath(pathname)
        if (!pageKey) return
        const seen = readSeenPages()
        if (seen.has(pageKey)) return
        const def = PAGE_TOURS[pageKey]
        if (!def) return

        const available = def.steps.filter((s) => findVisibleTarget(s.selector) !== null)
        if (available.length === 0) return

        markSeenPage(pageKey)
        setActive({ tour: { ...def, steps: available }, index: 0 })
      }, 550)
    }

    scheduleCheck()

    return () => {
      cancelled = true
      if (pollTimer) window.clearTimeout(pollTimer)
      if (startTimer) window.clearTimeout(startTimer)
    }
  }, [pathname, me, authenticated])

  const currentStep: TourStep | null = active ? active.tour.steps[active.index] ?? null : null

  // Measure target rect, smoothly scroll it into view, and track resize/scroll
  useEffect(() => {
    if (!currentStep) {
      setTargetBox(null)
      return
    }

    const measure = (scrollToTarget = false) => {
      const el = findVisibleTarget(currentStep.selector)
      if (!el) {
        setTargetBox(null)
        return
      }
      if (scrollToTarget) {
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
        el.scrollIntoView({
          behavior: reduced ? 'auto' : 'smooth',
          block: 'center',
          inline: 'nearest',
        })
      }
      const updateRect = () => {
        const current = findVisibleTarget(currentStep.selector)
        if (!current) return
        const r = current.getBoundingClientRect()
        setTargetBox({
          top: r.top,
          left: r.left,
          width: r.width,
          height: r.height,
        })
      }
      updateRect()
      return updateRect
    }

    const updater = measure(true)
    const settleTimer = window.setTimeout(() => {
      if (updater) updater()
    }, 360)

    const onViewportChange = () => {
      if (updater) updater()
    }
    window.addEventListener('resize', onViewportChange)
    window.addEventListener('scroll', onViewportChange, { passive: true })

    return () => {
      window.clearTimeout(settleTimer)
      window.removeEventListener('resize', onViewportChange)
      window.removeEventListener('scroll', onViewportChange)
    }
  }, [currentStep])

  useLayoutEffect(() => {
    if (!popoverRef.current) return
    const r = popoverRef.current.getBoundingClientRect()
    if (r.width > 0 && r.height > 0) {
      setPopoverSize({ w: r.width, h: r.height })
    }
  }, [active?.index, targetBox])

  // Keyboard navigation
  useEffect(() => {
    if (!active) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeTour()
      } else if (e.key === 'ArrowRight') {
        if (active.index + 1 < active.tour.steps.length) {
          setActive({ ...active, index: active.index + 1 })
        } else {
          closeTour()
        }
      } else if (e.key === 'ArrowLeft') {
        if (active.index > 0) setActive({ ...active, index: active.index - 1 })
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [active, closeTour])

  // Compute smart card placement + arrow anchor around the spotlight box
  const layout = useMemo(() => {
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1200
    const vh = typeof window !== 'undefined' ? window.innerHeight : 800
    const cardW = Math.min(350, vw - 24)
    const cardH = popoverSize.h || 210
    const margin = 16

    if (!targetBox || currentStep?.placement === 'center') {
      return {
        top: Math.max(margin, (vh - cardH) / 2),
        left: Math.max(12, (vw - cardW) / 2),
        width: cardW,
        arrowSide: 'none' as const,
        arrowOffset: 0,
      }
    }

    const pad = 10
    const spaceBelow = vh - (targetBox.top + targetBox.height + pad)
    const spaceAbove = targetBox.top - pad
    const spaceRight = vw - (targetBox.left + targetBox.width + pad)
    const spaceLeft = targetBox.left - pad

    let side: 'top' | 'bottom' | 'left' | 'right' = currentStep?.placement ?? 'bottom'

    // Fallback if preferred side does not have enough room
    if (side === 'right' && spaceRight < cardW + margin) {
      side = spaceBelow >= cardH + margin ? 'bottom' : spaceAbove >= cardH + margin ? 'top' : 'bottom'
    } else if (side === 'left' && spaceLeft < cardW + margin) {
      side = spaceBelow >= cardH + margin ? 'bottom' : spaceAbove >= cardH + margin ? 'top' : 'bottom'
    } else if (side === 'bottom' && spaceBelow < cardH + margin && spaceAbove > spaceBelow) {
      side = 'top'
    } else if (side === 'top' && spaceAbove < cardH + margin && spaceBelow > spaceAbove) {
      side = 'bottom'
    }

    const targetCenterX = targetBox.left + targetBox.width / 2
    const targetCenterY = targetBox.top + targetBox.height / 2

    if (side === 'right') {
      const left = Math.min(vw - cardW - 12, targetBox.left + targetBox.width + 18)
      const top = Math.max(12, Math.min(vh - cardH - 12, targetCenterY - cardH / 2))
      return {
        top,
        left,
        width: cardW,
        arrowSide: 'left' as const,
        arrowOffset: Math.max(20, Math.min(cardH - 28, targetCenterY - top)),
      }
    }

    if (side === 'left') {
      const left = Math.max(12, targetBox.left - cardW - 18)
      const top = Math.max(12, Math.min(vh - cardH - 12, targetCenterY - cardH / 2))
      return {
        top,
        left,
        width: cardW,
        arrowSide: 'right' as const,
        arrowOffset: Math.max(20, Math.min(cardH - 28, targetCenterY - top)),
      }
    }

    const left = Math.max(12, Math.min(vw - cardW - 12, targetCenterX - cardW / 2))
    const arrowOffset = Math.max(22, Math.min(cardW - 22, targetCenterX - left))

    if (side === 'top') {
      const top = Math.max(12, targetBox.top - cardH - 18)
      return { top, left, width: cardW, arrowSide: 'bottom' as const, arrowOffset }
    }

    const top = Math.min(vh - cardH - 12, targetBox.top + targetBox.height + 18)
    return { top, left, width: cardW, arrowSide: 'top' as const, arrowOffset }
  }, [targetBox, currentStep, popoverSize.h])

  const value = useMemo<AppTourContextValue>(
    () => ({
      isOpen: Boolean(active),
      startCurrentPageTour,
      startWelcomeTour,
      resetAllTours,
    }),
    [active, startCurrentPageTour, startWelcomeTour, resetAllTours],
  )

  const totalSteps = active?.tour.steps.length ?? 0
  const isLast = active ? active.index + 1 >= totalSteps : false

  return (
    <AppTourContext.Provider value={value}>
      {children}

      {active &&
        currentStep &&
        createPortal(
          <div className="fixed inset-0 z-[2500]" role="dialog" aria-modal="true" aria-label={currentStep.title}>
            {/* Fullscreen Blurred & Dimmed Backdrop with Animated Cutout Around Target */}
            <div
              onClick={closeTour}
              style={{
                clipPath: buildClipPolygon(targetBox),
                transition: 'clip-path 320ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
              className="fixed inset-0 bg-[#0b0f17]/55 backdrop-blur-[5px]"
            />

            {/* Crisp White Gliding Spotlight Frame */}
            {targetBox && (
              <div
                aria-hidden
                style={{
                  top: Math.max(2, targetBox.top - 8),
                  left: Math.max(2, targetBox.left - 8),
                  width: targetBox.width + 16,
                  height: targetBox.height + 16,
                  transition: 'all 320ms cubic-bezier(0.22, 1, 0.36, 1)',
                }}
                className="pointer-events-none fixed rounded-[14px] border-2 border-white shadow-[0_8px_28px_rgb(0_0_0_/_0.35)]"
              />
            )}

            {/* Floating Crisp White Tour Guide Popover Card */}
            <div
              ref={popoverRef}
              style={{
                top: layout.top,
                left: layout.left,
                width: layout.width,
                transition: 'top 320ms cubic-bezier(0.22, 1, 0.36, 1), left 320ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
              className="fixed z-10 rounded-[20px] border border-[#e2e8f0] bg-white p-5 text-[#111827] shadow-[0_16px_44px_rgb(0_0_0_/_0.28)]"
            >
              {/* Directional Pointer Arrow */}
              {layout.arrowSide === 'top' && (
                <span
                  aria-hidden
                  style={{ left: layout.arrowOffset }}
                  className="absolute -top-2 h-4 w-4 -translate-x-1/2 rotate-45 border-l border-t border-[#e2e8f0] bg-white"
                />
              )}
              {layout.arrowSide === 'bottom' && (
                <span
                  aria-hidden
                  style={{ left: layout.arrowOffset }}
                  className="absolute -bottom-2 h-4 w-4 -translate-x-1/2 rotate-45 border-b border-r border-[#e2e8f0] bg-white"
                />
              )}
              {layout.arrowSide === 'left' && (
                <span
                  aria-hidden
                  style={{ top: layout.arrowOffset }}
                  className="absolute -left-2 h-4 w-4 -translate-y-1/2 rotate-45 border-b border-l border-[#e2e8f0] bg-white"
                />
              )}
              {layout.arrowSide === 'right' && (
                <span
                  aria-hidden
                  style={{ top: layout.arrowOffset }}
                  className="absolute -right-2 h-4 w-4 -translate-y-1/2 rotate-45 border-r border-t border-[#e2e8f0] bg-white"
                />
              )}

              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Compass size={17} className="shrink-0 text-[#1a5490]" aria-hidden />
                  <h3 className="text-base font-bold leading-snug text-[#111827]">
                    {currentStep.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={closeTour}
                  aria-label="Close app tour"
                  className="-mr-1 -mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#4b5563] transition-colors hover:bg-[#f1f5f9] hover:text-[#111827]"
                >
                  <X size={18} aria-hidden />
                </button>
              </div>

              <p className="mt-2.5 text-sm leading-relaxed text-[#4b5563]">
                {currentStep.description}
              </p>

              <div className="mt-5 flex items-center justify-between gap-3">
                <span className="text-xs font-semibold tabular-nums text-[#4b5563]">
                  {active.index + 1}/{totalSteps}
                </span>

                <div className="flex items-center gap-2">
                  {active.index > 0 && (
                    <button
                      type="button"
                      onClick={() => setActive({ ...active, index: active.index - 1 })}
                      aria-label="Previous step"
                      className="flex h-11 w-11 items-center justify-center rounded-full border border-[#e2e8f0] bg-white text-[#111827] transition-colors hover:bg-[#f1f5f9]"
                    >
                      <ChevronLeft size={17} aria-hidden />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      if (isLast) closeTour()
                      else setActive({ ...active, index: active.index + 1 })
                    }}
                    className="inline-flex min-h-11 items-center justify-center rounded-full bg-[#111827] px-5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#1a5490] sm:text-sm"
                  >
                    {isLast ? 'Done' : 'Next'}
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </AppTourContext.Provider>
  )
}
