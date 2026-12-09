import { ArrowUpRight, ShieldAlert } from 'lucide-react'

/**
 * Prominent payment safety notice clarifying that Faculty dues must only
 * be paid on the official University of Africa Portal (my.uat.edu.ng).
 */
export default function DuesDisclaimer({ compact = false }: { compact?: boolean }) {
  return (
    <div
      role="note"
      aria-label="Official Faculty Dues Payment Disclaimer"
      className={`flex flex-col gap-3 rounded-2xl border-2 border-signal/35 bg-card p-4 shadow-card sm:flex-row sm:items-center sm:justify-between ${
        compact ? 'sm:p-4' : 'sm:p-5'
      }`}
    >
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-signal/15 text-signal">
          <ShieldAlert size={20} aria-hidden />
        </span>
        <div>
          <p className="text-sm font-bold text-signal sm:text-base">
            Official Disclaimer: Pay Faculty Dues ONLY on the University Portal
          </p>
          <p className="mt-0.5 text-xs leading-relaxed text-fg-muted sm:text-sm">
            Students should pay their Faculty Dues exclusively through the University of Africa student portal (
            <span className="font-semibold text-fg">my.uat.edu.ng</span>). Never pay Faculty dues to any private bank account or agent.
          </p>
        </div>
      </div>

      <a
        href="https://my.uat.edu.ng"
        target="_blank"
        rel="noreferrer"
        className="btn-outline shrink-0 px-4 py-2 text-xs sm:text-sm"
      >
        University Portal
        <ArrowUpRight size={14} aria-hidden />
      </a>
    </div>
  )
}
