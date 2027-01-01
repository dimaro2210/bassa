import { photoSize } from '../../lib/photoSize'

/** How many photos share the square, and how each one is placed. */
const LAYOUTS: Record<number, { box: string; tile: (index: number) => string }> = {
  2: { box: 'grid-cols-2', tile: () => '' },
  3: { box: 'grid-cols-2 grid-rows-2', tile: (i) => (i === 0 ? 'row-span-2' : '') },
  4: { box: 'grid-cols-2 grid-rows-2', tile: () => '' },
  5: { box: 'grid-cols-6 grid-rows-2', tile: (i) => (i < 2 ? 'col-span-3' : 'col-span-2') },
  6: { box: 'grid-cols-3 grid-rows-2', tile: () => '' },
}

export const GRID_SIZES = [2, 3, 4, 5, 6]

/** Two or more photos in one square. Photos that do not fit become a "+3" on the last one. */
export default function PhotoGrid({
  images,
  grid,
  onOpen,
}: {
  images: string[]
  grid: number
  onOpen?: (index: number) => void
}) {
  const shown = Math.min(grid, images.length, 6)
  const layout = LAYOUTS[shown]
  const hidden = images.length - shown
  if (!layout) return null
  return (
    <div className={`grid aspect-square gap-0.5 ${layout.box}`}>
      {images.slice(0, shown).map((src, index) => {
        const more = hidden > 0 && index === shown - 1
        const inside = (
          <>
            <img src={photoSize(src, 800)} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
            {more && (
              <span className="absolute inset-0 flex items-center justify-center bg-black/55 text-3xl font-bold text-white">
                +{hidden}
              </span>
            )}
          </>
        )
        const look = `relative overflow-hidden bg-canvas ${layout.tile(index)}`
        return onOpen ? (
          <button
            key={src}
            type="button"
            onClick={() => onOpen(index)}
            aria-label={more ? `Open all ${images.length} photos` : `Open photo ${index + 1} of ${images.length}`}
            className={`${look} focus-visible:z-10`}
          >
            {inside}
          </button>
        ) : (
          <div key={src} className={look}>
            {inside}
          </div>
        )
      })}
    </div>
  )
}

/** A tiny drawing of a layout, for choosing one. */
export function GridIcon({ size }: { size: number }) {
  const layout = LAYOUTS[size]
  return (
    <span aria-hidden className={`grid h-7 w-7 gap-0.5 ${layout.box}`}>
      {Array.from({ length: size }, (_, index) => (
        <span key={index} className={`rounded-[2px] bg-current ${layout.tile(index)}`} />
      ))}
    </span>
  )
}
