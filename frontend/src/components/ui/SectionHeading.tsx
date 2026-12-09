import { TypewriterText } from './ScrollMotion'

interface SectionHeadingProps {
  title: string
  subtitle?: string
  align?: 'center' | 'left'
  tone?: 'default' | 'inverse'
  id?: string
  autoWrite?: boolean
}

/** UAT section title: maroon heading with auto-write motion, or crisp white on photo backdrops. */
export default function SectionHeading({
  title,
  subtitle,
  align = 'center',
  tone = 'default',
  id,
  autoWrite = true,
}: SectionHeadingProps) {
  const centered = align === 'center'
  const inverse = tone === 'inverse'
  return (
    <div className={`mb-8 sm:mb-12 ${centered ? 'text-center' : ''}`}>
      <h2
        id={id}
        className={`text-3xl font-bold sm:text-[2.8rem] sm:leading-tight ${
          inverse ? 'text-white text-shadow-hero-sm' : 'text-heading'
        }`}
      >
        {autoWrite ? <TypewriterText text={title} /> : title}
      </h2>
      {subtitle && (
        <p
          className={`mt-3 text-lg sm:text-xl ${
            inverse ? 'text-white/85' : 'text-fg-muted'
          } ${centered ? 'mx-auto max-w-2xl' : ''}`}
        >
          {subtitle}
        </p>
      )}
    </div>
  )
}
