import { motion, useInView, useReducedMotion, useScroll, useTransform } from 'framer-motion'
import type { ReactNode } from 'react'
import { useEffect, useRef, useState } from 'react'

/** Fades a section in once, the first time it scrolls into view. */
export function ScrollSection({
  children,
  className = '',
}: {
  children: ReactNode
  className?: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  const seen = useInView(ref, { once: true, margin: '0px 0px -6% 0px' })
  const prefersReduced = useReducedMotion()
  return (
    <div ref={ref} className={`${prefersReduced ? '' : `reveal ${seen ? 'is-in' : ''}`} ${className}`}>
      {children}
    </div>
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

  const count = prefersReduced ? text.length : shownCount

  // The untyped rest is laid out but invisible, so nothing below it moves.
  return (
    <span ref={ref} className={className}>
      <span className="sr-only">{text}</span>
      <span aria-hidden>
        {text.slice(0, count)}
        <span className="opacity-0">{text.slice(count)}</span>
      </span>
    </span>
  )
}
