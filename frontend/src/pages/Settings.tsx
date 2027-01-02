import { Activity, ChevronRight, CircleUser, Download, Fingerprint, IdCard, KeyRound, LifeBuoy, LogOut, Megaphone, ShieldCheck, Trash2, UserPen } from 'lucide-react'
import { useState } from 'react'
import type { ReactNode } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import InstallApp from '../components/layout/InstallApp'
import DeleteAccount from '../components/settings/DeleteAccount'
import EditProfile from '../components/settings/EditProfile'
import { MyActivity, MyVoice } from '../components/settings/History'
import Password from '../components/settings/Password'
import Passkeys from '../components/settings/Passkeys'
import PersonalDetails from '../components/settings/PersonalDetails'
import GlassPill from '../components/ui/GlassPill'
import MenuItem from '../components/ui/MenuItem'
import { adminRole } from '../lib/adminRole'
import { adminUrl } from '../lib/adminSite'
import { ICON } from '../lib/icons'
import { useMediaQuery } from '../lib/usePageScroll'
import type { SignedInMe } from '../lib/types'
import { useAuth } from '../lib/useAuth'

const SECTIONS: { id: string; label: string; icon: typeof IdCard; show: (me: SignedInMe) => ReactNode }[] = [
  { id: 'profile', label: 'Edit profile', icon: UserPen, show: (me) => <EditProfile me={me} /> },
  { id: 'details', label: 'Personal details', icon: IdCard, show: (me) => <PersonalDetails me={me} /> },
  { id: 'password', label: 'Password', icon: KeyRound, show: () => <Password /> },
  { id: 'fingerprint', label: 'Fingerprint and face', icon: Fingerprint, show: () => <Passkeys /> },
  { id: 'voice', label: 'Voice and blog posts', icon: Megaphone, show: () => <MyVoice /> },
  { id: 'activity', label: 'Votes and entries', icon: Activity, show: () => <MyActivity /> },
  { id: 'delete', label: 'Delete account', icon: Trash2, show: () => <DeleteAccount /> },
]

/** Private settings. What others see is the profile page, /people/<handle>. */
export default function Settings() {
  const { me, logout } = useAuth()
  const navigate = useNavigate()
  const { section: wanted } = useParams()
  // Wide screens have the list and a section side by side; phones show one at a time.
  const wide = useMediaQuery('(min-width: 768px)')
  const [problem, setProblem] = useState<string | null>(null)
  if (!me?.authenticated) return null

  const open = SECTIONS.find((s) => s.id === wanted)
  if (wanted && !open) return <Navigate to="/settings" replace />
  const section = open ?? (wide ? SECTIONS[0] : undefined)

  async function signOut() {
    setProblem(null)
    try {
      await logout()
      navigate('/', { replace: true })
    } catch {
      setProblem('You are still signed in. Check your connection and try again.')
    }
  }

  return (
    <div className="mx-auto max-w-[1000px] px-4 py-4 sm:px-8 sm:py-8">
      {(wide || !section) && <h1 className="mb-4 px-4 text-3xl font-bold text-heading md:px-0">Settings</h1>}
      <div className="md:grid md:grid-cols-[260px_1fr] md:items-start md:gap-6">
        {(wide || !section) && (
          <nav aria-label="Settings" className="relative isolate rounded-card bg-card p-2 shadow-card">
            <GlassPill className="rounded-2xl" />
            <ul>
              {SECTIONS.map((s) => (
                <MenuItem
                  key={s.id}
                  icon={s.icon}
                  to={`/settings/${s.id}`}
                  current={section?.id === s.id}
                  after={<ChevronRight size={ICON.sm} className="shrink-0 text-fg-muted md:hidden" aria-hidden />}
                >
                  {s.label}
                </MenuItem>
              ))}
            </ul>
            <ul className="mt-2 border-t border-line pt-2">
              {me.can_open_control && (
                <MenuItem icon={ShieldCheck} href={adminUrl}>
                  Switch to {adminRole(me)}
                </MenuItem>
              )}
              {me.handle && (
                <MenuItem icon={CircleUser} to={`/people/${me.handle}`}>
                  My profile
                </MenuItem>
              )}
              <MenuItem icon={LifeBuoy} to="/help">
                Help and support
              </MenuItem>
              {/* Phones have this in the More menu, which wide screens do not show. */}
              {wide && (
                <InstallApp>
                  {(install) =>
                    install && (
                      <MenuItem icon={Download} onClick={install}>
                        Install app
                      </MenuItem>
                    )
                  }
                </InstallApp>
              )}
              <MenuItem icon={LogOut} onClick={() => void signOut()}>
                Log out
              </MenuItem>
            </ul>
            {problem && (
              <p role="alert" className="px-4 py-2 font-semibold text-signal">
                {problem}
              </p>
            )}
          </nav>
        )}
        {section && (
          <section aria-labelledby="settings-section">
            <div className="rounded-card bg-card p-5 shadow-card sm:p-8">
              <h2 id="settings-section" className="mb-5 text-2xl font-bold text-heading">
                {section.label}
              </h2>
              {section.show(me)}
            </div>
          </section>
        )}
      </div>
    </div>
  )
}
