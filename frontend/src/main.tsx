import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import App from './App.tsx'
import { AuthProvider } from './lib/auth'
import { PublicationNotificationsProvider } from './lib/notifications'
import { RealtimeProvider } from './lib/realtime'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <RealtimeProvider>
        <AuthProvider>
          <PublicationNotificationsProvider>
            <App />
          </PublicationNotificationsProvider>
        </AuthProvider>
      </RealtimeProvider>
    </BrowserRouter>
  </StrictMode>,
)
