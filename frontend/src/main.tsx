import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import App from './App.tsx'
import { AuthProvider } from './lib/auth'
import { PublicationNotificationsProvider } from './lib/notifications'
import { RealtimeProvider } from './lib/realtime'
import { SiteContactProvider } from './lib/siteContact'

// After a deploy, an open tab may ask for a page file that no longer exists.
// Reload once to pick up the new version.
window.addEventListener('vite:preloadError', () => {
  try {
    const last = Number(sessionStorage.getItem('bassa:reloaded') ?? 0)
    if (Date.now() - last < 30_000) return
    sessionStorage.setItem('bassa:reloaded', String(Date.now()))
    window.location.reload()
  } catch {
    // Storage is blocked, so a reload could loop. Leave the page as it is.
  }
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <RealtimeProvider>
        <AuthProvider>
          <SiteContactProvider>
            <PublicationNotificationsProvider>
              <App />
            </PublicationNotificationsProvider>
          </SiteContactProvider>
        </AuthProvider>
      </RealtimeProvider>
    </BrowserRouter>
  </StrictMode>,
)
