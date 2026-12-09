import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { CmsProvider } from './cms'
import ActionFeedback from './ActionFeedback'
import { initializeFirebaseAnalytics } from './firebase.ts'

void initializeFirebaseAnalytics()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <CmsProvider>
      <App />
      <ActionFeedback />
    </CmsProvider>
  </StrictMode>,
)
