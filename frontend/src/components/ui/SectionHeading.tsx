interface SectionHeadingProps {
  title: string
  subtitle?: string
  align?: 'center' | 'left'
  id?: string
}

/** UAT section title: maroon heading with a grey subtitle. */
export default function SectionHeading({ title, subtitle, align = 'center', id }: SectionHeadingProps) {
  const centered = align === 'center'
  return (
    <div className={`mb-8 sm:mb-12 ${centered ? 'text-center' : ''}`}>
      <h2 id={id} className="text-3xl font-bold text-heading sm:text-[2.8rem] sm:leading-tight">
        {title}
      </h2>
      {subtitle && (
        <p className={`mt-3 text-lg text-fg-muted sm:text-xl ${centered ? 'mx-auto max-w-2xl' : ''}`}>
          {subtitle}
        </p>
      )}
    </div>
  )
}
