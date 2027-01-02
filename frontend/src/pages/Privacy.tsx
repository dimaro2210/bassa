import { CheckCircle2, Send, ShieldCheck } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import PageHero from '../components/ui/PageHero'
import SectionHeading from '../components/ui/SectionHeading'
import { ApiError, apiPost } from '../lib/api'
import { ICON } from '../lib/icons'
import { useSiteContact } from '../lib/siteContact'

// Update this date whenever the notice changes.
const LAST_UPDATED = '31 December 2026'

const DATA_MAP = [
  {
    what: 'Student accounts & profiles',
    collected: 'Full name, matriculation number, email address, department, level, when you last had the site open, who you follow, whose profiles you open, and optional avatar, cover photo, bio, phone, and WhatsApp.',
    why: 'To authenticate members, verify voter eligibility, and personalize campus profiles.',
    who: 'Core account records are restricted to Super Admins; signed-in members see only your name, username, photo, cover picture, bio, department, level, join month, posts, followers and who you follow. When you open a profile its owner is told that somebody viewed it, never that it was you. Your email, phone, WhatsApp and matric number stay private.',
    howLong: 'Retained while your student account is active, then deleted or anonymized within 12 months of graduation or deletion request.',
  },
  {
    what: 'Official student list',
    collected: 'Matric number, full name, and (when the Faculty supplies them) email address and department.',
    why: 'To check that each account and each vote belongs to a real student.',
    who: 'Electoral Admins and Super Admins only. The list is never shown on the site.',
    howLong: 'To be confirmed',
  },
  {
    what: 'Elections, nominations & voting',
    collected: 'Candidate name, matric number, CGPA, class level, manifesto, clearance/testimonial documents, and payment references/receipts; one vote link per office.',
    why: 'To verify candidate eligibility, audit nomination fees via Paystack/bank transfer, and enforce one-person-one-vote.',
    who: 'Supporting documents & receipts are strictly restricted to you, Electoral Admins, and Super Admins.',
    howLong: 'Supporting documents and payment receipts are purged within 90 days after election closure; aggregate results and audit logs remain as association records.',
  },
  {
    what: 'Safety & harassment alerts',
    collected: 'Incident category, urgency, location/department, description, and optional contact details when not sent anonymously.',
    why: 'To investigate bullying, extortion, scams, and misconduct safely and provide status replies.',
    who: 'Strictly restricted to Alert Admins and Super Admins. Anonymous tracking IDs reveal only status and public reply.',
    howLong: 'Active case notes are retained for 24 months for campus safety accountability or removed sooner upon verified legal/NDPA request.',
  },
  {
    what: 'Student Voice messages & attachments',
    collected: 'Your message, category, optional image attachment, and optional name/email if anonymity is turned off.',
    why: 'So Alert Admins/moderators can respond, or publish to Campus Blog when you explicitly opt in.',
    who: 'Private feedback images and messages stay restricted to the submitter and Alert Admins unless shared to Campus Blog.',
    howLong: 'Closed tickets are retained for 12 months for service metrics, then archived without personal contact details.',
  },
  {
    what: 'Public posts, likes, comments & saves',
    collected: 'The posts you publish (words, photo or video), your public username and who mentions you, the comments you write, and which posts you like or save. Location data hidden in photos and videos is removed. If you add a place to a post, your rough position (about a kilometre) is sent once to OpenStreetMap to find its name. Only the name is kept.',
    why: 'To run the faculty feed and keep your saved list.',
    who: 'Posts and comments appear publicly with your name and profile photo. Others see only the number of likes, not who liked. Saved posts are shown only to you.',
    howLong: 'Until you delete them, unlike or unsave. Content managers can hide or remove any post or comment.',
  },
  {
    what: 'Student Showcase (Apps & Creatives)',
    collected: 'App details, links/APKs, WhatsApp contact, social handles, and optional consented creator portraits.',
    why: 'To showcase verified student software and creative portfolios within the authenticated Faculty community.',
    who: 'Signed-in BASSA members (once approved by Creative Admins).',
    howLong: 'Listed while active or until you request removal or unpublish.',
  },
  {
    what: 'Student leaders, staff & alumni directories',
    collected: 'Name, offices held, tenures, bios, official contacts, and photos only where written consent (`photo_consent`) is recorded.',
    why: 'To preserve association governance history and help students contact lecturers and alumni mentors.',
    who: 'Signed-in members / public directory views.',
    howLong: 'Leadership history is preserved as institutional archive; photos and staff contacts are removed immediately on withdrawal of consent.',
  },
  {
    what: 'Privacy removal requests & email enquiries',
    collected: 'Name, email, relationship, request details (plus enquiries sent via Web3Forms to official BASSA email).',
    why: 'To respond to enquiries and fulfill Nigeria Data Protection Act 2023 access/erasure tickets.',
    who: 'Super Admins only.',
    howLong: 'Retained for 24 months as compliance proof, then purged.',
  },
]

const ON_DEVICE = [
  'A session cookie and a security (CSRF) cookie, only while you use the site or stay logged in.',
  'Your Student Hub checklist progress, Light/Dark theme, and Data Saver choice, saved in your browser only.',
  'Whether you closed the scam warning, for this browser session only.',
]

const RELATIONSHIPS = [
  { value: 'STUDENT', label: 'Current student' },
  { value: 'ALUMNI', label: 'Former student' },
  { value: 'STAFF', label: 'Staff member' },
  { value: 'OTHER', label: 'Someone else' },
]

const inputClass =
  'min-h-12 w-full rounded-xl border-2 bg-card px-4 text-base text-fg outline-none transition-colors duration-150 focus:border-link'

function RemovalForm() {
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [relationship, setRelationship] = useState('')
  const [details, setDetails] = useState('')
  const [website, setWebsite] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [reference, setReference] = useState<string | null>(null)
  const [sending, setSending] = useState(false)
  const summaryRef = useRef<HTMLDivElement>(null)
  const doneRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (Object.keys(errors).length > 0) summaryRef.current?.focus()
  }, [errors])
  useEffect(() => {
    if (reference) doneRef.current?.focus()
  }, [reference])

  async function submit(event: FormEvent) {
    event.preventDefault()
    const found: Record<string, string> = {}
    if (!fullName.trim()) found.full_name = 'Enter your full name.'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) found.email = 'Enter an email address so we can reply.'
    if (!relationship) found.relationship = 'Choose how you are connected to the Faculty.'
    if (details.trim().length < 10) found.details = 'Tell us what to remove or correct, and where it appears.'
    setErrors(found)
    if (Object.keys(found).length > 0) return

    setSending(true)
    try {
      const result = await apiPost<{ reference: string }>('/privacy/requests/', {
        full_name: fullName.trim(),
        email: email.trim(),
        relationship,
        details: details.trim(),
        website,
      })
      setReference(result?.reference ?? null)
    } catch (err) {
      if (err instanceof ApiError && err.status === 429) {
        setErrors({ form: 'You have sent several requests in a short time. Wait an hour, then try again.' })
      } else if (err instanceof ApiError && err.status === 400) {
        const fieldErrors: Record<string, string> = {}
        for (const [key, messages] of Object.entries(err.fields)) fieldErrors[key] = messages[0]
        setErrors(Object.keys(fieldErrors).length > 0 ? fieldErrors : { form: err.message })
      } else {
        setErrors({ form: "Your request wasn't sent. Check your connection, then try again." })
      }
    } finally {
      setSending(false)
    }
  }

  if (reference) {
    return (
      <div ref={doneRef} tabIndex={-1} className="card space-y-3 p-6 outline-none sm:p-8" role="status">
        <p className="flex items-center gap-2 text-lg font-bold text-success">
          <CheckCircle2 size={ICON.lg} aria-hidden /> Request received
        </p>
        <p>
          Your reference is <span className="select-all font-mono font-bold">{reference}</span>. A BASSA super admin
          will reply to {email} once your request has been handled.
        </p>
      </div>
    )
  }

  const errorText = (key: string) =>
    errors[key] ? (
      <p id={`${key}-error`} className="mt-1.5 text-sm font-semibold text-signal">
        {errors[key]}
      </p>
    ) : null
  const describedBy = (key: string) => (errors[key] ? `${key}-error` : undefined)
  const border = (key: string) => (errors[key] ? 'border-signal' : 'border-line')

  return (
    <form onSubmit={submit} noValidate className="card space-y-5 p-6 sm:p-8">
      {Object.keys(errors).length > 0 && (
        <div ref={summaryRef} tabIndex={-1} role="alert" className="rounded-xl border-2 border-signal p-4">
          <p className="font-bold text-signal">Please fix the following:</p>
          <ul className="mt-1 list-disc pl-5 text-signal">
            {Object.values(errors).map((text) => (
              <li key={text}>{text}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="full-name" className="mb-1.5 block font-semibold">Full name</label>
          <input id="full-name" autoComplete="name" maxLength={120} value={fullName} onChange={(e) => setFullName(e.target.value)} aria-describedby={describedBy('full_name')} aria-invalid={Boolean(errors.full_name)} className={`${inputClass} ${border('full_name')}`} />
          {errorText('full_name')}
        </div>
        <div>
          <label htmlFor="privacy-email" className="mb-1.5 block font-semibold">Email</label>
          <input id="privacy-email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" value={email} onChange={(e) => setEmail(e.target.value)} aria-describedby={describedBy('email')} aria-invalid={Boolean(errors.email)} className={`${inputClass} ${border('email')}`} />
          {errorText('email')}
        </div>
      </div>

      <div>
        <label htmlFor="relationship" className="mb-1.5 block font-semibold">You are a</label>
        <select id="relationship" value={relationship} onChange={(e) => setRelationship(e.target.value)} aria-describedby={describedBy('relationship')} aria-invalid={Boolean(errors.relationship)} className={`${inputClass} ${border('relationship')}`}>
          <option value="">Choose one</option>
          {RELATIONSHIPS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        {errorText('relationship')}
      </div>

      <div>
        <label htmlFor="details" className="mb-1 block font-semibold">What should we remove or correct?</label>
        <p id="details-help" className="mb-2 text-sm text-fg-muted">For example: "My photo on the Treasurer history page."</p>
        <textarea id="details" rows={4} maxLength={2000} value={details} onChange={(e) => setDetails(e.target.value)} aria-describedby={`details-help${errors.details ? ' details-error' : ''}`} aria-invalid={Boolean(errors.details)} className={`${inputClass} py-3 ${border('details')}`} />
        {errorText('details')}
      </div>

      <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor="privacy-website">Website</label>
        <input id="privacy-website" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
      </div>

      <button type="submit" disabled={sending} className="btn-maroon w-full sm:w-auto disabled:cursor-wait disabled:opacity-70">
        <Send size={ICON.md} aria-hidden />
        {sending ? 'Sending' : 'Send Request'}
      </button>
    </form>
  )
}

/** S21: plain-language privacy notice with a removal request form. */
export default function Privacy() {
  const contact = useSiteContact()
  return (
    <>
      <PageHero
        title="Privacy Notice"
        subtitle="What Bassa collects, why, who sees it, and how to have it removed."
        crumbs={[{ label: 'Privacy Notice' }]}
      />

      <div className="mx-auto max-w-[1100px] space-y-16 px-4 py-12 sm:py-16">
        <section aria-labelledby="summary" className="card flex flex-col gap-5 p-6 sm:flex-row sm:items-center sm:p-8">
          <span className="icon-disc h-16 w-16">
            <ShieldCheck size={ICON.xl} aria-hidden />
          </span>
          <div>
            <h2 id="summary" className="text-2xl font-bold text-heading">The Short Version</h2>
            <p className="mt-1 max-w-prose text-lg">
              Bassa collects as little as it can, never sells or shares your data, shows no adverts and uses no
              tracking cookies. You can ask for anything about you to be removed.
            </p>
            <p className="mt-2 text-sm text-fg-muted">Last updated {LAST_UPDATED}. Bassa follows the Nigeria Data Protection Act 2023.</p>
          </div>
        </section>

        <section aria-labelledby="data-map">
          <SectionHeading id="data-map" title="What We Keep" subtitle="Every kind of personal data on Bassa, in plain words." align="left" />
          <ul className="grid gap-5 md:grid-cols-2">
            {DATA_MAP.map((item) => (
              <li key={item.what} className="card p-6">
                <h3 className="mb-3 text-lg font-bold text-success">{item.what}</h3>
                <dl className="space-y-2 text-sm">
                  {[
                    ['What', item.collected],
                    ['Why', item.why],
                    ['Who sees it', item.who],
                    ['How long', item.howLong],
                  ].map(([term, value]) => (
                    <div key={term}>
                      <dt className="font-semibold">{term}</dt>
                      <dd className="text-fg-muted">{value}</dd>
                    </div>
                  ))}
                </dl>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="device">
          <SectionHeading id="device" title="On Your Device" align="left" />
          <ul className="card max-w-prose list-disc space-y-2 p-6 pl-10">
            {ON_DEVICE.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="rights">
          <SectionHeading id="rights" title="Your Rights" align="left" />
          <div className="card max-w-prose space-y-3 p-6">
            <p>You can ask BASSA to show you, correct or remove personal data about you. You can also withdraw consent for a photo at any time.</p>
            <p>
              Use the form below
              {contact.email && (
                <>
                  , or email{' '}
                  <a href={`mailto:${contact.email}`} className="font-semibold text-link hover:underline">{contact.email}</a>
                </>
              )}
              .
            </p>
          </div>
        </section>

        <section aria-labelledby="removal">
          <SectionHeading id="removal" title="Request Removal or Correction" subtitle="Only BASSA super admins can read these requests." align="left" />
          <div className="max-w-2xl">
            <RemovalForm />
          </div>
        </section>
      </div>
    </>
  )
}
