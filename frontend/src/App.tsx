import { lazy, useEffect } from 'react'
import { Navigate, Route, Routes, useSearchParams } from 'react-router-dom'
import { adminUrl } from './lib/adminSite'
import { useAuth } from './lib/useAuth'
import RequireAuth from './components/auth/RequireAuth'
import Layout from './components/layout/Layout'
import GreetingPreloader from './components/ui/components-preloaders-greetings'
import Home from './pages/Home'

// Each page is its own download, so opening one does not fetch them all.
const About = lazy(() => import('./pages/About'))
const Alumni = lazy(() => import('./pages/Alumni'))
const Blog = lazy(() => import('./pages/Blog'))
const BlogPost = lazy(() => import('./pages/BlogPost'))
const Constitution = lazy(() => import('./pages/Constitution'))
const DepartmentDetail = lazy(() => import('./pages/DepartmentDetail'))
const Departments = lazy(() => import('./pages/Departments'))
const Executives = lazy(() => import('./pages/Executives'))
const Guide = lazy(() => import('./pages/Guide'))
const Guides = lazy(() => import('./pages/Guides'))
const Help = lazy(() => import('./pages/Help'))
const Invitation = lazy(() => import('./pages/Invitation'))
const LeaderProfile = lazy(() => import('./pages/LeaderProfile'))
const Leaders = lazy(() => import('./pages/Leaders'))
const Login = lazy(() => import('./pages/Login'))
const NotFound = lazy(() => import('./pages/NotFound'))
const Notifications = lazy(() => import('./pages/Notifications'))
const OfficeHistory = lazy(() => import('./pages/OfficeHistory'))
const Privacy = lazy(() => import('./pages/Privacy'))
const PersonProfile = lazy(() => import('./pages/PersonProfile'))
const PublicationDetail = lazy(() => import('./pages/PublicationDetail'))
const Publications = lazy(() => import('./pages/Publications'))
const Scams = lazy(() => import('./pages/Scams'))
const Search = lazy(() => import('./pages/Search'))
const Settings = lazy(() => import('./pages/Settings'))
const Showcase = lazy(() => import('./pages/Showcase'))
const StaffDirectory = lazy(() => import('./pages/StaffDirectory'))
const StaffProfile = lazy(() => import('./pages/StaffProfile'))
const StartHere = lazy(() => import('./pages/StartHere'))
const Terms = lazy(() => import('./pages/Terms'))
const Voice = lazy(() => import('./pages/Voice'))
const VoiceStatus = lazy(() => import('./pages/VoiceStatus'))
const VoiceSubmitted = lazy(() => import('./pages/VoiceSubmitted'))
const VotingPage = lazy(() => import('./pages/ComingSoon').then((m) => ({ default: m.VotingPage })))
const MarketPage = lazy(() => import('./pages/ComingSoon').then((m) => ({ default: m.MarketPage })))

/** Fetch the most used pages while the browser is idle, so opening them feels instant. */
function usePreloadCommonPages() {
  useEffect(() => {
    if (document.documentElement.classList.contains('data-saver')) return
    const timer = window.setTimeout(() => {
      void Promise.allSettled([
        import('./pages/Publications'),
        import('./pages/Login'),
        import('./pages/StartHere'),
        import('./pages/Voice'),
        import('./pages/Guides'),
        import('./pages/Search'),
        import('./pages/Notifications'),
        import('./pages/Settings'),
        import('./pages/PersonProfile'),
      ])
    }, 1500)
    return () => window.clearTimeout(timer)
  }, [])
}

/** The admin panel is a separate page now. Old links still work. */
function ToAdmin() {
  useEffect(() => window.location.replace(adminUrl), [])
  return null
}

/** /account was profile and settings in one. Old links still work. */
function OldAccount() {
  const { me } = useAuth()
  const [params] = useSearchParams()
  const profile = me?.authenticated && me.handle ? `/people/${me.handle}` : '/settings'
  return <Navigate to={params.get('tab') === 'edit' ? '/settings/profile' : profile} replace />
}

// Routes follow the screen list in the BASSA blueprint (section 2).
export default function App() {
  usePreloadCommonPages()
  return (
    <>
      <GreetingPreloader />
      <Routes>
      <Route element={<Layout />}>
        {/* Public guest routes: limited essentials only */}
        <Route index element={<Home />} /> {/* S1 */}
        <Route path="about" element={<About />} /> {/* S3 */}
        <Route path="publications" element={<Publications />} /> {/* Public Information & Digital Bills */}
        <Route path="publications/:slug" element={<PublicationDetail />} />
        <Route path="alert" element={<Scams />} /> {/* S14: Safety Alert */}
        <Route path="scams" element={<Scams />} /> {/* S14 alias */}
        <Route path="help" element={<Help />} />
        <Route path="notifications" element={<Notifications />} />
        <Route path="privacy" element={<Privacy />} /> {/* S21 */}
        <Route path="terms" element={<Terms />} />
        <Route path="control/*" element={<ToAdmin />} />
        <Route path="login" element={<Login />} /> {/* A1 */}

        {/* Authenticated student & member routes */}
        <Route element={<RequireAuth />}>
          <Route path="people/:handle" element={<PersonProfile />} />
          <Route path="start" element={<StartHere />} /> {/* S2 */}
          <Route path="departments" element={<Departments />} /> {/* S4 */}
          <Route path="departments/:slug" element={<DepartmentDetail />} /> {/* S5 */}
          <Route path="constitution" element={<Constitution />} /> {/* S6 */}
          <Route path="leadership/staff" element={<StaffDirectory />} /> {/* S7 */}
          <Route path="leadership/staff/:id" element={<StaffProfile />} /> {/* S8 */}
          <Route path="search" element={<Search />} /> {/* S18 */}

          <Route path="executives" element={<Executives />} />
          <Route path="voting" element={<VotingPage />} />
          <Route path="market" element={<MarketPage />} />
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
          <Route path="invitation" element={<Invitation />} />
          <Route path="settings/:section?" element={<Settings />} />
          <Route path="account" element={<OldAccount />} />

          <Route path="blog" element={<Blog />} /> {/* S19 */}
          <Route path="blog/:slug" element={<BlogPost />} /> {/* S20 */}
        </Route>
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
    </>
  )
}
