import { ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import CodeForm, { problemText } from '../components/control/CodeForm'
import { ErrorState, SkeletonText } from '../components/ui/States'
import { adminUrl } from '../lib/adminSite'
import { apiPost, useApi } from '../lib/api'
import { formatDate } from '../lib/format'
import { ICON } from '../lib/icons'
import type { AdminInvitation, Me } from '../lib/types'
import { useAuth } from '../lib/useAuth'

/** Accept or turn down an admin role. It is added to the account the person already uses. */
export default function Invitation() {
  const { me } = useAuth()
  const { data, error, retry } = useApi<{ results: AdminInvitation[] }>('/auth/invitations/')

  return (
    <div className="mx-auto max-w-md space-y-4 px-4 py-6 sm:py-12">
      {!data && !error && <SkeletonText lines={5} />}
      {error && !data && <ErrorState onRetry={retry} />}
      {data?.results.map((invitation) => <Offer key={invitation.id} invitation={invitation} onClosed={retry} />)}
      {data?.results.length === 0 && (
        <section className="rounded-card bg-card p-6 shadow-card">
          <h1 className="text-2xl font-bold text-heading">No invitation waiting</h1>
          <p className="mt-2 text-fg-muted">
            {me?.authenticated && me.email_verified === false
              ? 'Confirm your email first. Then your invitation shows here.'
              : `It may have been used or cancelled, or it was sent to another email. You are signed in as ${me?.authenticated ? me.email : ''}.`}
          </p>
          <Link to="/settings/details" className="btn-outline mt-5">
            My details
          </Link>
        </section>
      )}
    </div>
  )
}

function Offer({ invitation, onClosed }: { invitation: AdminInvitation; onClosed: () => void }) {
  const { me, refreshMe } = useAuth()
  const [step, setStep] = useState<'offer' | 'code'>('offer')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const path = `/auth/invitations/${invitation.id}/`

  async function answer(accept: boolean) {
    if (!accept && !window.confirm(`Turn down the ${invitation.role} invitation?`)) return
    setBusy(true)
    setProblem(null)
    try {
      await apiPost(path, { accept })
      if (accept) setStep('code')
      else onClosed()
    } catch (err) {
      setProblem(problemText(err))
    }
    setBusy(false)
  }

  return (
    <section className="rounded-card bg-card p-6 shadow-card">
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-link/15 text-link">
        <ShieldCheck size={ICON.lg} aria-hidden />
      </span>
      <h1 className="mt-4 text-2xl font-bold text-heading">
        {step === 'offer' ? `You're invited to be ${invitation.role}` : 'Check your email'}
      </h1>
      {step === 'offer' ? (
        <>
          <p className="mt-2 text-fg">
            {invitation.invited_by} would like you to look after {invitation.does}.
          </p>
          <p className="mt-2 text-fg-muted">
            You keep this account, your password and your posts. Open until {formatDate(invitation.expires_at)}.
          </p>
          {problem && (
            <p role="alert" className="mt-4 font-semibold text-signal">
              {problem}
            </p>
          )}
          <div className="mt-6 flex gap-3">
            <button type="button" disabled={busy} onClick={() => void answer(true)} className="btn-maroon flex-1">
              {busy ? 'Sending code…' : 'Accept'}
            </button>
            <button type="button" disabled={busy} onClick={() => void answer(false)} className="btn-outline">
              No thanks
            </button>
          </div>
        </>
      ) : (
        <div className="mt-4">
          <CodeForm
            email={me?.authenticated ? me.email : ''}
            button="Confirm and open admin page"
            onResend={async () => void (await apiPost(path, { accept: true }))}
            onConfirm={async (code) => {
              await apiPost<Me>(`${path}confirm/`, { code })
              void refreshMe()
              window.location.assign(adminUrl)
            }}
          />
          <button type="button" onClick={() => setStep('offer')} className="min-h-11 w-full rounded-full font-semibold text-fg-muted hover:bg-fg/5 hover:text-fg">
            Cancel
          </button>
        </div>
      )}
    </section>
  )
}
