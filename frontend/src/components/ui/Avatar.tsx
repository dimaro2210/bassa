import { useState } from 'react'
import ImageLightbox from './ImageLightbox'

interface AvatarProps {
  name: string
  photoUrl: string | null
  size?: 'sm' | 'md' | 'lg' | 'profile'
  /** Allow clicking a portrait to magnify it in a full-screen lightbox (do not enable inside a button/Link). */
  zoomable?: boolean
  subtitle?: string
}

function initials(name: string): string {
  const words = name
    .replace(/^(Prof\.|Dr\.|Mr\.|Mrs\.|Ms\.|Miss)\s+/i, '')
    .split(/\s+/)
    .filter(Boolean)
  return words
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? '')
    .join('')
}

/**
 * Staff photo, shown only when the API returns one (consent recorded).
 * Otherwise a red-to-grey disc with initials, like the UAT icon circles.
 */
export default function Avatar({ name, photoUrl, size = 'md', zoomable = false, subtitle }: AvatarProps) {
  const [open, setOpen] = useState(false)
  const box = { sm: 'h-10 w-10 text-sm', md: 'h-16 w-16 text-xl', lg: 'h-28 w-28 text-3xl', profile: 'h-20 w-20 text-2xl sm:h-36 sm:w-36 sm:text-4xl' }[size]

  if (photoUrl) {
    if (zoomable) {
      return (
        <>
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label={`Magnify photo of ${name}`}
            className={`group relative ${box} shrink-0 cursor-pointer overflow-hidden rounded-full ring-2 ring-transparent transition-all hover:scale-105 hover:ring-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand`}
          >
            <img
              src={photoUrl}
              alt={`Photo of ${name}`}
              className="h-full w-full object-cover object-top"
              loading="lazy"
            />
          </button>
          <ImageLightbox
            src={open ? photoUrl : null}
            name={name}
            subtitle={subtitle}
            onClose={() => setOpen(false)}
          />
        </>
      )
    }

    return (
      <img
        src={photoUrl}
        alt={`Photo of ${name}`}
        className={`${box} shrink-0 rounded-full object-cover object-top`}
        loading="lazy"
      />
    )
  }
  return (
    <span className={`icon-disc ${box} font-bold`} aria-hidden>
      {initials(name)}
    </span>
  )
}
