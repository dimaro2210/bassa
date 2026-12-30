import { useCallback, useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { AnimatePresence, motion } from 'framer-motion'

export interface Greeting {
  text: string
  language: string
  logoSrc?: string
  logoAlt?: string
}

interface DynamicTextProps {
  onComplete?: () => void
  greetingList?: Greeting[]
  intervalMs?: number
}

const defaultGreetings: Greeting[] = [
  {
    text: 'BASSA',
    language: 'Logo',
    logoSrc: '/images/bassa-logo.webp?v=xmas',
    logoAlt: 'BASSA official seal',
  },
  { text: 'University of Africa, Toru-Orua', language: 'Institution' },
  { text: 'Faculty of Basic and Applied Sciences', language: 'Faculty' },
  { text: 'BASSA', language: 'Association' },
  { text: 'Welcome', language: 'English' },
]

function DynamicText({
  onComplete,
  greetingList,
  intervalMs = 1150,
}: DynamicTextProps) {
  const greetings =
    greetingList && greetingList.length > 0 ? greetingList : defaultGreetings

  const [currentIndex, setCurrentIndex] = useState(0)
  const completedRef = useRef(false)
  const isLast = currentIndex >= greetings.length - 1
  const current = greetings[currentIndex]

  useEffect(() => {
    if (completedRef.current) return

    const timer = window.setTimeout(() => {
      if (currentIndex < greetings.length - 1) {
        setCurrentIndex((prev) => prev + 1)
      } else {
        completedRef.current = true
        onComplete?.()
      }
    }, intervalMs)

    return () => window.clearTimeout(timer)
  }, [currentIndex, greetings.length, intervalMs, onComplete])

  const textVariants = {
    hidden: { y: 20, opacity: 0 },
    visible: { y: 0, opacity: 1 },
    exit: { y: -60, opacity: 0 },
  }

  return (
    <section
      className="flex min-h-40 w-full items-center justify-center p-4"
      aria-label="BASSA welcome preloader"
    >
      <div className="relative flex min-h-32 w-full max-w-xl items-center justify-center overflow-visible px-4">
        <AnimatePresence mode="wait">
          <motion.div
            key={currentIndex}
            className="flex flex-col items-center justify-center gap-3 text-center text-2xl font-semibold tracking-tight text-fg sm:text-3xl"
            aria-live="polite"
            initial={textVariants.hidden}
            animate={textVariants.visible}
            exit={isLast ? undefined : textVariants.exit}
            transition={{ duration: 0.42, ease: 'easeOut' }}
          >
            {current.logoSrc ? (
              <img
                src={current.logoSrc}
                alt={current.logoAlt ?? current.text}
                width={112}
                height={112}
                className="h-24 w-24 rounded-2xl bg-white object-contain p-1.5 shadow-card sm:h-28 sm:w-28"
              />
            ) : (
              <div className="flex items-center justify-center gap-3">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full bg-brand"
                  aria-hidden="true"
                />
                <span>{current.text}</span>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  )
}

export default function GreetingPreloader({
  greetings,
  intervalMs = 1150,
  fullPage = true,
}: {
  greetings?: Greeting[]
  intervalMs?: number
  fullPage?: boolean
}) {
  const overlayRef = useRef<HTMLDivElement | null>(null)
  const closingRef = useRef(false)
  const [done, setDone] = useState(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
  })

  useEffect(() => {
    const overlay = overlayRef.current
    if (!overlay || done) return

    gsap.set(overlay, {
      y: 0,
      yPercent: 0,
      borderBottomLeftRadius: '0px',
      borderBottomRightRadius: '0px',
    })

    if (!fullPage) return

    gsap.set(overlay, { zIndex: 11000 })
    if (document.querySelector('#navbar')) {
      gsap.set('#navbar', { autoAlpha: 0, y: -30 })
    }
    if (document.querySelector('#main-content h1, #main-content h2')) {
      gsap.set('#main-content h1, #main-content h2', { autoAlpha: 0, y: 30 })
    }
    if (document.querySelector('#projectHeader')) {
      gsap.set('#projectHeader', { autoAlpha: 0, y: 20 })
    }
    if (document.querySelector('#hr')) {
      gsap.set('#hr', {
        autoAlpha: 0,
        scaleX: 0,
        width: '100%',
        transformOrigin: 'center center',
      })
    }
  }, [fullPage, done])

  const handleComplete = useCallback(() => {
    const overlay = overlayRef.current
    if (!overlay || closingRef.current) return
    closingRef.current = true

    const tl = gsap.timeline({
      defaults: { ease: 'power3.inOut', duration: 1.05 },
      onComplete: () => setDone(true),
    })

    tl.to(overlay, {
      yPercent: -115,
      borderBottomLeftRadius: '72px',
      borderBottomRightRadius: '72px',
      duration: 1.15,
    })

    if (!fullPage) return

    if (document.querySelector('#navbar')) {
      tl.to('#navbar', { y: 0, autoAlpha: 1, duration: 0.6 }, '-=0.6')
    }
    if (document.querySelector('#main-content h1, #main-content h2')) {
      tl.to(
        '#main-content h1, #main-content h2',
        { y: 0, autoAlpha: 1, stagger: 0.12, duration: 0.8 },
        '-=0.4',
      )
    }
    if (document.querySelector('#projectHeader')) {
      tl.to('#projectHeader', { y: 0, autoAlpha: 1, duration: 0.6 }, '-=0.4')
    }
    if (document.querySelector('#hr')) {
      tl.to(
        '#hr',
        {
          scaleX: 1,
          autoAlpha: 1,
          duration: 0.8,
          transformOrigin: 'center center',
        },
        '-=0.4',
      )
    }
  }, [fullPage])

  if (done) return null

  return (
    <div
      ref={overlayRef}
      role="status"
      aria-label="Loading BASSA Hub"
      className={
        fullPage
          ? 'fixed inset-0 z-[11000] flex flex-col items-center justify-center overflow-hidden bg-canvas px-4 shadow-2xl'
          : 'absolute inset-0 z-20 flex flex-col items-center justify-center overflow-hidden bg-canvas px-4 shadow-2xl'
      }
    >
      <div className="w-full max-w-2xl text-center">
        <DynamicText
          onComplete={handleComplete}
          greetingList={greetings}
          intervalMs={intervalMs}
        />
      </div>
      <button
        type="button"
        onClick={handleComplete}
        className="mt-4 min-h-11 rounded-full px-4 py-2 text-sm font-medium text-fg-muted transition-colors hover:text-fg"
      >
        Skip
      </button>
    </div>
  )
}
