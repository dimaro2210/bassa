import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import '../index.css'
import './admin.css'
import { AuthProvider } from '../lib/auth'
import { RealtimeProvider } from '../lib/realtime'
import ShareSheet from '../components/ui/ShareSheet'
import AdminApp from './AdminApp'

// At /admin on the main site, or at the top of the panel's own address.
const basename = /^\/admin(\/|$)/.test(window.location.pathname) ? '/admin' : ''

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter basename={basename}>
      <RealtimeProvider>
        <AuthProvider>
          <AdminApp />
          <ShareSheet />
        </AuthProvider>
      </RealtimeProvider>
    </BrowserRouter>
  </StrictMode>,
)
