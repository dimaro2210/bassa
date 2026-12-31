import { CheckCircle2, ExternalLink, Mail, Send } from 'lucide-react'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { useSiteContact } from '../../lib/siteContact'
import { useAuth } from '../../lib/useAuth'

const WEB3FORMS_KEY = (import.meta.env.VITE_WEB3FORMS_KEY as string | undefined)?.trim() ?? ''

const inputClass =
  'min-h-11 w-full rounded-xl border border-line bg-canvas px-3.5 py-2 text-sm text-fg outline-none transition-colors placeholder:text-fg-muted focus:border-link'

/**
 * Email form to the official address, sent through Web3Forms,
 * with a clean mailto fallback if VITE_WEB3FORMS_KEY is not configured yet.
 */
export default function EmailBassaForm({ title = 'Send an Email to BASSA' }: { title?: string }) {
  const contact = useSiteContact()
  const { me } = useAuth()
  const [name, setName] = useState(me?.authenticated ? me.name : '')
  const [email, setEmail] = useState(me?.authenticated ? me.email : '')
  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')
  const [botcheck, setBotcheck] = useState(false)
  const [sending, setSending] = useState(false)
  const [statusMsg, setStatusMsg] = useState<{ error?: boolean; text: string } | null>(null)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!name.trim() || !email.trim() || !message.trim()) {
      setStatusMsg({ error: true, text: 'Enter your name, email address, and message.' })
      return
    }

    const emailSubject = subject.trim() || `Student Enquiry from ${name.trim()}`

    if (!WEB3FORMS_KEY) {
      const mailto = `mailto:${contact.email}?subject=${encodeURIComponent(
        emailSubject,
      )}&body=${encodeURIComponent(`From: ${name.trim()} (${email.trim()})\n\n${message.trim()}`)}`
      window.location.href = mailto
      setStatusMsg({
        text: `Opening your email app addressed to ${contact.email}.`,
      })
      return
    }

    setSending(true)
    setStatusMsg(null)
    try {
      const response = await fetch('https://api.web3forms.com/submit', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          access_key: WEB3FORMS_KEY,
          from_name: 'BASSA Faculty Hub',
          replyto: email.trim(),
          subject: emailSubject,
          name: name.trim(),
          email: email.trim(),
          message: message.trim(),
          botcheck,
        }),
      })
      const result = (await response.json()) as { success?: boolean; message?: string }
      if (result.success) {
        setStatusMsg({
          text: `Your message was sent directly to ${contact.email}.`,
        })
        setSubject('')
        setMessage('')
      } else {
        setStatusMsg({
          error: true,
          text: result.message || 'Could not deliver message via Web3Forms. Try again.',
        })
      }
    } catch {
      setStatusMsg({
        error: true,
        text: `Network error sending email. You can also email ${contact.email} directly.`,
      })
    } finally {
      setSending(false)
    }
  }

  // Nowhere to send it until an admin sets the official email.
  if (!contact.email) return null

  return (
    <form onSubmit={handleSubmit} className="card space-y-4 p-6 sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-4">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-strong text-white">
            <Mail size={20} aria-hidden />
          </span>
          <div>
            <h3 className="text-lg font-bold text-heading">{title}</h3>
            <p className="text-xs text-fg-muted">
              Delivered directly to <span className="font-semibold text-fg">{contact.email}</span>
            </p>
          </div>
        </div>
        {contact.email && (
        <a
          href={`mailto:${contact.email}`}
          className="inline-flex min-h-11 items-center gap-1.5 text-xs font-semibold text-link hover:underline"
        >
          Open Mail App
          <ExternalLink size={13} aria-hidden />
        </a>
        )}
      </div>

      {statusMsg && (
        <div
          role="status"
          className={`flex items-start gap-2 rounded-xl border p-3 text-sm font-medium ${
            statusMsg.error
              ? 'border-signal bg-signal/10 text-signal'
              : 'border-success bg-brand/10 text-success'
          }`}
        >
          {!statusMsg.error && <CheckCircle2 size={18} className="mt-0.5 shrink-0" aria-hidden />}
          <span>{statusMsg.text}</span>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="w3f-name" className="mb-1 block text-xs font-semibold text-fg">
            Your Name *
          </label>
          <input
            id="w3f-name"
            name="name"
            type="text"
            required
            placeholder="Firstname Surname"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="w3f-email" className="mb-1 block text-xs font-semibold text-fg">
            Your Email *
          </label>
          <input
            id="w3f-email"
            name="email"
            type="email"
            required
            placeholder="firstname.surname@student.uat.edu.ng"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={inputClass}
          />
        </div>
      </div>

      <div>
        <label htmlFor="w3f-subject" className="mb-1 block text-xs font-semibold text-fg">
          Subject
        </label>
        <input
          id="w3f-subject"
          name="subject"
          type="text"
          placeholder="e.g. Faculty Dues, Portal Registration, IT Defense Enquiry"
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          className={inputClass}
        />
      </div>

      <div>
        <label htmlFor="w3f-message" className="mb-1 block text-xs font-semibold text-fg">
          Message *
        </label>
        <textarea
          id="w3f-message"
          name="message"
          rows={4}
          required
          placeholder="Write your question, complaint, or message for BASSA..."
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          className={`${inputClass} py-2.5`}
        />
      </div>

      <input
        type="checkbox"
        name="botcheck"
        checked={botcheck}
        onChange={(e) => setBotcheck(e.target.checked)}
        className="hidden"
        tabIndex={-1}
        aria-hidden
      />

      <button type="submit" disabled={sending} className="btn-maroon w-full sm:w-auto">
        <Send size={15} aria-hidden />
        {sending ? 'Sending Email...' : `Send to ${contact.email}`}
      </button>
    </form>
  )
}
