import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import 'sweetalert2/dist/sweetalert2.min.css'
import './index.css'
import App from './App.jsx'
import tokenStore from './utils/authToken'
import { isNativeApp, isIosApp, hasNativeLayout } from './utils/platform'

// Classes that switch on the phone app layout (see styles/theme.css).
if (hasNativeLayout) document.documentElement.classList.add('native-layout')
if (isNativeApp) document.documentElement.classList.add('native-app')

// Draw edge-to-edge in the phone apps only; the web keeps its viewport. iOS zooms
// in on any focused field with text under 16px unless the scale is capped.
if (hasNativeLayout) {
  document
    .querySelector('meta[name="viewport"]')
    ?.setAttribute('content', `width=device-width, initial-scale=1.0, viewport-fit=cover${isIosApp ? ', maximum-scale=1.0' : ''}`)
}

// Dev-only browser preview of the Android layout: simulate the status bar and
// gesture bar insets that the app gets from Capacitor on a real device.
if (hasNativeLayout && !isNativeApp) {
  document.documentElement.style.setProperty('--safe-area-inset-top', '32px')
  document.documentElement.style.setProperty('--safe-area-inset-bottom', '24px')
}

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
