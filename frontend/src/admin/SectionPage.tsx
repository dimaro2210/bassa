import { useLocation, useSearchParams } from 'react-router-dom'
import AdminsCard from '../components/control/AdminsCard'
import AlertPanel from '../components/control/AlertPanel'
import CommercialsCard from '../components/control/CommercialsCard'
import ConnectionsCard from '../components/control/ConnectionsCard'
import CreativePanel from '../components/control/CreativePanel'
import ElectoralPanel from '../components/control/ElectoralPanel'
import HelpCard from '../components/control/HelpCard'
import MembersCard from '../components/control/MembersCard'
import RecordsCard from '../components/control/RecordsCard'
import ReportsCard from '../components/control/ReportsCard'
import SiteDetailsCard from '../components/control/SiteDetailsCard'
import SoftwarePanel from '../components/control/SoftwarePanel'
import StudentListCard from '../components/control/StudentListCard'
import StudentsCard from '../components/control/StudentsCard'
import type { StudentFilter } from '../components/control/StudentsCard'
import AreaCards from './AreaCards'
import type { Area, Section } from './areas'
import Dashboard from './Dashboard'
import FeedPanel from './FeedPanel'

/** The working part of each admin page. */
export default function SectionPage({ area, section, others }: { area: Area; section: Section; others: Area[] }) {
  const [params] = useSearchParams()
  const create = (useLocation().state as { create?: boolean } | null)?.create === true
  if (section.id === 'overview') 
    return (
      <div className="space-y-4">
        {others.length > 0 && <AreaCards areas={others} />}
        <Dashboard area={area} />
      </div>
    )

  switch (`${area.path}/${section.id}`) {
    case 'super/students':
      return <StudentsCard initialFilter={(params.get('show') ?? '') as StudentFilter} />
    case 'super/reports':
      return <ReportsCard />
    case 'super/help':
      return <HelpCard />
    case 'super/admins':
      return <AdminsCard startCreating={create} />
    case 'super/records':
      return <RecordsCard />
    case 'super/details':
      return <SiteDetailsCard />
    case 'super/connections':
      return <ConnectionsCard />
    case 'super/handover':
      return <SoftwarePanel tab="leadership" />
    case 'super/privacy':
      return <SoftwarePanel tab="privacy" />
    case 'super/activity':
      return <SoftwarePanel tab="audit" />
    case 'creative/feed':
      return <FeedPanel startCreating={create} />
    case 'creative/commercials':
      return <CommercialsCard />
    case 'creative/blog':
    case 'creative/announcements':
    case 'creative/guides':
    case 'creative/showcase':
      return <CreativePanel tab={section.id as 'blog' | 'announcements' | 'guides' | 'showcase'} />
    case 'alert/reports':
      return <AlertPanel tab="safety" />
    case 'alert/voice':
      return <AlertPanel tab="voice" />
    case 'alert/scams':
      return <AlertPanel tab="scams" />
    case 'electoral/members':
      return <MembersCard />
    case 'electoral/students':
      return <StudentListCard />
    default:
      return <ElectoralPanel section={section.id as 'elections' | 'candidates' | 'settings'} />
  }
}
