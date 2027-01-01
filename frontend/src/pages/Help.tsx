import { BookOpen, ChevronDown, Mail, ShieldAlert } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { problemText } from '../components/control/CodeForm'
import { field } from '../components/control/styles'
import WhatsAppSupport from '../components/layout/WhatsAppSupport'
import MenuItem from '../components/ui/MenuItem'
import { apiPost, useApi } from '../lib/api'
import { formatDate } from '../lib/format'
import { ICON } from '../lib/icons'
import { useRealtimeRefresh } from '../lib/realtime'
import { useSiteContact } from '../lib/siteContact'
import type { MyHelpMessage } from '../lib/types'
import { useAuth } from '../lib/useAuth'

const link = 'font-semibold text-link underline'

const QUESTIONS: { q: string; a: ReactNode }[] = [
  {
    q: 'I did not get my 6-digit code',
    a: 'Look in your spam folder first. The code lasts 15 minutes. You can ask for another after a minute, up to 5 times an hour. Check that you typed your email correctly.',
  },
  {
    q: 'I forgot my password',
    a: (
      <>
        On the{' '}
        <Link to="/login" className={link}>
          log in page
        </Link>
        , choose Forgot password. We email you a code, and you choose a new password.
      </>
    ),
  },
  {
    q: 'My BASSA membership is still being checked',
    a: 'An admin compares your matric number with the faculty list. You get a notification and an email when it is done. If it was refused, you can read why and ask again in Settings, under Personal details.',
  },
  {
    q: 'How do I change my username or photo?',
    a: (
      <>
        Open{' '}
        <Link to="/settings/profile" className={link}>
          Settings, Edit profile
        </Link>
        . Your username is how others find and mention you.
      </>
    ),
  },
  {
    q: 'Who can see my phone number and email?',
    a: 'Only you and BASSA admins. Other members see your name, username, photo, bio, department, level and posts.',
  },
  {
    q: 'How do I report an account?',
    a: 'Open their profile or one of their posts, tap the three dots, then Report account. They are not told who reported them.',
  },
  {
    q: 'How do I delete my post or comment?',
    a: 'Tap the three dots on your post, then Delete. For a comment, tap the bin beside it. This cannot be undone.',
  },
]

const TOPICS = [
  ['ACCOUNT', 'Signing in or my account'],
  ['MEMBERSHIP', 'My BASSA membership'],
  ['POSTS', 'Posts, comments or profiles'],
  ['PROBLEM', 'Something is not working'],
  ['OTHER', 'Something else'],
]

/** Answers to common questions, and a message to the people who run BASSA. */
export default function Help() {
  const { me } = useAuth()
  const { hash } = useLocation()
  const contact = useSiteContact()
  const signedIn = me?.authenticated === true
  const mine = useApi<{ results: MyHelpMessage[] }>(signedIn ? '/support/help/mine/' : null)
  useRealtimeRefresh('mention', () => {
    if (signedIn) mine.refreshSilent()
  })
  const messages = mine.data?.results ?? []

  useEffect(() => {
    if (hash === '#mine' && mine.data) document.getElementById('mine')?.scrollIntoView({ block: 'start' })
  }, [hash, mine.data])

  return (
    <div className="mx-auto max-w-2xl space-y-10 px-4 py-6 sm:py-10">
      <header>
        <h1 className="text-3xl font-bold text-heading sm:text-4xl">Help and support</h1>
        <p className="mt-2 text-lg text-fg-muted">Find an answer, or write to us.</p>
      </header>

      <section aria-labelledby="questions">
        <h2 id="questions" className="mb-3 text-xl font-bold text-heading">
          Common questions
        </h2>
        <div className="divide-y divide-line rounded-card bg-card px-5 shadow-card">
          {QUESTIONS.map(({ q, a }) => (
            <details key={q} className="group">
              <summary className="flex min-h-14 cursor-pointer list-none py-3 items-center justify-between gap-4 font-semibold text-fg [&::-webkit-details-marker]:hidden">
                {q}
                <ChevronDown size={ICON.md} className="shrink-0 text-fg-muted transition-transform group-open:rotate-180" aria-hidden />
              </summary>
              <p className="pb-5 leading-relaxed text-fg-muted">{a}</p>
            </details>
          ))}
        </div>
      </section>

      {messages.length > 0 && (
        <section id="mine" aria-labelledby="my-messages" className="scroll-mt-24">
          <h2 id="my-messages" className="mb-3 text-xl font-bold text-heading">
            Your messages
          </h2>
          <ul className="space-y-3">
            {messages.map((message) => (
              <li key={message.id} className="rounded-card bg-card p-5 shadow-card">
                <p className="text-sm text-fg-muted">
                  {message.topic}, {formatDate(message.created_at)}
                </p>
                <p className="mt-1 whitespace-pre-line text-fg [overflow-wrap:anywhere]">{message.message}</p>
                {message.replied_at ? (
                  <div className="mt-4 rounded-2xl bg-canvas p-4">
                    <p className="text-sm font-semibold text-fg-muted">BASSA replied, {formatDate(message.replied_at)}</p>
                    <p className="mt-1 whitespace-pre-line text-fg [overflow-wrap:anywhere]">{message.reply}</p>
                  </div>
                ) : (
                  <p className="mt-3 font-semibold text-fg-muted">Waiting for a reply</p>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="write">
        <h2 id="write" className="mb-3 text-xl font-bold text-heading">
          Write to us
        </h2>
        {me && <AskForm key={String(signedIn)} signedIn={signedIn} email={me.authenticated ? me.email : ''} onSent={mine.retry} />}
      </section>

      <section aria-labelledby="other-ways">
        <h2 id="other-ways" className="mb-3 text-xl font-bold text-heading">
          Other ways
        </h2>
        <WhatsAppSupport>
          {(openWhatsApp) => (
            <ul className="rounded-card bg-card p-2 shadow-card">
              <MenuItem icon={ShieldAlert} to="/alert">
                Safety Alert: bullying, threats or harassment
              </MenuItem>
              {signedIn && (
                <MenuItem icon={BookOpen} to="/tutorials">
                  Guides for the UAT portal, fees and registration
                </MenuItem>
              )}
              {openWhatsApp && (
                <MenuItem icon={Mail} onClick={openWhatsApp}>
                  WhatsApp
                </MenuItem>
              )}
              {contact.email && (
                <MenuItem icon={Mail} href={`mailto:${contact.email}`}>
                  {contact.email}
                </MenuItem>
              )}
            </ul>
          )}
        </WhatsAppSupport>
      </section>
    </div>
  )
}

function AskForm({ signedIn, email: known, onSent }: { signedIn: boolean; email: string; onSent: () => void }) {
  const [topic, setTopic] = useState('')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [trap, setTrap] = useState('')
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<{ bad?: boolean; text: string } | null>(null)

  async function send(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setNote(null)
    try {
      await apiPost('/support/help/', { topic, message: message.trim(), name: name.trim(), email: email.trim(), website: trap })
      setTopic('')
      setMessage('')
      setNote({ text: signedIn ? 'Sent. The reply shows here, and comes to your email.' : 'Sent. We will reply to your email.' })
      onSent()
    } catch (error) {
      setNote({ bad: true, text: problemText(error) })
    }
    setBusy(false)
  }

  return (
    <form onSubmit={send} className="space-y-4 rounded-card bg-card p-5 shadow-card">
      {!signedIn && (
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block font-semibold text-fg">Your name</span>
            <input required maxLength={120} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} className={field} />
          </label>
          <label className="block">
            <span className="mb-1 block font-semibold text-fg">Email for our reply</span>
            <input required type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={field} />
          </label>
        </div>
      )}
      <label className="block">
        <span className="mb-1 block font-semibold text-fg">What is it about?</span>
        <select required value={topic} onChange={(e) => setTopic(e.target.value)} className={field}>
          <option value="">Choose one</option>
          {TOPICS.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label className="block">
        <span className="mb-1 block font-semibold text-fg">Your message</span>
        <textarea
          required
          rows={5}
          minLength={10}
          maxLength={2000}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          className={`${field} py-3`}
        />
        <span className="mt-1 block text-sm text-fg-muted">Never send us your password or a code.{signedIn && known ? ` We reply to ${known}.` : ''}</span>
      </label>
      <input
        tabIndex={-1}
        aria-hidden
        autoComplete="off"
        name="website"
        value={trap}
        onChange={(e) => setTrap(e.target.value)}
        className="absolute -left-[9999px] h-px w-px"
      />
      {note && (
        <p role={note.bad ? 'alert' : 'status'} className={`font-semibold ${note.bad ? 'text-signal' : 'text-success'}`}>
          {note.text}
        </p>
      )}
      <button type="submit" disabled={busy} className="btn-maroon w-full sm:w-auto">
        {busy ? 'Sending…' : 'Send message'}
      </button>
    </form>
  )
}
