import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { AnnouncerProvider } from './announce'
import './styles/tokens.css'
import './styles/ui.css'
import './index.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AnnouncerProvider>
      <App />
    </AnnouncerProvider>
  </StrictMode>,
)
