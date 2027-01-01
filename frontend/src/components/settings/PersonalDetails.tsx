import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { apiPatchForm, useApi } from '../../lib/api'
import { formatDate } from '../../lib/format'
import type { DepartmentSummary, SignedInMe } from '../../lib/types'
import { useAuth } from '../../lib/useAuth'
import MembershipCard from '../auth/MembershipCard'
import { problemText } from '../control/CodeForm'
import { field } from '../control/styles'
import SaveBar from './SaveBar'
import type { Note } from './SaveBar'

/** Details only the person and BASSA admins see. */
export default function PersonalDetails({ me }: { me: SignedInMe }) {
  const { refreshMe } = useAuth()
  const { data: departments } = useApi<DepartmentSummary[]>(me.student ? '/departments/' : null)
  const [phone, setPhone] = useState(me.phone ?? '')
  const [whatsapp, setWhatsapp] = useState(me.whatsapp ?? '')
  const [level, setLevel] = useState(me.student?.level ?? '')
  const [department, setDepartment] = useState(me.student?.department ?? '')
  const [saving, setSaving] = useState(false)
  const [note, setNote] = useState<Note>(null)

  async function save(event: FormEvent) {
    event.preventDefault()
    setSaving(true)
    setNote(null)
    try {
      const form = new FormData()
      form.append('phone', phone.trim())
      form.append('whatsapp', whatsapp.trim())
      if (me.student) {
        form.append('level', level)
        if (department) form.append('department', department)
      }
      await apiPatchForm('/auth/profile/', form)
      await refreshMe()
      setNote({ text: 'Saved' })
    } catch (error) {
      setNote({ bad: true, text: problemText(error) })
    }
    setSaving(false)
  }

  const fixed = [
    ['Email', me.email],
    ['Matric number', me.student?.matric_number],
    ['Joined', formatDate(me.date_joined)],
    ['Admin role', me.roles.filter((role) => role !== 'Student' && role !== 'Alumni').join(', ')],
  ].filter(([, value]) => value)

  return (
    <div className="space-y-6">
      <p className="text-fg-muted">
        Other members never see your email, phone, WhatsApp or matric number.{me.student && ' Your department and level are on your profile.'}
      </p>
      {me.membership && !me.can_open_control && <MembershipCard membership={me.membership} />}
      {me.email_verified === false && (
        <p className="rounded-2xl bg-signal/10 p-4 text-fg">
          Your email is not confirmed yet, so you cannot vote.{' '}
          <Link to="/login?next=%2Fsettings%2Fdetails" className="inline-flex min-h-11 items-center font-semibold text-link underline">
            Confirm it now
          </Link>
        </p>
      )}
      <dl className="divide-y divide-line rounded-2xl bg-canvas px-4">
        {fixed.map(([label, value]) => (
          <div key={label} className="flex flex-wrap justify-between gap-x-6 gap-y-0.5 py-3">
            <dt className="text-fg-muted">{label}</dt>
            <dd className="font-semibold text-fg [overflow-wrap:anywhere]">{value}</dd>
          </div>
        ))}
      </dl>
      <form onSubmit={save} className="space-y-6">
        <div className="grid gap-6 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block font-semibold text-fg">Phone</span>
            <input type="tel" autoComplete="tel" maxLength={30} value={phone} onChange={(e) => setPhone(e.target.value)} className={field} />
          </label>
          <label className="block">
            <span className="mb-1 block font-semibold text-fg">WhatsApp</span>
            <input type="tel" maxLength={30} value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} className={field} />
          </label>
          {me.student && (
            <>
              <label className="block">
                <span className="mb-1 block font-semibold text-fg">Department</span>
                <select value={department} onChange={(e) => setDepartment(e.target.value)} className={field}>
                  {!department && <option value="">Not listed</option>}
                  {departments?.map((d) => (
                    <option key={d.slug} value={d.slug}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block font-semibold text-fg">Level</span>
                <select value={level} onChange={(e) => setLevel(e.target.value)} className={field}>
                  {['100L', '200L', '300L', '400L', '500L'].map((l) => (
                    <option key={l}>{l}</option>
                  ))}
                </select>
              </label>
            </>
          )}
        </div>
        <SaveBar saving={saving} note={note} />
      </form>
    </div>
  )
}
