import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import 'sweetalert2/dist/sweetalert2.min.css'
import './index.css'
import App from './App.jsx'
import tokenStore from './utils/authToken'

const render = () => {
  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}

// Load the saved session (from secure storage on Android) before the first render.
tokenStore
  .init()
  .catch((err) => console.error('[Life OS] Session restore failed', err?.message))
  .finally(render)
