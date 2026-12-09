import { motion, useInView, useReducedMotion, useScroll, useTransform } from 'framer-motion'
import type { ReactNode } from 'react'
import { useEffect, useRef, useState } from 'react'

/**
 * Scroll-linked section transition: incoming sections fade and lift in cleanly
 * while outgoing sections fade down as the reader scrolls through the site.
 */
export function ScrollSection({
  children,
  className = '',
}: {
  children: ReactNode
  className?: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  const prefersReduced = useReducedMotion()
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start end', 'end start'],
  })

  const opacity = useTransform(scrollYProgress, [0, 0.18, 0.82, 1], [0.15, 1, 1, 0.15])
  const y = useTransform(scrollYProgress, [0, 0.18, 0.82, 1], [32, 0, 0, -24])
  const scale = useTransform(scrollYProgress, [0, 0.18, 0.82, 1], [0.97, 1, 1, 0.97])

  if (prefersReduced) {
    return <div className={className}>{children}</div>
  }

  return (
    <motion.div
      ref={ref}
      style={{ opacity, y, scale }}
      className={`will-change-transform ${className}`}
    >
      {children}
    </motion.div>
  )
}

/**
 * Hero-top wrapper: stays crisp 100% opacity at scroll top, then fades off as you scroll past it.
 */
export function ScrollOutHero({
  children,
  className = '',
}: {
  children: ReactNode
  className?: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  const prefersReduced = useReducedMotion()
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start start', 'end start'],
  })

  const opacity = useTransform(scrollYProgress, [0, 0.65, 1], [1, 0.85, 0.15])
  const scale = useTransform(scrollYProgress, [0, 1], [1, 0.96])

  if (prefersReduced) {
    return <div className={className}>{children}</div>
  }

  return (
    <motion.div ref={ref} style={{ opacity, scale }} className={`will-change-transform ${className}`}>
      {children}
    </motion.div>
  )
}

/**
 * Subtle vertical scroll parallax for floating callouts, text badges, and cards.
 */
export function FloatingElement({
  children,
  amplitude = 14,
  className = '',
}: {
  children: ReactNode
  amplitude?: number
  className?: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  const prefersReduced = useReducedMotion()
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start end', 'end start'],
  })
  const y = useTransform(scrollYProgress, [0, 1], [amplitude, -amplitude])

  if (prefersReduced) {
    return <div className={className}>{children}</div>
  }

  return (
    <motion.div ref={ref} style={{ y }} className={`will-change-transform ${className}`}>
      {children}
    </motion.div>
  )
}

/**
 * Auto-writing typewriter text triggered once when scrolled into view.
 */
export function TypewriterText({
  text,
  speedMs = 24,
  className = '',
}: {
  text: string
  speedMs?: number
  className?: string
}) {
  const ref = useRef<HTMLSpanElement>(null)
  const inView = useInView(ref, { once: true, amount: 0.25 })
  const prefersReduced = useReducedMotion()
  const [shownCount, setShownCount] = useState(0)

  useEffect(() => {
    if (!inView || prefersReduced) return
    if (shownCount >= text.length) return
    const timer = window.setTimeout(() => {
      setShownCount((c) => Math.min(c + 1, text.length))
    }, speedMs)
    return () => window.clearTimeout(timer)
  }, [inView, prefersReduced, shownCount, speedMs, text.length])

  const displayed = prefersReduced ? text : inView ? text.slice(0, shownCount) : ''
  const typing = !prefersReduced && inView && shownCount < text.length

  return (
    <span ref={ref} className={className} aria-label={text}>
      <span aria-hidden>{displayed || (inView ? '' : '\u00A0')}</span>
      {typing && (
        <span
          aria-hidden
          className="ml-0.5 inline-block h-[0.9em] w-[2.5px] animate-pulse rounded-full bg-current align-middle opacity-75"
        />
      )}
    </span>
  )
}
