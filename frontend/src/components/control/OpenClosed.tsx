export type Show = 'open' | 'closed'

/** Waiting, or already dealt with. */
export default function OpenClosed({ show, onShow, open, closed }: { show: Show; onShow: (show: Show) => void; open?: number; closed: string }) {
  return (
    <div className="flex gap-2">
      {(['open', 'closed'] as const).map((value) => (
        <button
          key={value}
          type="button"
          aria-pressed={show === value}
          onClick={() => onShow(value)}
          className={`min-h-11 rounded-full px-4 font-semibold ${show === value ? 'bg-brand-strong text-white' : 'bg-card text-fg-muted hover:text-fg'}`}
        >
          {value === 'open' ? `Waiting ${open ?? ''}` : closed}
        </button>
      ))}
    </div>
  )
}
