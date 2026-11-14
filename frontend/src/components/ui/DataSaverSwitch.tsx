import { useDataSaver } from '../../lib/storage'

interface DataSaverSwitchProps {
  className?: string
}

/**
 * Labelled on/off switch for data saver mode. Hides decorative photos to
 * save mobile data. Shown on brand surfaces (menu, footer) with white text.
 */
export default function DataSaverSwitch({ className = '' }: DataSaverSwitchProps) {
  const [on, setOn] = useDataSaver()
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => setOn(!on)}
      className={`flex min-h-11 w-full items-center justify-between gap-4 rounded-xl px-4 text-left text-white transition-colors hover:bg-white/15 active:bg-white/20 ${className}`}
    >
      <span>
        <span className="block font-semibold">Data Saver</span>
        <span className="block text-sm text-white/90">Hide photos to use less mobile data</span>
      </span>
      <span
        aria-hidden
        className={`relative h-7 w-12 shrink-0 rounded-full border-2 border-white transition-colors duration-200 ${
          on ? 'bg-white' : 'bg-transparent'
        }`}
      >
        <span
          className={`absolute top-0.5 h-5 w-5 rounded-full transition-[left,background-color] duration-200 ${
            on ? 'left-[1.375rem] bg-uat-blue' : 'left-0.5 bg-white'
          }`}
        />
      </span>
    </button>
  )
}
