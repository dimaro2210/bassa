import { ArrowRight, BookOpen, Megaphone, ShieldAlert } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ICON } from '../../lib/icons'

const ctaLinks = [
  {
    to: '/start',
    label: 'Start Here',
    description: 'New student? Begin your first week',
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
    to: '/scams',
    label: 'Scam Alert',
    description: 'Know the official fees',
    icon: ShieldAlert,
    primary: false,
  },
]

/**
 * Full-viewport hero: auto-looping video background (muted, no controls),
 * BASSA branding on the left, short copy + CTA stack on the right.
 * Falls back to the brand-strong green surface when the video cannot load.
 */
export default function HeroSection() {
  return (
    <section
      aria-label="Welcome to BASSA"
      className="relative flex h-[100svh] min-h-[600px] w-full items-center overflow-hidden bg-brand-strong"
    >
      {/* Background video */}
      <video
        className="decorative-img absolute inset-0 h-full w-full object-cover"
        src="/videos/bassa-hero.mp4"
        autoPlay
        muted
        loop
        playsInline
        disablePictureInPicture
        aria-hidden="true"
      />

      {/* Dark diagonal overlay */}
      <div className="hero-overlay absolute inset-0 z-[1]" />

      {/* Gradient vignette: stronger on right for text legibility */}
      <div
        className="absolute inset-0 z-[1]"
        style={{
          background:
            'linear-gradient(to right, rgba(0,0,0,0.25) 0%, rgba(0,0,0,0.55) 60%, rgba(0,0,0,0.75) 100%)',
        }}
      />

      {/* Content: two-column on md+, stacked on mobile */}
      <div className="relative z-[2] mx-auto flex w-full max-w-[1200px] flex-col gap-10 px-6 py-16 md:flex-row md:items-center md:justify-between md:gap-16 lg:px-12">

        {/* LEFT — branding */}
        <div className="flex flex-col items-start gap-4 text-white md:max-w-[44%]">
          <div className="flex items-center gap-4">
            <img
              src="/images/bassa-logo.webp"
              alt="BASSA seal"
              width={72}
              height={72}
              className="h-16 w-16 rounded-2xl bg-white object-contain p-1 shadow-float sm:h-20 sm:w-20"
            />
            <span className="text-3xl font-extrabold tracking-wide drop-shadow sm:text-4xl">
              BASSA
            </span>
          </div>

          <h1 className="text-[2rem] font-bold leading-[1.15] text-balance text-shadow-hero sm:text-[2.6rem]">
            Your Faculty Hub.<br />
            One Trusted Place.
          </h1>

          <p className="max-w-sm text-base leading-relaxed text-white/85 text-shadow-hero-sm sm:text-lg">
            Everything you need as a student of the Faculty of Basic &amp;
            Applied Sciences, University of Africa, Toru-Orua — in one place.
          </p>

          <p className="text-sm font-semibold uppercase tracking-widest text-white/60">
            Knowledge · Research · Service
          </p>
        </div>

        {/* RIGHT — CTA stack */}
        <div className="flex w-full flex-col gap-3 md:max-w-[46%]">
          {ctaLinks.map(({ to, label, description, icon: Icon, primary }) =>
            primary ? (
              <Link
                key={to}
                to={to}
                className="btn-maroon flex items-center justify-between gap-4 rounded-2xl px-6 py-4 text-left text-base shadow-cta transition-transform duration-200 hover:-translate-y-0.5 sm:text-lg"
              >
                <span className="flex flex-col">
                  <span className="font-bold">{label}</span>
                  <span className="text-sm font-normal text-white/80">
                    {description}
                  </span>
                </span>
                <Icon size={ICON.lg} aria-hidden className="shrink-0 opacity-80" />
              </Link>
            ) : (
              <Link
                key={to}
                to={to}
                className="group flex items-center justify-between gap-4 rounded-2xl border border-white/30 bg-white/10 px-6 py-3.5 text-white backdrop-blur-sm transition-all duration-200 hover:border-white/60 hover:bg-white/20"
              >
                <span className="flex flex-col">
                  <span className="font-semibold">{label}</span>
                  <span className="text-sm text-white/70">{description}</span>
                </span>
                <Icon
                  size={ICON.md}
                  aria-hidden
                  className="shrink-0 opacity-60 transition-transform duration-200 group-hover:translate-x-1 group-hover:opacity-100"
                />
              </Link>
            ),
          )}
        </div>
      </div>

      {/* Scroll hint */}
      <div className="absolute bottom-6 left-1/2 z-[2] -translate-x-1/2 animate-bounce">
        <div className="h-8 w-5 rounded-full border-2 border-white/50 p-1">
          <div className="mx-auto h-2 w-1 rounded-full bg-white/70" />
        </div>
      </div>
    </section>
  )
}
