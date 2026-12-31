import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { useStoredState } from '../../lib/storage'

const SHOW_MS = 1100

/** Short welcome, shown once per visit. Tap anywhere to skip it. */
export default function GreetingPreloader() {
  const [greeted, setGreeted] = useStoredState('bassa:greeted', false, 'session')
  const reduced = useReducedMotion()
  const [open, setOpen] = useState(!greeted && !reduced)

  useEffect(() => {
    if (!open) return
    setGreeted(true)
    const timer = window.setTimeout(() => setOpen(false), SHOW_MS)
    return () => window.clearTimeout(timer)
  }, [open, setGreeted])

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="status"
          aria-label="Loading BASSA Hub"
          onClick={() => setOpen(false)}
          exit={{ opacity: 0, scale: 1.03 }}
          transition={{ duration: 0.35, ease: [0.32, 0.72, 0, 1] }}
          className="fixed inset-0 z-[11000] flex flex-col items-center justify-center gap-4 bg-canvas px-6 text-center"
        >
          <motion.img
            src="/images/bassa-logo.webp?v=xmas"
            alt=""
            width={112}
            height={112}
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, ease: [0.32, 0.72, 0, 1] }}
            className="h-24 w-24 rounded-2xl bg-white object-contain p-1.5 shadow-card sm:h-28 sm:w-28"
          />
          <motion.p
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15, duration: 0.45, ease: [0.32, 0.72, 0, 1] }}
            className="max-w-sm text-lg font-semibold text-fg sm:text-xl"
          >
            Faculty of Basic and Applied Sciences
          </motion.p>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
