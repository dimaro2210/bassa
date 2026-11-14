interface AvatarProps {
  name: string
  photoUrl: string | null
  size?: 'md' | 'lg'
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
export default function Avatar({ name, photoUrl, size = 'md' }: AvatarProps) {
  const box = size === 'lg' ? 'h-28 w-28 text-3xl' : 'h-16 w-16 text-xl'
  if (photoUrl) {
    return (
      <img
        src={photoUrl}
        alt={`Photo of ${name}`}
        className={`${box} shrink-0 rounded-full object-cover`}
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
