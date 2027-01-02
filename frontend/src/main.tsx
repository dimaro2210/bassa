import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import ShareSheet from './components/ui/ShareSheet'
import App from './App.tsx'
import { AuthProvider } from './lib/auth'
import './lib/installApp'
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

// The page shown when there is no internet: public/sw.js.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // The site works without it.
    })
  })
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* Without transitions a tap changes the page at once, instead of waiting for its code to arrive. */}
    <BrowserRouter useTransitions={false}>
      <RealtimeProvider>
        <AuthProvider>
          <SiteContactProvider>
            <PublicationNotificationsProvider>
              <App />
              <ShareSheet />
            </PublicationNotificationsProvider>
          </SiteContactProvider>
        </AuthProvider>
      </RealtimeProvider>
    </BrowserRouter>
  </StrictMode>,
)
