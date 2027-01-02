import { BadgeCheck, Clock } from 'lucide-react'
import { useState } from 'react'
import { apiPost } from '../../lib/api'
import { ICON } from '../../lib/icons'
import type { Membership } from '../../lib/types'
import { useAuth } from '../../lib/useAuth'
import MembershipForm from './MembershipForm'

/** Where this account stands, and a way to ask to be verified. */
export default function MembershipCard({ membership }: { membership: Membership }) {
  const { refreshMe } = useAuth()
  const [asking, setAsking] = useState(false)
  const { status } = membership

  if (status === 'VERIFIED_BASSA_MEMBER' || status === 'ALUMNI')
    return (
      <p className="mt-4 flex items-center gap-2 font-semibold text-success">
        <BadgeCheck size={ICON.md} aria-hidden /> {membership.label}
      </p>
    )
  if (status === 'PENDING_REVIEW')
    return (
      <p className="mt-4 flex items-start gap-3 rounded-2xl bg-canvas p-4 text-fg">
        <Clock size={ICON.md} className="mt-0.5 shrink-0 text-fg-muted" aria-hidden />
        <span>
          <strong>Your membership is being checked.</strong> An admin will compare {membership.matric_number} with the faculty's
          records. You get a notification and an email.
        </span>
      </p>
    )
  return (
    <div className="mt-4 rounded-2xl bg-canvas p-4">
      {status === 'REJECTED' ? (
        <p className="text-fg">
          <strong>Your BASSA membership could not be verified.</strong> {membership.reason}
        </p>
      ) : (
        <p className="text-fg">
          <strong>You have a Non-BASSA account.</strong> Are you a BASSA member?
        </p>
      )}
      {asking ? (
        <div className="mt-4 max-w-md">
          <MembershipForm
            button="Ask to be verified"
            onSubmit={async (details) => {
              await apiPost('/auth/membership/', details)
              await refreshMe()
            }}
          />
          <button type="button" onClick={() => setAsking(false)} className="mt-2 min-h-11 w-full rounded-full font-semibold text-fg-muted hover:bg-fg/5 hover:text-fg">
            Cancel
          </button>
        </div>
      ) : (
        <button type="button" onClick={() => setAsking(true)} className="btn-outline mt-3">
          {status === 'REJECTED' ? 'Correct my details' : 'Verify my membership'}
        </button>
      )}
    </div>
  )
}
