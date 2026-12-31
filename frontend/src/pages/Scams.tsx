import {
  AlertTriangle,
  Check,
  CircleCheck,
  Copy,
  ExternalLink,
  Globe,
  Landmark,
  Lock,
  MessageSquareQuote,
  OctagonAlert,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  TriangleAlert,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import DuesDisclaimer from '../components/ui/DuesDisclaimer'
import PageHero from '../components/ui/PageHero'
import SectionHeading from '../components/ui/SectionHeading'
import ShareButton from '../components/ui/ShareButton'
import { EmptyState, ErrorState, SkeletonCards } from '../components/ui/States'
import { ApiError, apiPost, useApi } from '../lib/api'
import { formatDate, formatNaira } from '../lib/format'
import { ICON } from '../lib/icons'
import { useSiteContact } from '../lib/siteContact'
import {
  ACCUSED_ROLES,
  SAFETY_CATEGORIES,
  SAFETY_STATUS_STEPS,
  URGENCY_OPTIONS,
} from '../lib/safety'
import type {
  AccusedRole,
  FeeSchedule,
  PaymentChannel,
  RedFlag,
  SafetyCategory,
  SafetyReportReceipt,
  SafetyReportStatus,
  SafetyUrgency,
  ScamAwareness,
} from '../lib/types'
import { useAuth } from '../lib/useAuth'

type AlertTab = 'report' | 'status' | 'fees'
type FormErrors = Partial<Record<'category' | 'description' | 'contact_email' | 'form', string>>

const MAX_DESCRIPTION = 3000
const inputClass =
  'w-full rounded-xl border-2 bg-card px-4 text-base text-fg outline-none transition-colors duration-150 placeholder:text-fg-muted focus:border-link'

function FieldError({ id, text }: { id: string; text?: string }) {
  if (!text) return null
  return (
    <p id={id} className="mt-1.5 text-sm font-semibold text-signal">
      {text}
    </p>
  )
}

function ReportStatusSteps({ current }: { current: SafetyReportStatus['status'] }) {
  const currentIndex = SAFETY_STATUS_STEPS.findIndex((step) => step.code === current)
  return (
    <ol className="space-y-3">
      {SAFETY_STATUS_STEPS.map((step, index) => {
        const done = index < currentIndex
        const active = index === currentIndex
        return (
          <li key={step.code} aria-current={active ? 'step' : undefined} className="flex items-start gap-3">
            <span
              className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 text-sm font-bold ${
                done || active ? 'border-brand-strong bg-brand-strong text-white' : 'border-line text-fg-muted'
              }`}
              aria-hidden
            >
              {done ? <Check size={ICON.sm} /> : index + 1}
            </span>
            <div>
              <p className={active ? 'font-bold' : done ? 'font-semibold' : 'text-fg-muted'}>
                {step.label}
                {active && <span className="sr-only"> (current status)</span>}
                {done && <span className="sr-only"> (done)</span>}
              </p>
              {active && <p className="text-sm text-fg-muted">{step.text}</p>}
            </div>
          </li>
        )
      })}
    </ol>
  )
}

function RedFlags({ flags }: { flags: RedFlag[] }) {
  if (flags.length === 0) return null
  return (
    <section aria-labelledby="red-flags" className="mb-12">
      <SectionHeading
        id="red-flags"
        title="Payment Red Flags"
        subtitle="If you see any of these, stop and check before you pay."
        align="left"
      />
      <ul className="grid gap-4 md:grid-cols-2">
        {flags.map((flag) => (
          <li key={flag.id} className="card flex gap-4 border-l-4 border-l-uat-red p-5">
            <OctagonAlert size={ICON.lg} className="mt-0.5 shrink-0 text-signal" aria-hidden />
            <div>
              <h3 className="font-bold">{flag.title}</h3>
              <p className="mt-1 text-fg-muted">{flag.explanation}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}

function FeeTable({ schedule }: { schedule: FeeSchedule }) {
  return (
    <section aria-labelledby="fees" className="mb-12">
      <SectionHeading id="fees" title="Official Fees" subtitle={`Session ${schedule.session_label}`} align="left" />

      {schedule.is_sample && (
        <div role="note" className="card mb-6 flex gap-4 border-2 border-signal p-5">
          <AlertTriangle size={ICON.lg} className="mt-0.5 shrink-0 text-signal" aria-hidden />
          <p>
            <strong className="text-signal">Sample figures.</strong> These amounts are placeholders until the
            Bursary confirms them. Do not use them to make a payment. Check your portal invoice instead.
          </p>
        </div>
      )}

      <dl className="mb-6 grid gap-x-8 gap-y-2 text-sm sm:grid-cols-2">
        <div className="flex gap-2">
          <dt className="font-semibold">Effective from:</dt>
          <dd>{formatDate(schedule.effective_date)}</dd>
        </div>
        <div className="flex gap-2">
          <dt className="font-semibold">Last checked:</dt>
          <dd>
            {formatDate(schedule.last_verified)} by {schedule.verified_by}
          </dd>
        </div>
        <div className="flex gap-2 sm:col-span-2">
          <dt className="font-semibold">Source:</dt>
          <dd>{schedule.source}</dd>
        </div>
      </dl>

      {schedule.fees.length === 0 ? (
        <EmptyState title="No fees listed for this session yet." />
      ) : (
        <>
          <ul className="card divide-y divide-line md:hidden">
            {schedule.fees.map((fee) => (
              <li key={fee.id} className="flex items-start justify-between gap-4 p-4">
                <div className="min-w-0">
                  <p className="font-semibold">{fee.name}</p>
                  <p className="text-sm text-fg-muted">{fee.applies_to}</p>
                  {fee.notes && <p className="mt-1 text-sm text-fg-muted">{fee.notes}</p>}
                </div>
                <p className="shrink-0 font-bold tabular-nums">{formatNaira(fee.amount_naira)}</p>
              </li>
            ))}
          </ul>

          <div className="card hidden md:block">
            <table className="w-full text-left">
              <caption className="sr-only">Official fees for session {schedule.session_label}</caption>
              <thead className="border-b border-line">
                <tr>
                  <th scope="col" className="eyebrow px-6 py-4">Fee</th>
                  <th scope="col" className="eyebrow px-6 py-4">Applies to</th>
                  <th scope="col" className="eyebrow px-6 py-4">Notes</th>
                  <th scope="col" className="eyebrow px-6 py-4 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {schedule.fees.map((fee) => (
                  <tr key={fee.id}>
                    <th scope="row" className="px-6 py-4 font-semibold">{fee.name}</th>
                    <td className="px-6 py-4 text-fg-muted">{fee.applies_to}</td>
                    <td className="px-6 py-4 text-fg-muted">{fee.notes}</td>
                    <td className="px-6 py-4 text-right font-bold tabular-nums">{formatNaira(fee.amount_naira)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  )
}

function Channels({ channels }: { channels: PaymentChannel[] }) {
  if (channels.length === 0) return null
  return (
    <section aria-labelledby="channels" className="mb-12">
      <SectionHeading id="channels" title="Where to Pay" subtitle="These are the only official payment channels." align="left" />
      <ul className="grid gap-4 md:grid-cols-2">
        {channels.map((channel) => {
          const Icon = channel.url ? Globe : Landmark
          return (
            <li key={channel.id} className="card flex flex-col p-6">
              <div className="mb-3 flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-strong text-white">
                  <Icon size={ICON.md} aria-hidden />
                </span>
                <h3 className="text-lg font-bold text-success">{channel.name}</h3>
              </div>
              <p className="flex-1 text-fg-muted">{channel.description}</p>
              {channel.url && (
                <a href={channel.url} target="_blank" rel="noreferrer" className="btn-outline mt-5 self-start">
                  Open {new URL(channel.url).hostname}
                  <ExternalLink size={ICON.sm} aria-hidden />
                  <span className="sr-only">(opens in a new tab)</span>
                </a>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/** Safety Alert: confidential reporting for bullying, threats, extortion, and lecturer misconduct. */
export default function Scams() {
  const contact = useSiteContact()
  const { me } = useAuth()
  const { data, error: feesError, loading: feesLoading, retry } = useApi<ScamAwareness>('/scams/')

  const [activeTab, setActiveTab] = useState<AlertTab>('report')

  // Report form state
  const [category, setCategory] = useState<SafetyCategory | null>(null)
  const [urgency, setUrgency] = useState<SafetyUrgency>('STANDARD')
  const [accusedRole, setAccusedRole] = useState<AccusedRole>('PREFER_NOT_TO_SAY')
  const [locationOrDept, setLocationOrDept] = useState('')
  const [description, setDescription] = useState('')
  const [anonymous, setAnonymous] = useState(true)
  const [contactName, setContactName] = useState('')
  const [contactEmail, setContactEmail] = useState('')
  const [contactPhone, setContactPhone] = useState('')
  const [website, setWebsite] = useState('') // spam trap
  const [errors, setErrors] = useState<FormErrors>({})
  const [submitting, setSubmitting] = useState(false)
  const [receipt, setReceipt] = useState<SafetyReportReceipt | null>(null)
  const [copied, setCopied] = useState(false)
  const summaryRef = useRef<HTMLDivElement>(null)

  // Status check state
  const [lookupId, setLookupId] = useState('')
  const [statusResult, setStatusResult] = useState<SafetyReportStatus | null>(null)
  const [statusError, setStatusError] = useState<string | null>(null)
  const [checkingStatus, setCheckingStatus] = useState(false)
  const statusResultRef = useRef<HTMLDivElement>(null)

  const errorList = Object.values(errors).filter(Boolean)

  useEffect(() => {
    if (Object.values(errors).some(Boolean)) summaryRef.current?.focus()
  }, [errors])

  useEffect(() => {
    if (statusResult || statusError) statusResultRef.current?.focus()
  }, [statusResult, statusError])

  function selectCategory(next: SafetyCategory) {
    setCategory(next)
    if (next === 'LECTURER_MISCONDUCT' && accusedRole === 'PREFER_NOT_TO_SAY') {
      setAccusedRole('LECTURER_STAFF')
    }
  }

  function toggleAnonymous() {
    const nextAnonymous = !anonymous
    setAnonymous(nextAnonymous)
    if (!nextAnonymous && me?.authenticated) {
      if (!contactName && me.name) setContactName(me.name)
      if (!contactEmail && me.email) setContactEmail(me.email)
    }
  }

  function validateForm(): FormErrors {
    const found: FormErrors = {}
    if (!category) found.category = 'Choose what kind of incident or threat you are reporting.'
    if (description.trim().length < 10) {
      found.description = 'Write at least 10 characters describing what happened so BASSA can help.'
    }
    if (!anonymous && contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) {
      found.contact_email = 'Enter a valid email address, or leave it blank.'
    }
    return found
  }

  async function submitReport(event: FormEvent) {
    event.preventDefault()
    const found = validateForm()
    setErrors(found)
    if (Object.keys(found).length > 0) return

    setSubmitting(true)
    try {
      const created = await apiPost<SafetyReportReceipt>('/scams/reports/', {
        category,
        urgency,
        accused_role: accusedRole,
        location_or_department: locationOrDept.trim(),
        description: description.trim(),
        is_anonymous: anonymous,
        contact_name: anonymous ? '' : contactName.trim(),
        contact_email: anonymous ? '' : contactEmail.trim(),
        contact_phone: anonymous ? '' : contactPhone.trim(),
        website,
      })
      if (created) {
        setReceipt(created)
        setLookupId(created.tracking_id)
        setDescription('')
        setLocationOrDept('')
        setErrors({})
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 429) {
        setErrors({ form: 'You have sent several reports recently. Please wait an hour and try again.' })
      } else if (err instanceof ApiError && err.status === 400) {
        const fieldErrors: FormErrors = {}
        if (err.fields.category) fieldErrors.category = err.fields.category[0]
        if (err.fields.description) fieldErrors.description = err.fields.description[0]
        if (err.fields.contact_email) fieldErrors.contact_email = err.fields.contact_email[0]
        if (err.fields.non_field_errors) fieldErrors.form = err.fields.non_field_errors[0]
        setErrors(Object.keys(fieldErrors).length > 0 ? fieldErrors : { form: err.message })
      } else {
        setErrors({ form: "Your report wasn't sent. Check your connection, then try again." })
      }
    } finally {
      setSubmitting(false)
    }
  }

  async function copyTrackingId() {
    if (!receipt) return
    try {
      await navigator.clipboard.writeText(receipt.tracking_id)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2500)
    } catch {
      // Clipboard blocked: ID remains visible and selectable.
    }
  }

  function resetForAnotherReport() {
    setReceipt(null)
    setCategory(null)
    setUrgency('STANDARD')
    setAccusedRole('PREFER_NOT_TO_SAY')
    setErrors({})
  }

  async function checkStatus(event: FormEvent) {
    event.preventDefault()
    setStatusResult(null)
    setStatusError(null)
    if (!lookupId.trim()) {
      setStatusError('Enter your alert tracking ID, for example ALERT-7K3M-9QX2.')
      return
    }
    setCheckingStatus(true)
    try {
      setStatusResult(
        await apiPost<SafetyReportStatus>('/scams/reports/status/', { tracking_id: lookupId.trim() }),
      )
    } catch (err) {
      if (err instanceof ApiError && err.status === 429) {
        setStatusError('Too many status checks. Wait 10 minutes, then try again.')
      } else if (err instanceof ApiError && err.status === 404) {
        setStatusError(err.message)
      } else {
        setStatusError("Couldn't check status right now. Check your connection and try again.")
      }
    } finally {
      setCheckingStatus(false)
    }
  }

  return (
    <>
      <PageHero
        title="Safety Alert"
        subtitle="Report physical or cyber bullying, threats, extortion, or lecturer harassment safely and confidentially."
        tone="danger"
        crumbs={[{ label: 'Safety Alert' }]}
      />

      <div className="mx-auto max-w-[1100px] px-4 py-10 sm:py-14">
        {/* Confidentiality guarantee */}
        <section
          aria-label="Confidentiality and protection notice"
          className="card mb-8 flex flex-col gap-5 border-l-4 border-l-uat-red p-6 sm:flex-row sm:items-center sm:p-7"
        >
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-uat-red text-white">
            <Lock size={ICON.lg} aria-hidden />
          </span>
          <div className="flex-1 space-y-1">
            <h2 className="text-xl font-bold text-heading">You Are Protected Here</h2>
            <p className="text-sm leading-relaxed text-fg-muted sm:text-base">
              Whether someone is bullying you physically or online, threatening you, extorting or cheating you, or a
              lecturer is pressuring you for sexual favours — you do not have to stay silent.{' '}
              <strong className="text-fg">Reports are anonymous by default</strong> and are handled strictly by vetted
              BASSA Welfare &amp; Ethics moderators. Accused staff or students never see your identity.
            </p>
          </div>
        </section>

        {/* Visual Safety Protection Guide */}
        <section aria-label="What Safety Alert protects you from" className="mb-8 grid gap-4 md:grid-cols-2">
          <article className="card overflow-hidden">
            <div className="aspect-[16/9] overflow-hidden bg-canvas">
              <img
                src="/images/safety-support.webp"
                alt="Campus welfare officer supporting a student with a protective shield"
                loading="lazy"
                className="decorative-img h-full w-full object-cover"
              />
            </div>
            <div className="p-5">
              <p className="eyebrow">Physical Safety &amp; Lecturer Accountability</p>
              <h3 className="mt-1 text-lg font-bold text-heading">
                Bullying, Threats &amp; Sexual Harassment Support
              </h3>
              <p className="mt-1 text-sm text-fg-muted">
                Report physical assault, intimidation, extortion, or any lecturer demanding sexual favours for grades —
                privately and with zero retaliation.
              </p>
            </div>
          </article>

          <article className="card overflow-hidden">
            <div className="aspect-[16/9] overflow-hidden bg-canvas">
              <img
                src="/images/cyberbullying.webp"
                alt="Student smartphone protected by a digital shield against cyberbullying threats"
                loading="lazy"
                className="decorative-img h-full w-full object-cover"
              />
            </div>
            <div className="p-5">
              <p className="eyebrow">Digital Safety &amp; Anti-Blackmail</p>
              <h3 className="mt-1 text-lg font-bold text-heading">
                Cyberbullying, Online Abuse &amp; Cheating
              </h3>
              <p className="mt-1 text-sm text-fg-muted">
                Get immediate Welfare help if anyone is harassing you in group chats, leaking private media, impersonating
                you, or cheating you online.
              </p>
            </div>
          </article>
        </section>

        {/* Section switcher */}
        <div
          role="tablist"
          aria-label="Safety Alert sections"
          className="mb-8 flex flex-wrap gap-2 rounded-2xl border border-line bg-card p-2 shadow-card"
        >
          {(
            [
              { id: 'report', label: 'Report an Incident' },
              { id: 'status', label: 'Check Report Status' },
              { id: 'fees', label: 'Fees & Scam Warnings' },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-11 flex-1 rounded-xl px-4 py-2.5 text-sm font-bold transition-colors sm:text-base ${
                  active
                    ? 'bg-uat-red text-white shadow-sm'
                    : 'text-fg-muted hover:bg-canvas hover:text-fg'
                }`}
              >
                {tab.label}
              </button>
            )
          })}
        </div>

        {/* Tab 1: Confidential Safety Complaint Form */}
        {activeTab === 'report' && (
          <section aria-label="Submit a safety complaint" className="mb-14">
            {receipt ? (
              <div className="card mx-auto max-w-2xl space-y-6 p-6 text-center sm:p-10">
                <CircleCheck size={ICON.xxl} className="mx-auto text-success" aria-hidden />
                <div>
                  <p className="eyebrow">Confidential Safety Report Received</p>
                  <h2 className="mt-1 text-2xl font-bold text-heading">Your Tracking ID</h2>
                  <p
                    className="mt-3 select-all break-all font-mono text-3xl font-bold tracking-wider sm:text-4xl"
                    aria-live="polite"
                  >
                    {receipt.tracking_id}
                  </p>
                  <p className="mt-2 text-sm text-fg-muted">
                    {receipt.category_label} · {receipt.urgency_label}
                  </p>
                </div>

                <button type="button" onClick={copyTrackingId} className="btn-outline mx-auto">
                  {copied ? <Check size={ICON.md} aria-hidden /> : <Copy size={ICON.md} aria-hidden />}
                  {copied ? 'Copied' : 'Copy Tracking ID'}
                </button>

                <div className="flex gap-3 rounded-xl border-2 border-signal p-4 text-left">
                  <TriangleAlert size={ICON.lg} className="mt-0.5 shrink-0 text-signal" aria-hidden />
                  <p className="text-sm sm:text-base">
                    <strong>Save this ID now.</strong> If you reported anonymously, BASSA cannot look up your ID for
                    you. Use this code anytime in <strong>Check Report Status</strong> to read BASSA&apos;s update.
                  </p>
                </div>

                <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
                  <button type="button" onClick={() => setActiveTab('status')} className="btn-maroon">
                    Check Report Status
                  </button>
                  <button type="button" onClick={resetForAnotherReport} className="btn-outline">
                    Submit Another Report
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={submitReport} noValidate className="card space-y-8 p-6 sm:p-8">
                {errorList.length > 0 && (
                  <div ref={summaryRef} tabIndex={-1} role="alert" className="rounded-xl border-2 border-signal p-4">
                    <p className="font-bold text-signal">Please check the following:</p>
                    <ul className="mt-1 list-disc pl-5 text-signal">
                      {errorList.map((text) => (
                        <li key={text}>{text}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <fieldset aria-describedby={errors.category ? 'alert-category-error' : undefined}>
                  <legend className="mb-1 text-lg font-bold text-heading">1. What are you reporting?</legend>
                  <p className="mb-4 text-sm text-fg-muted">
                    Select the option that best fits your situation.
                  </p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {SAFETY_CATEGORIES.map((option) => {
                      const selected = category === option.value
                      return (
                        <label
                          key={option.value}
                          className={`flex min-h-24 cursor-pointer flex-col gap-1.5 rounded-2xl border-2 p-4 transition-colors duration-150 has-[:focus-visible]:outline has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-(--focus) ${
                            selected ? 'border-signal bg-signal/10' : 'border-line hover:border-signal/50'
                          }`}
                        >
                          <input
                            type="radio"
                            name="safety_category"
                            value={option.value}
                            checked={selected}
                            onChange={() => selectCategory(option.value)}
                            className="sr-only"
                          />
                          <span className="flex items-center gap-2 font-bold text-fg">
                            <option.icon
                              size={ICON.md}
                              className={selected ? 'shrink-0 text-signal' : 'shrink-0 text-fg-muted'}
                              aria-hidden
                            />
                            {option.label}
                          </span>
                          <span className="text-sm text-fg-muted">{option.hint}</span>
                        </label>
                      )
                    })}
                  </div>
                  <FieldError id="alert-category-error" text={errors.category} />
                </fieldset>

                <fieldset>
                  <legend className="mb-3 text-lg font-bold text-heading">2. How urgent is this?</legend>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {URGENCY_OPTIONS.map((option) => {
                      const selected = urgency === option.value
                      return (
                        <label
                          key={option.value}
                          className={`flex min-h-16 cursor-pointer flex-col gap-1 rounded-2xl border-2 p-4 transition-colors duration-150 ${
                            selected ? 'border-signal bg-signal/10' : 'border-line hover:border-signal/50'
                          }`}
                        >
                          <input
                            type="radio"
                            name="safety_urgency"
                            value={option.value}
                            checked={selected}
                            onChange={() => setUrgency(option.value)}
                            className="sr-only"
                          />
                          <span className="font-bold text-fg">{option.label}</span>
                          <span className="text-sm text-fg-muted">{option.hint}</span>
                        </label>
                      )
                    })}
                  </div>
                </fieldset>

                <div className="grid gap-6 sm:grid-cols-2">
                  <div>
                    <label htmlFor="accused-role" className="mb-1.5 block font-semibold">
                      3. Who is involved?
                    </label>
                    <select
                      id="accused-role"
                      value={accusedRole}
                      onChange={(event) => setAccusedRole(event.target.value as AccusedRole)}
                      className={`${inputClass} min-h-12 border-line`}
                    >
                      {ACCUSED_ROLES.map((role) => (
                        <option key={role.value} value={role.value}>
                          {role.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="incident-location" className="mb-1.5 block font-semibold">
                      4. Department, venue, or platform{' '}
                      <span className="font-normal text-fg-muted">(optional)</span>
                    </label>
                    <input
                      id="incident-location"
                      maxLength={160}
                      value={locationOrDept}
                      onChange={(event) => setLocationOrDept(event.target.value)}
                      placeholder="e.g. Computer Science, Hostel, or WhatsApp"
                      className={`${inputClass} min-h-12 border-line`}
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="safety-description" className="mb-1 block font-semibold">
                    5. Tell us what happened
                  </label>
                  <p id="safety-description-help" className="mb-2 text-sm text-fg-muted">
                    Share what happened, when/where it occurred, any name(s) if you choose to include them, and any
                    evidence you have saved (such as messages or screenshots). Never include passwords or bank PINs.
                  </p>
                  <textarea
                    id="safety-description"
                    rows={6}
                    maxLength={MAX_DESCRIPTION}
                    value={description}
                    onChange={(event) => setDescription(event.target.value)}
                    aria-invalid={Boolean(errors.description)}
                    aria-describedby={`safety-description-help safety-description-count${
                      errors.description ? ' safety-description-error' : ''
                    }`}
                    className={`${inputClass} py-3 ${errors.description ? 'border-signal' : 'border-line'}`}
                  />
                  <div className="mt-1 flex justify-between gap-4">
                    <FieldError id="safety-description-error" text={errors.description} />
                    <p
                      id="safety-description-count"
                      className="ml-auto text-sm tabular-nums text-fg-muted"
                      aria-live={description.length > MAX_DESCRIPTION - 150 ? 'polite' : 'off'}
                    >
                      {description.length} / {MAX_DESCRIPTION}
                    </p>
                  </div>
                </div>

                <div className="space-y-4 rounded-2xl border border-line bg-canvas p-4 sm:p-5">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={anonymous}
                    onClick={toggleAnonymous}
                    className="flex min-h-11 w-full items-center justify-between gap-4 text-left"
                  >
                    <span>
                      <span className="block font-semibold">Report anonymously</span>
                      <span className="block text-sm text-fg-muted">
                        {anonymous
                          ? 'Your name, email, phone, and account will NOT be stored.'
                          : 'Share contact details so BASSA Welfare can reach you privately.'}
                      </span>
                    </span>
                    <span
                      aria-hidden
                      className={`relative h-7 w-12 shrink-0 rounded-full transition-colors duration-200 ${
                        anonymous ? 'bg-brand-strong' : 'bg-line'
                      }`}
                    >
                      <span
                        className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-[left] duration-200 ${
                          anonymous ? 'left-6' : 'left-1'
                        }`}
                      />
                    </span>
                  </button>

                  {!anonymous && (
                    <div className="grid gap-4 pt-2 sm:grid-cols-3">
                      <div>
                        <label htmlFor="safety-name" className="mb-1.5 block text-sm font-semibold">
                          Your name <span className="font-normal text-fg-muted">(optional)</span>
                        </label>
                        <input
                          id="safety-name"
                          autoComplete="name"
                          maxLength={120}
                          value={contactName}
                          onChange={(event) => setContactName(event.target.value)}
                          className={`${inputClass} min-h-12 border-line`}
                        />
                      </div>
                      <div>
                        <label htmlFor="safety-email" className="mb-1.5 block text-sm font-semibold">
                          Email <span className="font-normal text-fg-muted">(optional)</span>
                        </label>
                        <input
                          id="safety-email"
                          type="email"
                          inputMode="email"
                          autoComplete="email"
                          autoCapitalize="none"
                          value={contactEmail}
                          onChange={(event) => setContactEmail(event.target.value)}
                          aria-invalid={Boolean(errors.contact_email)}
                          aria-describedby={errors.contact_email ? 'safety-email-error' : undefined}
                          className={`${inputClass} min-h-12 ${
                            errors.contact_email ? 'border-signal' : 'border-line'
                          }`}
                        />
                        <FieldError id="safety-email-error" text={errors.contact_email} />
                      </div>
                      <div>
                        <label htmlFor="safety-phone" className="mb-1.5 block text-sm font-semibold">
                          Phone / WhatsApp <span className="font-normal text-fg-muted">(optional)</span>
                        </label>
                        <input
                          id="safety-phone"
                          type="tel"
                          autoComplete="tel"
                          maxLength={40}
                          value={contactPhone}
                          onChange={(event) => setContactPhone(event.target.value)}
                          className={`${inputClass} min-h-12 border-line`}
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Spam trap */}
                <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
                  <label htmlFor="safety-website">Website</label>
                  <input
                    id="safety-website"
                    tabIndex={-1}
                    autoComplete="off"
                    value={website}
                    onChange={(event) => setWebsite(event.target.value)}
                  />
                </div>

                <div className="space-y-3">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="btn-maroon w-full disabled:cursor-wait disabled:opacity-70"
                  >
                    <Send size={ICON.md} aria-hidden />
                    {submitting ? 'Submitting Confidentially…' : 'Submit Confidential Report'}
                  </button>
                  <p className="text-sm text-fg-muted">
                    Only vetted BASSA Welfare &amp; Ethics moderators can view submitted reports. Read our{' '}
                    <Link to="/privacy" className="font-semibold text-link hover:underline">
                      Privacy Notice
                    </Link>
                    .
                  </p>
                </div>
              </form>
            )}
          </section>
        )}

        {/* Tab 2: Check Report Status */}
        {activeTab === 'status' && (
          <section aria-label="Check safety report status" className="mx-auto mb-14 max-w-xl space-y-6">
            <form onSubmit={checkStatus} noValidate className="card space-y-4 p-6 sm:p-8">
              <div>
                <label htmlFor="alert-tracking-id" className="mb-1.5 block font-semibold">
                  Safety Report Tracking ID
                </label>
                <input
                  id="alert-tracking-id"
                  value={lookupId}
                  onChange={(event) => setLookupId(event.target.value)}
                  placeholder="ALERT-XXXX-XXXX"
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  maxLength={40}
                  className="min-h-12 w-full rounded-xl border-2 border-line bg-card px-4 font-mono text-lg uppercase tracking-wider text-fg outline-none transition-colors duration-150 placeholder:normal-case placeholder:tracking-normal placeholder:text-fg-muted focus:border-link"
                />
              </div>
              <button
                type="submit"
                disabled={checkingStatus}
                className="btn-maroon w-full disabled:cursor-wait disabled:opacity-70"
              >
                <Search size={ICON.md} aria-hidden />
                {checkingStatus ? 'Checking…' : 'Check Report Status'}
              </button>
            </form>

            <div ref={statusResultRef} tabIndex={-1} className="outline-none" aria-live="polite">
              {statusError && (
                <p role="alert" className="card border-2 border-signal p-5 font-semibold text-signal">
                  {statusError}
                </p>
              )}

              {statusResult && (
                <article className="card space-y-6 p-6 sm:p-8">
                  <header>
                    <p className="eyebrow">
                      {statusResult.category_label} · {statusResult.urgency_label}
                    </p>
                    <h2 className="font-mono text-xl font-bold tracking-wider">{statusResult.tracking_id}</h2>
                    <p className="text-sm text-fg-muted">
                      Submitted {formatDate(statusResult.created_at)}. Last updated{' '}
                      {formatDate(statusResult.updated_at)}.
                    </p>
                  </header>

                  <ReportStatusSteps current={statusResult.status} />

                  {statusResult.public_response ? (
                    <div className="rounded-2xl bg-canvas p-5">
                      <p className="mb-2 flex items-center gap-2 font-bold text-success">
                        <MessageSquareQuote size={ICON.md} aria-hidden /> Welfare Team Update
                      </p>
                      <p className="max-w-prose whitespace-pre-line">{statusResult.public_response}</p>
                    </div>
                  ) : (
                    <p className="text-sm text-fg-muted">
                      No public update yet. Your report is queued for confidential review by BASSA Welfare &amp; Ethics.
                    </p>
                  )}
                </article>
              )}
            </div>
          </section>
        )}

        {/* Tab 3: Fees & Payment Scam Warnings */}
        {activeTab === 'fees' && (
          <section aria-label="Official fees and payment scam warnings">
            <div className="mb-8">
              <DuesDisclaimer />
            </div>

            <div className="card mb-12 flex flex-col gap-5 p-6 sm:flex-row sm:items-center sm:p-8">
              <span className="icon-disc h-16 w-16">
                <ShieldCheck size={ICON.xl} aria-hidden />
              </span>
              <div className="flex-1">
                <h2 className="text-2xl font-bold text-heading">Official Payment Rule</h2>
                <p className="mt-1 max-w-prose text-lg">
                  Pay only through your UAT portal invoice or at the Bursary.{' '}
                  <strong>Never pay into a personal account</strong>, however official the person seems.
                </p>
              </div>
            </div>

            {feesLoading && <SkeletonCards count={4} />}
            {feesError && <ErrorState onRetry={retry} />}

            {data && (
              <>
                <RedFlags flags={data.red_flags} />
                {data.schedule ? (
                  <FeeTable schedule={data.schedule} />
                ) : (
                  <section aria-labelledby="fees" className="mb-12">
                    <SectionHeading id="fees" title="Official Fees" align="left" />
                    <EmptyState title="The official fees have not been published here yet.">
                      Check the invoice on your UAT portal for the exact amount.
                    </EmptyState>
                  </section>
                )}
                <Channels channels={data.channels} />
              </>
            )}
          </section>
        )}

        {/* Direct support & share banner */}
        <section
          aria-labelledby="safety-support"
          className="bg-footer flex flex-col items-start gap-5 rounded-card p-6 text-white sm:flex-row sm:items-center sm:justify-between sm:p-10"
        >
          <div>
            <h2 id="safety-support" className="text-2xl font-bold">
              In Immediate Danger or Need Direct Help?
            </h2>
            <p className="mt-1 max-w-prose">
              If someone is threatening you right now, reach out to campus security, a trusted BASSA Welfare officer
              {contact.email && <>, or email <span className="font-semibold underline">{contact.email}</span></>}. Share this page so other
              students know where to report safely.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            {contact.email && (
              <a href={`mailto:${contact.email}?subject=Urgent%20Safety%20Alert`} className="btn-white">
                <ShieldAlert size={ICON.md} aria-hidden />
                Email Welfare Team
              </a>
            )}
            <ShareButton
              title="Safety Alert | Bassa"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border-2 border-white px-6 py-2.5 font-semibold text-white transition-colors duration-150 hover:bg-white/15 active:bg-white/25"
            />
          </div>
        </section>
      </div>
    </>
  )
}
