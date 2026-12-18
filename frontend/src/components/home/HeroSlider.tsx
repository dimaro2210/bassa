import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ICON } from '../../lib/icons'

interface Slide {
  image: string
  title: string
  text: string
  cta: { to: string; label: string }
}

// Photos come from the University of Africa portal homepage.
const slides: Slide[] = [
  {
    image: '/images/student-hub.webp',
    title: 'Welcome to Bassa',
    text: 'One trusted place for everything in the Faculty of Basic and Applied Sciences.',
    cta: { to: '/start', label: 'Start Here' },
  },
  {
    image: '/images/science-lab.webp',
    title: 'Knowledge, Research & Service',
    text: 'Meet your departments, your lecturers and the leaders who serve you.',
    cta: { to: '/departments', label: 'Explore Departments' },
  },
  {
    image: '/images/safety-support.webp',
    title: 'Feel Threatened? Speak Up Safely',
    text: 'Confidential reporting for physical or cyber bullying, extortion, and lecturer harassment.',
    cta: { to: '/alert', label: 'Open Safety Alert' },
  },
  {
    image: '/images/student-voice.webp',
    title: 'Your Voice Matters',
    text: 'Share an idea or a complaint and track the response with your own ID.',
    cta: { to: '/voice', label: 'Open Student Voice' },
  },
]

const AUTOPLAY_MS = 7000
const SWIPE_PX = 50

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * Full-width photo slider in the style of the UAT portal homepage.
 * Auto-advances every 7 seconds, pauses on hover or focus, has a visible
 * pause button (WCAG 2.2.2), supports swipe, and never auto-plays when the
 * person has asked for reduced motion.
 */
export default function HeroSlider() {
  const [index, setIndex] = useState(0)
  const [stopped, setStopped] = useState(prefersReducedMotion)
  const [hovering, setHovering] = useState(false)
  const touchStart = useRef<number | null>(null)

  const go = useCallback((next: number) => {
    setIndex((next + slides.length) % slides.length)
  }, [])

  useEffect(() => {
    if (stopped || hovering) return
    const timer = window.setTimeout(() => go(index + 1), AUTOPLAY_MS)
    return () => window.clearTimeout(timer)
  }, [index, stopped, hovering, go])

  const roundControl =
    'flex items-center justify-center rounded-full bg-white/30 text-white backdrop-blur-sm transition-colors duration-150 hover:bg-white/50 active:bg-white/60'

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Highlights"
      className="relative h-[27.5rem] overflow-hidden bg-brand-strong sm:h-[31.25rem]"
      onMouseEnter={() => setHovering(true)}
      onMouseLeave={() => setHovering(false)}
      onFocus={() => setHovering(true)}
      onBlur={() => setHovering(false)}
      onTouchStart={(event) => {
        touchStart.current = event.touches[0]?.clientX ?? null
      }}
      onTouchEnd={(event) => {
        const start = touchStart.current
        const end = event.changedTouches[0]?.clientX
        touchStart.current = null
        if (start === null || end === undefined) return
        if (start - end > SWIPE_PX) go(index + 1)
        else if (end - start > SWIPE_PX) go(index - 1)
      }}
    >
      <div
        className="flex h-full transition-transform duration-700 ease-(--ease-standard)"
        style={{ transform: `translateX(-${index * 100}%)` }}
      >
        {slides.map((slide, slideIndex) => (
          <div
            key={slide.title}
            role="group"
            aria-roledescription="slide"
            aria-label={`${slideIndex + 1} of ${slides.length}: ${slide.title}`}
            aria-hidden={slideIndex !== index}
            className="relative flex h-full min-w-full items-center justify-center"
          >
            <img
              src={slide.image}
              alt=""
              className="decorative-img absolute inset-0 h-full w-full object-cover"
              loading={slideIndex === 0 ? 'eager' : 'lazy'}
              fetchPriority={slideIndex === 0 ? 'high' : 'auto'}
            />
            <div className="hero-overlay absolute inset-0 z-[1]" />
            {slideIndex === index && (
              <div className="relative z-[2] max-w-[1000px] animate-slide-up px-6 pb-16 text-center text-white sm:px-20">
                <h2 className="mb-4 text-[2.125rem] font-bold leading-[1.15] text-balance text-shadow-hero sm:mb-6 sm:text-6xl">
                  {slide.title}
                </h2>
                <p className="mb-8 text-lg leading-relaxed text-pretty text-shadow-hero-sm sm:mb-10 sm:text-2xl">
                  {slide.text}
                </p>
                <Link to={slide.cta.to} className="btn-white sm:px-12 sm:py-4 sm:text-lg">
                  {slide.cta.label}
                </Link>
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="pointer-events-none absolute inset-x-0 top-1/2 z-[3] hidden -translate-y-1/2 justify-between px-4 sm:flex lg:px-8">
        <button
          type="button"
          className={`${roundControl} pointer-events-auto h-12 w-12 lg:h-[3.75rem] lg:w-[3.75rem]`}
          onClick={() => go(index - 1)}
          aria-label="Previous slide"
        >
          <ChevronLeft size={ICON.xl} aria-hidden />
        </button>
        <button
          type="button"
          className={`${roundControl} pointer-events-auto h-12 w-12 lg:h-[3.75rem] lg:w-[3.75rem]`}
          onClick={() => go(index + 1)}
          aria-label="Next slide"
        >
          <ChevronRight size={ICON.xl} aria-hidden />
        </button>
      </div>

      <div className="absolute inset-x-0 bottom-10 z-[3] flex items-center justify-center gap-1 sm:bottom-12">
        <button
          type="button"
          onClick={() => setStopped(!stopped)}
          className={`${roundControl} mr-2 h-11 w-11`}
          aria-label={stopped ? 'Play slideshow' : 'Pause slideshow'}
        >
          {stopped ? <Play size={ICON.md} aria-hidden /> : <Pause size={ICON.md} aria-hidden />}
        </button>
        {slides.map((slide, dotIndex) => (
          <button
            key={slide.title}
            type="button"
            onClick={() => go(dotIndex)}
            aria-label={`Show slide ${dotIndex + 1}: ${slide.title}`}
            aria-current={dotIndex === index}
            className="flex h-11 w-11 items-center justify-center"
          >
            <span
              className={`block h-3.5 w-3.5 rounded-full transition-[transform,background-color] duration-200 ${
                dotIndex === index ? 'scale-125 bg-white shadow-glow' : 'bg-white/50'
              }`}
            />
          </button>
        ))}
      </div>
    </section>
  )
}
