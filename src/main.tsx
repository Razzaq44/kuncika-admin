import '@fontsource/inter/400.css'
import '@fontsource/inter/600.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { App } from './App'
import { applyTheme, storedTheme } from './lib/theme'
import 'react-day-picker/style.css'
import './styles/tokens.css'
import './styles/base.css'
import './styles/components.css'

const saved = storedTheme()
if (saved) applyTheme(saved)

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)
