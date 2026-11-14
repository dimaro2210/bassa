import type { LucideIcon } from 'lucide-react'
import { ArrowRight, BookOpen, Building2, CheckCircle2, Circle, Megaphone, ShieldAlert, UserRound } from 'lucide-react'
import { Link } from 'react-router-dom'
import PageHero from '../components/ui/PageHero'
import { useStoredState } from '../lib/storage'
import { ICON } from '../lib/icons'

interface Step {
  id: string
  title: string
  text: string
  to: string
  action: string
  icon: LucideIcon
}

const steps: Step[] = [
  {
    id: 'faculty',
    title: 'Know Your Faculty',
    text: 'Learn how the Faculty is organised and which department you belong to.',
    to: '/about',
    action: 'About the Faculty',
    icon: Building2,
  },
  {
    id: 'leaders',
    title: 'Meet Your Leaders',
    text: 'See who represents you in BASSA this session and how to reach them.',
    to: '/leadership/students',
    action: 'Student Leaders',
    icon: UserRound,
  },
  {
    id: 'portal',
    title: 'Register on the Portal',
    text: 'Follow the guide to complete course registration on the university portal.',
    to: '/tutorials',
    action: 'Portal Guides',
    icon: BookOpen,
  },
  {
    id: 'scams',
    title: 'Avoid Scams',
    text: 'Know the official fees and payment channels. Never pay money to a person.',
    to: '/scams',
    action: 'Scam Alert',
    icon: ShieldAlert,
  },
  {
    id: 'voice',
    title: 'Know How to Complain',
    text: 'Use Student Voice to send a complaint or idea and track the response.',
    to: '/voice',
    action: 'Student Voice',
    icon: Megaphone,
  },
]

export default function StartHere() {
  const [done, setDone] = useStoredState<string[]>('bassa:start-progress', [])
  const completed = steps.filter((step) => done.includes(step.id)).length
  const percent = Math.round((completed / steps.length) * 100)

  function toggle(id: string) {
    setDone(done.includes(id) ? done.filter((item) => item !== id) : [...done, id])
  }

  return (
    <>
      <PageHero
        title="Start Here"
        subtitle="Five steps for your first week in the Faculty of Basic and Applied Sciences."
        image="/images/campus.webp"
        crumbs={[{ label: 'Start Here' }]}
      />

      <section className="mx-auto max-w-3xl px-4 py-12 sm:py-16">
        <div className="card mb-8 p-6">
          <div className="mb-3 flex items-baseline justify-between">
            <p className="font-semibold">Your progress</p>
            <p className="text-sm font-semibold text-success" aria-live="polite">
              {completed} of {steps.length} done
            </p>
          </div>
          <div
            className="h-3 overflow-hidden rounded-full bg-line"
            role="progressbar"
            aria-valuenow={percent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Checklist progress"
          >
            <div className="h-full rounded-full bg-brand-strong transition-all duration-500" style={{ width: `${percent}%` }} />
          </div>
          {completed === steps.length && (
            <p className="mt-4 font-semibold text-success">
              Well done. You are ready for your first week.
            </p>
          )}
          <p className="mt-3 text-sm text-fg-muted">Your progress is saved on this device only.</p>
        </div>

        <ol className="space-y-4">
          {steps.map((step, index) => {
            const isDone = done.includes(step.id)
            return (
              <li key={step.id} className={`card flex gap-4 p-5 sm:p-6 ${isDone ? 'ring-2 ring-success' : ''}`}>
                <span className="icon-disc h-14 w-14">
                  <step.icon size={ICON.lg} aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-fg-muted">Step {index + 1}</p>
                  <h2 className="text-xl font-bold text-success">{step.title}</h2>
                  <p className="mt-1 text-fg-muted">{step.text}</p>
                  <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2">
                    <Link to={step.to} className="link-underline">
                      {step.action} <ArrowRight size={ICON.sm} aria-hidden />
                    </Link>
                    <button
                      type="button"
                      onClick={() => toggle(step.id)}
                      aria-pressed={isDone}
                      className={`inline-flex min-h-11 items-center gap-2 font-semibold ${
                        isDone ? 'text-success' : 'text-fg-muted hover:text-link'
                      }`}
                    >
                      {isDone ? (
                        <CheckCircle2 size={ICON.lg} className="text-success" aria-hidden />
                      ) : (
                        <Circle size={ICON.lg} aria-hidden />
                      )}
                      {isDone ? 'Done' : 'Mark as Done'}
                    </button>
                  </div>
                </div>
              </li>
            )
          })}
        </ol>
      </section>
    </>
  )
}
