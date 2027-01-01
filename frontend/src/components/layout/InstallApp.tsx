import { useState } from 'react'
import type { ReactNode } from 'react'
import { askToInstall, thisDevice, useInstalled } from '../../lib/installApp'
import type { Device } from '../../lib/installApp'
import Sheet from '../publications/Sheet'

const STEPS: Record<Device, { steps: string[]; note: string }> = {
  apple: {
    steps: ['Tap the Share button in your browser.', 'Tap Add to Home Screen.', 'Tap Add.'],
    note: 'Can’t find it? Open this site in Safari and try again.',
  },
  android: {
    steps: ['Tap the three dots at the top right of your browser.', 'Tap Add to Home screen.', 'Tap Install.'],
    note: 'Can’t find it? Open this site in Chrome and try again.',
  },
  computer: {
    steps: ['Look at the right end of the address bar.', 'Click the install icon.', 'Click Install.'],
    note: 'Can’t find it? Open this site in Chrome or Edge and try again.',
  },
}

/**
 * Puts the site on the home screen. Opens the browser's own install box, or shows
 * the steps where there is none, as on iPhones. `install` is null once installed.
 */
export default function InstallApp({ children }: { children: (install: (() => void) | null) => ReactNode }) {
  const installed = useInstalled()
  const [showSteps, setShowSteps] = useState(false)
  const { steps, note } = STEPS[thisDevice()]

  async function install() {
    if (!(await askToInstall())) setShowSteps(true)
  }

  return (
    <>
      {children(installed ? null : () => void install())}
      {showSteps && (
        <Sheet title="Install app" onClose={() => setShowSteps(false)}>
          <div className="overflow-y-auto p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
            <ol className="space-y-4">
              {steps.map((step, index) => (
                <li key={step} className="flex items-center gap-3 font-semibold text-fg">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-uat-blue text-white" aria-hidden>
                    {index + 1}
                  </span>
                  {step}
                </li>
              ))}
            </ol>
            <p className="mt-5 text-sm text-fg-muted">{note}</p>
          </div>
        </Sheet>
      )}
    </>
  )
}
