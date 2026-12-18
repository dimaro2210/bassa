import { Send } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import EmailBassaForm from '../components/ui/EmailBassaForm'
import PageHero from '../components/ui/PageHero'
import { SkeletonText } from '../components/ui/States'
import { ApiError, apiPost } from '../lib/api'
import { CATEGORIES, REFERENCES, isCategory } from '../lib/feedback'
import { ICON } from '../lib/icons'
import type { FeedbackCategory, FeedbackReceipt } from '../lib/types'
import { useAuth } from '../lib/useAuth'

const MAX = 2000
const inputClass =
  'w-full rounded-xl border-2 bg-card px-4 text-base text-fg outline-none transition-colors duration-150 placeholder:text-fg-muted focus:border-link'

type Errors = Partial<Record<'category' | 'message' | 'contact_email' | 'contact_name' | 'form', string>>

function FieldError({ id, text }: { id: string; text?: string }) {
  if (!text) return null
  return (
    <p id={id} className="mt-1.5 text-sm font-semibold text-signal">
      {text}
    </p>
  )
}

/** S15: send an idea, suggestion, complaint or other message. */
export default function Voice() {
  const { me } = useAuth()
  const location = useLocation()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const presetCategory = params.get('category')
  const reference = params.get('ref') ?? ''
  const referenceLabel = REFERENCES[reference]

  const [category, setCategory] = useState<FeedbackCategory | null>(isCategory(presetCategory) ? presetCategory : null)
  const [message, setMessage] = useState('')
  const [anonymous, setAnonymous] = useState(true)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [website, setWebsite] = useState('') // spam trap, hidden from people
  const [errors, setErrors] = useState<Errors>({})
  const [submitting, setSubmitting] = useState(false)
  const summaryRef = useRef<HTMLDivElement>(null)

  const errorList = Object.values(errors).filter(Boolean)
  // Move focus to the error summary whenever a new set of errors appears.
  useEffect(() => {
    if (Object.values(errors).some(Boolean)) summaryRef.current?.focus()
  }, [errors])

  function toggleAnonymous() {
    const nextAnonymous = !anonymous
    setAnonymous(nextAnonymous)
    if (!nextAnonymous && me?.authenticated) {
      if (!name && me.name) setName(me.name)
      if (!email && me.email) setEmail(me.email)
    }
  }

  if (me === null) {
    return (
      <>
        <PageHero
          title="Student Voice"
          subtitle="Send an idea, suggestion or complaint. Every message gets a tracking ID so you can follow it."
          image="/images/student-voice.webp"
          crumbs={[{ label: 'Student Voice' }]}
        />
        <section className="mx-auto max-w-2xl px-4 py-10 sm:py-14">
          <SkeletonText lines={5} />
        </section>
      </>
    )
  }

  if (!me.authenticated) {
    const nextUrl = `${location.pathname}${location.search}`
    return <Navigate to={`/login?next=${encodeURIComponent(nextUrl)}`} replace />
  }

  function validate(): Errors {
    const found: Errors = {}
    if (!category) found.category = 'Choose what your message is about.'
    if (message.trim().length < 10) found.message = 'Write at least 10 characters so we can understand the issue.'
    if (!anonymous && email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) found.contact_email = 'Enter a valid email address, or leave it empty.'
    return found
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    const found = validate()
    setErrors(found)
    if (Object.keys(found).length > 0) return

    setSubmitting(true)
    try {
      const receipt = await apiPost<FeedbackReceipt>('/feedback/', {
        category,
        message: message.trim(),
        is_anonymous: anonymous,
        contact_name: anonymous ? '' : name.trim(),
        contact_email: anonymous ? '' : email.trim(),
        reference: referenceLabel ? reference : '',
        website,
      })
      // The tracking ID travels in router state, never in the URL.
      navigate('/voice/submitted', { state: receipt })
    } catch (err) {
      if (err instanceof ApiError && err.status === 429) {
        setErrors({ form: 'You have sent several messages in a short time. Wait an hour, then try again.' })
      } else if (err instanceof ApiError && err.status === 400) {
        const fieldErrors: Errors = {}
        for (const key of ['category', 'message', 'contact_email', 'contact_name'] as const) {
          if (err.fields[key]) fieldErrors[key] = err.fields[key][0]
        }
        if (err.fields.non_field_errors) fieldErrors.form = err.fields.non_field_errors[0]
        setErrors(Object.keys(fieldErrors).length > 0 ? fieldErrors : { form: err.message })
      } else {
        setErrors({ form: "Your message wasn't sent. Check your connection, then try again." })
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <>
      <PageHero
        title="Student Voice"
        subtitle="Send an idea, suggestion or complaint. Every message gets a tracking ID so you can follow it."
        image="/images/student-voice.webp"
        crumbs={[{ label: 'Student Voice' }]}
      />

      <section className="mx-auto max-w-2xl px-4 py-10 sm:py-14">
        <p className="mb-6 text-fg-muted">
          Already sent one?{' '}
          <Link to="/voice/status" className="inline-flex min-h-11 items-center font-semibold text-link hover:underline">
            Check Status
          </Link>
        </p>

        <form onSubmit={submit} noValidate className="card space-y-8 p-6 sm:p-8">
          {errorList.length > 0 && (
            <div ref={summaryRef} tabIndex={-1} role="alert" className="rounded-xl border-2 border-signal p-4">
              <p className="font-bold text-signal">Please fix the following:</p>
              <ul className="mt-1 list-disc pl-5 text-signal">
                {errorList.map((text) => (
                  <li key={text}>{text}</li>
                ))}
              </ul>
            </div>
          )}

          {referenceLabel && (
            <p className="rounded-xl bg-canvas p-3 text-sm">
              <span className="font-semibold">Topic:</span> {referenceLabel}
            </p>
          )}

          <fieldset aria-describedby={errors.category ? 'category-error' : undefined}>
            <legend className="mb-3 font-semibold">What is it about?</legend>
            <div className="grid grid-cols-2 gap-3">
              {CATEGORIES.map((option) => {
                const selected = category === option.value
                return (
                  <label
                    key={option.value}
                    className={`flex min-h-24 cursor-pointer flex-col gap-1 rounded-2xl border-2 p-4 transition-colors duration-150 has-[:focus-visible]:outline has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-(--focus) ${
                      selected ? 'border-link bg-link/10' : 'border-line hover:border-link/50'
                    }`}
                  >
                    <input
                      type="radio"
                      name="category"
                      value={option.value}
                      checked={selected}
                      onChange={() => setCategory(option.value)}
                      className="sr-only"
                    />
                    <span className="flex items-center gap-2 font-bold">
                      <option.icon size={ICON.md} className={selected ? 'text-link' : 'text-fg-muted'} aria-hidden />
                      {option.label}
                    </span>
                    <span className="text-sm text-fg-muted">{option.hint}</span>
                    <span className="text-xs text-fg-muted">Reply within {option.days} days</span>
                  </label>
                )
              })}
            </div>
            <FieldError id="category-error" text={errors.category} />
          </fieldset>

          <div>
            <label htmlFor="message" className="mb-1 block font-semibold">
              Your message
            </label>
            <p id="message-help" className="mb-2 text-sm text-fg-muted">
              Say what happened, where and when. Never include passwords, PINs or bank details.
            </p>
            <textarea
              id="message"
              rows={6}
              maxLength={MAX}
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              aria-invalid={Boolean(errors.message)}
              aria-describedby={`message-help message-count${errors.message ? ' message-error' : ''}`}
              className={`${inputClass} py-3 ${errors.message ? 'border-signal' : 'border-line'}`}
            />
            <div className="mt-1 flex justify-between gap-4">
              <FieldError id="message-error" text={errors.message} />
              <p id="message-count" className="ml-auto text-sm tabular-nums text-fg-muted" aria-live={message.length > MAX - 100 ? 'polite' : 'off'}>
                {message.length} / {MAX}
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <button
              type="button"
              role="switch"
              aria-checked={anonymous}
              onClick={toggleAnonymous}
              className="flex min-h-11 w-full items-center justify-between gap-4 text-left"
            >
              <span>
                <span className="block font-semibold">Send anonymously</span>
                <span className="block text-sm text-fg-muted">
                  {anonymous ? 'We will not store your name or email.' : 'Add a way for BASSA to reply to you.'}
                </span>
              </span>
              <span aria-hidden className={`relative h-7 w-12 shrink-0 rounded-full transition-colors duration-200 ${anonymous ? 'bg-brand-strong' : 'bg-line'}`}>
                <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-[left] duration-200 ${anonymous ? 'left-6' : 'left-1'}`} />
              </span>
            </button>

            {!anonymous && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="contact-name" className="mb-1.5 block font-semibold">
                    Name <span className="font-normal text-fg-muted">(optional)</span>
                  </label>
                  <input
                    id="contact-name"
                    autoComplete="name"
                    maxLength={120}
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    className={`${inputClass} min-h-12 border-line`}
                  />
                </div>
                <div>
                  <label htmlFor="contact-email" className="mb-1.5 block font-semibold">
                    Email <span className="font-normal text-fg-muted">(optional)</span>
                  </label>
                  <input
                    id="contact-email"
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    autoCapitalize="none"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    aria-invalid={Boolean(errors.contact_email)}
                    aria-describedby={errors.contact_email ? 'email-error' : undefined}
                    className={`${inputClass} min-h-12 ${errors.contact_email ? 'border-signal' : 'border-line'}`}
                  />
                  <FieldError id="email-error" text={errors.contact_email} />
                </div>
                <p className="text-sm text-fg-muted sm:col-span-2">Only used to reply to this message.</p>
              </div>
            )}
          </div>

          {/* Spam trap: invisible to people, often filled in by bots. */}
          <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
            <label htmlFor="website">Website</label>
            <input id="website" tabIndex={-1} autoComplete="off" value={website} onChange={(event) => setWebsite(event.target.value)} />
          </div>

          <div className="space-y-3">
            <button type="submit" disabled={submitting} className="btn-maroon w-full disabled:cursor-wait disabled:opacity-70">
              <Send size={ICON.md} aria-hidden />
              {submitting ? 'Sending' : 'Send Message'}
            </button>
            <p className="text-sm text-fg-muted">
              BASSA keeps your message so moderators can respond. Read the{' '}
              <Link to="/privacy" className="font-semibold text-link hover:underline">
                Privacy Notice
              </Link>
              .
            </p>
          </div>
        </form>

        <div className="mt-10">
          <EmailBassaForm title="Prefer Email? Send Directly to uatbassa@gmail.com" />
        </div>
      </section>
    </>
  )
}
