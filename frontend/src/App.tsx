import { Route, Routes } from 'react-router-dom'
import RequireAuth from './components/auth/RequireAuth'
import Layout from './components/layout/Layout'
import GreetingPreloader from './components/ui/components-preloaders-greetings'
import About from './pages/About'
import Account from './pages/Account'
import AdminSetup from './pages/AdminSetup'
import Alumni from './pages/Alumni'
import Blog from './pages/Blog'
import BlogPost from './pages/BlogPost'
import Constitution from './pages/Constitution'
import ControlCenter from './pages/ControlCenter'
import DepartmentDetail from './pages/DepartmentDetail'
import Departments from './pages/Departments'
import Executives from './pages/Executives'
import Guide from './pages/Guide'
import Guides from './pages/Guides'
import Home from './pages/Home'
import LeaderProfile from './pages/LeaderProfile'
import Leaders from './pages/Leaders'
import Login from './pages/Login'
import NotFound from './pages/NotFound'
import OfficeHistory from './pages/OfficeHistory'
import Privacy from './pages/Privacy'
import Publications from './pages/Publications'
import Scams from './pages/Scams'
import Search from './pages/Search'
import Showcase from './pages/Showcase'
import StaffDirectory from './pages/StaffDirectory'
import StaffProfile from './pages/StaffProfile'
import StartHere from './pages/StartHere'
import Terms from './pages/Terms'
import Voice from './pages/Voice'
import VoiceStatus from './pages/VoiceStatus'
import VoiceSubmitted from './pages/VoiceSubmitted'
import Voting from './pages/Voting'

// Routes follow the screen list in the BASSA blueprint (section 2).
export default function App() {
  return (
    <>
      <GreetingPreloader />
      <Routes>
      <Route element={<Layout />}>
        {/* Public guest routes: limited essentials only */}
        <Route index element={<Home />} /> {/* S1 */}
        <Route path="about" element={<About />} /> {/* S3 */}
        <Route path="publications" element={<Publications />} /> {/* Public Information & Digital Bills */}
        <Route path="alert" element={<Scams />} /> {/* S14: Safety Alert */}
        <Route path="scams" element={<Scams />} /> {/* S14 alias */}
        <Route path="privacy" element={<Privacy />} /> {/* S21 */}
        <Route path="terms" element={<Terms />} />
        <Route path="login" element={<Login />} /> {/* A1 */}

        {/* Authenticated student & member routes */}
        <Route element={<RequireAuth />}>
          <Route path="start" element={<StartHere />} /> {/* S2 */}
          <Route path="departments" element={<Departments />} /> {/* S4 */}
          <Route path="departments/:slug" element={<DepartmentDetail />} /> {/* S5 */}
          <Route path="constitution" element={<Constitution />} /> {/* S6 */}
          <Route path="leadership/staff" element={<StaffDirectory />} /> {/* S7 */}
          <Route path="leadership/staff/:id" element={<StaffProfile />} /> {/* S8 */}
          <Route path="search" element={<Search />} /> {/* S18 */}

          <Route path="executives" element={<Executives />} />
          <Route path="voting" element={<Voting />} />
          <Route path="showcase" element={<Showcase />} />
          <Route path="alumni" element={<Alumni />} />
          <Route path="leadership/students" element={<Leaders />} /> {/* S9 */}
          <Route path="leadership/students/people/:id" element={<LeaderProfile />} /> {/* S11 */}
          <Route path="leadership/students/:office" element={<OfficeHistory />} /> {/* S10 */}
          <Route path="tutorials" element={<Guides />} /> {/* S12 */}
          <Route path="tutorials/:slug" element={<Guide />} /> {/* S13 */}
          <Route path="voice" element={<Voice />} /> {/* S15 */}
          <Route path="voice/submitted" element={<VoiceSubmitted />} /> {/* S16 */}
          <Route path="voice/status" element={<VoiceStatus />} /> {/* S17 */}
          <Route path="account" element={<Account />} />
          <Route path="control" element={<ControlCenter />} />
          <Route path="control/setup" element={<AdminSetup />} />

          <Route path="blog" element={<Blog />} /> {/* S19 */}
          <Route path="blog/:slug" element={<BlogPost />} /> {/* S20 */}
        </Route>
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
    </>
  )
}
