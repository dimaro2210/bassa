import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ArrowRight, BookOpen, ChevronLeft, ChevronRight, Info, LogIn, Megaphone, Pause, Play, ShieldAlert } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ICON } from '../../lib/icons'
import { useAuth } from '../../lib/useAuth'
import { useDataSaver } from '../../lib/storage'
import { FloatingElement } from '../ui/ScrollMotion'

interface HeroSlide {
  id: string
  eyebrow: string
  headingLine1: string
  headingLine2: string
  body: string
}

const heroSlides: HeroSlide[] = [
  {
    id: 'hub',
    eyebrow: 'BASSA · Faculty of Basic & Applied Sciences',
    headingLine1: 'Your Faculty Hub.',
    headingLine2: 'One Trusted Place.',
    body: 'Everything you need as a student of the Faculty of Basic & Applied Sciences, University of Africa, Toru-Orua — in one place.',
  },
  {
    id: 'guides',
    eyebrow: 'Student Hub · Portal Mastery',
    headingLine1: 'Register Fast.',
    headingLine2: 'Zero Confusion.',
    body: 'Download portal slides, watch video walkthroughs, pay Faculty dues only on the UAT portal, and prepare for IT Defense.',
  },
  {
    id: 'voice',
    eyebrow: 'Student Voice · Campus Support',
    headingLine1: 'Speak Up Clearly.',
    headingLine2: 'Track Every Reply.',
    body: 'Send ideas, suggestions, or complaints privately and follow progress anytime with your personal tracking ID.',
  },
  {
    id: 'safety',
    eyebrow: 'Safety Alert · Student Protection',
    headingLine1: 'Feel Threatened?',
    headingLine2: 'Speak Up Safely.',
    body: 'Confidentially report physical or cyber bullying, extortion, or lecturer harassment with anonymous tracking.',
  },
]

const ctaLinks = [
  {
    to: '/start',
    label: 'Student Hub',
    description: 'Downloads, portal slides, videos & IT defense',
    icon: ArrowRight,
    primary: true,
  },
  {
    to: '/tutorials',
    label: 'Portal Guides',
    description: 'Step-by-step registration help',
    icon: BookOpen,
    primary: false,
  },
  {
    to: '/voice',
    label: 'Student Voice',
    description: 'Share ideas and complaints',
    icon: Megaphone,
    primary: false,
  },
  {
    to: '/alert',
    label: 'Safety Alert',
    description: 'Report bullying, threats, or harassment',
    icon: ShieldAlert,
    primary: false,
  },
]

const guestCtaLinks = [
  {
    to: '/login',
    label: 'Log In / Register',
    description: 'Sign in with your UAT Matric Number to unlock the full hub',
    icon: LogIn,
    primary: true,
  },
  {
    to: '/publications',
    label: 'Public Information',
    description: 'School circulars, digital bills & event flyers',
    icon: Megaphone,
    primary: false,
  },
  {
    to: '/about',
    label: 'About the Faculty',
    description: 'Overview, Dean’s message & official Faculty channels',
    icon: Info,
    primary: false,
  },
  {
    to: '/alert',
    label: 'Safety Alert',
    description: 'Report bullying, threats, or lecturer harassment confidentially',
    icon: ShieldAlert,
    primary: false,
  },
]

/**
 * Full-viewport hero: auto-looping video background (muted, no controls),
 * sliding text carousel on the left, and CTA stack on the right.
 */
export default function HeroSection() {
  const { me } = useAuth()
  const prefersReduced = useReducedMotion()
  const [index, setIndex] = useState(0)
  const [direction, setDirection] = useState(1)
  const [paused, setPaused] = useState(false)
  // The clip is 4 MB, so skip the download when data or motion should be saved.
  const [dataSaver] = useDataSaver()
  const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData
  const showVideo = !dataSaver && !saveData && !prefersReduced
  const activeCtas = me?.authenticated ? ctaLinks : guestCtaLinks

  useEffect(() => {
    if (prefersReduced || paused) return
    const timer = window.setInterval(() => {
      setDirection(1)
      setIndex((prev) => (prev + 1) % heroSlides.length)
    }, 5000)
    return () => window.clearInterval(timer)
  }, [prefersReduced, paused])

  function goTo(next: number) {
    const wrapped = (next + heroSlides.length) % heroSlides.length
    setDirection(next >= index ? 1 : -1)
    setIndex(wrapped)
  }

  const activeSlide = heroSlides[index]

  return (
    <section
      aria-label="Welcome to BASSA"
      className="relative flex min-h-[calc(100svh-6.5rem)] w-full items-center overflow-hidden rounded-[28px] border border-line bg-brand-strong shadow-card sm:min-h-[calc(100svh-7.5rem)] sm:rounded-[36px]"
    >
      {/* Background video */}
      {showVideo && <video
        className="decorative-img absolute inset-0 h-full w-full object-cover"
        src="/videos/bassa-hero.mp4"
        autoPlay
        muted
        loop
        playsInline
        disablePictureInPicture
        aria-hidden="true"
      />}

      {/* Dark diagonal overlay + right-side legibility vignette */}
      <div className="hero-overlay absolute inset-0 z-[1]" />
      <div className="hero-vignette absolute inset-0 z-[1]" />

      {/* Content: two-column on md+, stacked on mobile */}
      <div className="relative z-[2] mx-auto flex w-full max-w-[1200px] flex-col gap-8 px-5 py-16 sm:px-6 sm:py-20 md:flex-row md:items-center md:justify-between md:gap-16 lg:px-12">
        {/* LEFT — BASSA branding + sliding text carousel */}
        <div className="flex flex-col items-start gap-5 text-white md:w-[48%]">
          <div className="flex items-center gap-4">
            <img
              src="/images/bassa-logo.webp?v=xmas"
              alt="BASSA seal"
              width={72}
              height={72}
              className="h-16 w-16 rounded-2xl bg-white object-contain p-1 shadow-float sm:h-20 sm:w-20"
            />
            <span className="text-3xl font-extrabold tracking-wide drop-shadow sm:text-4xl">
              BASSA
            </span>
          </div>

          {/* Sliding text viewport */}
          <div
            className="relative min-h-[210px] w-full overflow-hidden sm:min-h-[225px]"
            aria-roledescription="carousel"
            aria-label="BASSA highlights"
          >
            <AnimatePresence mode="wait" custom={direction}>
              <motion.div
                key={activeSlide.id}
                custom={direction}
                initial={prefersReduced ? { opacity: 0 } : { opacity: 0, x: direction * 48 }}
                animate={{ opacity: 1, x: 0 }}
                exit={prefersReduced ? { opacity: 0 } : { opacity: 0, x: direction * -48 }}
                transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
                className="flex flex-col items-start gap-3"
              >
                <span className="glass-clear rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wider text-white">
                  {activeSlide.eyebrow}
                </span>

                <h1 className="text-[clamp(1.75rem,1.1rem+2.6vw,3.25rem)] font-bold leading-[1.15] text-balance text-shadow-hero">
                  {activeSlide.headingLine1}
                  <br />
                  {activeSlide.headingLine2}
                </h1>

                <p className="max-w-md text-base leading-relaxed text-white/90 text-shadow-hero-sm sm:text-lg">
                  {activeSlide.body}
                </p>
              </motion.div>
            </AnimatePresence>
          </div>

          <p className="text-sm font-semibold uppercase tracking-widest text-white/75">
            Knowledge · Research · Service
          </p>

          {/* Carousel controls */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => goTo(index - 1)}
              aria-label="Previous highlight"
              className="flex h-11 w-11 items-center justify-center glass-clear rounded-full text-white transition-transform active:scale-95"
            >
              <ChevronLeft size={ICON.md} aria-hidden />
            </button>

            <div className="flex items-center gap-1.5 px-1" role="tablist" aria-label="Select hero slide">
              {heroSlides.map((slide, slideIndex) => (
                <button
                  key={slide.id}
                  type="button"
                  role="tab"
                  aria-selected={slideIndex === index}
                  aria-label={`Slide ${slideIndex + 1}: ${slide.headingLine1}`}
                  onClick={() => goTo(slideIndex)}
                  className="flex min-h-11 min-w-7 items-center justify-center px-1"
                >
                  <span
                    className={`block h-2 rounded-full transition-all duration-300 ${
                      slideIndex === index ? 'w-7 bg-white' : 'w-2 bg-white/45 hover:bg-white/75'
                    }`}
                  />
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => goTo(index + 1)}
              aria-label="Next highlight"
              className="flex h-11 w-11 items-center justify-center glass-clear rounded-full text-white transition-transform active:scale-95"
            >
              <ChevronRight size={ICON.md} aria-hidden />
            </button>

            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              aria-label={paused ? 'Play text carousel' : 'Pause text carousel'}
              aria-pressed={paused}
              className="flex h-11 w-11 items-center justify-center glass-clear rounded-full text-white transition-transform active:scale-95"
            >
              {paused ? <Play size={ICON.sm} aria-hidden /> : <Pause size={ICON.sm} aria-hidden />}
            </button>
          </div>
        </div>

        {/* RIGHT — floating glassmorphic CTA stack */}
        <FloatingElement amplitude={14} className="flex w-full flex-col gap-3 md:w-[46%]">
          <div data-tour="hero-cta" className="flex flex-col gap-3">
          {activeCtas.map(({ to, label, description, icon: Icon, primary }) =>
            primary ? (
              <Link
                key={to}
                to={to}
                className="btn-maroon flex items-center justify-between gap-4 rounded-2xl px-5 py-4 text-left sm:px-6 text-base shadow-cta sm:text-lg"
              >
                <span className="flex min-w-0 flex-col">
                  <span className="font-bold">{label}</span>
                  <span className="text-sm font-normal text-white/90">{description}</span>
                </span>
                <Icon size={ICON.lg} aria-hidden className="shrink-0 opacity-85" />
              </Link>
            ) : (
              <Link
                key={to}
                to={to}
                className="group flex items-center justify-between gap-4 glass-clear rounded-2xl px-5 py-3.5 text-white transition-transform duration-200 hover:scale-[1.02] active:scale-[0.99] sm:px-6"
              >
                <span className="flex min-w-0 flex-col">
                  <span className="font-semibold">{label}</span>
                  <span className="text-sm text-white/90">{description}</span>
                </span>
                <Icon
                  size={ICON.md}
                  aria-hidden
                  className="shrink-0 opacity-75 transition-transform duration-200 group-hover:translate-x-1 group-hover:opacity-100"
                />
              </Link>
            ),
          )}
          </div>
        </FloatingElement>
      </div>

      {/* Scroll hint */}
      <div aria-hidden className="absolute bottom-4 left-1/2 z-[2] hidden -translate-x-1/2 animate-bounce sm:block">
        <div className="h-8 w-5 rounded-full border-2 border-white/50 p-1">
          <div className="mx-auto h-2 w-1 rounded-full bg-white/70" />
        </div>
      </div>
    </section>
  )
}
