import { Navigate, Route, Routes, useParams } from 'react-router-dom'
import { useAuth } from '../lib/useAuth'
import AccountPage from './AccountPage'
import { AREAS, menuFor } from './areas'
import SectionPage from './SectionPage'
import Shell from './Shell'
import { DeviceCode, NotAnAdmin, Setup, SignIn } from './SignIn'

export default function AdminApp() {
  const { me } = useAuth()

  if (me === null)
    return (
      <p role="status" className="flex min-h-dvh items-center justify-center text-fg-muted">
        Loading…
      </p>
    )
  if (!me.authenticated) return <SignIn />
  if (me.must_change_password) return <Setup />
  if (me.admin_code_needed) return <DeviceCode />
  const areas = AREAS.filter((area) => me.admin_branches?.includes(area.branch))
  if (areas.length === 0) return <NotAnAdmin />

  return (
    <Routes>
      <Route path=":area/:section" element={<Page />} />
      <Route path="super/students/:account" element={<Page />} />
      <Route path="*" element={<Navigate to={`/${areas[0].path}/overview`} replace />} />
    </Routes>
  )
}

function Page() {
  const { me } = useAuth()
  const { area = 'super', section: sectionId = 'students', account } = useParams()
  const branches = me?.authenticated ? (me.admin_branches ?? []) : []
  const areas = AREAS.filter((a) => branches.includes(a.branch))
  const found = areas.find((a) => a.path === area)
  if (!found) return <Navigate to={`/${areas[0].path}/overview`} replace />
  const menu = menuFor(areas)
  const section = menu.find((group) => group.area === found)?.sections.find((s) => s.id === sectionId)
  if (!section) return <Navigate to={`/${areas[0].path}/overview`} replace />
  // A Super admin's overview covers the other areas too.
  const others = found.branch === 'software' ? areas.filter((a) => a !== found) : []
  return (
    <Shell menu={menu} area={found} section={section} bare={Boolean(account)}>
      {account ? <AccountPage key={account} id={account} /> : <SectionPage key={`${found.path}/${section.id}`} area={found} section={section} others={others} />}
    </Shell>
  )
}
