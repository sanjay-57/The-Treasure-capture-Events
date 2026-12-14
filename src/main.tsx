import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import App from './App'
import { AppCrash, ErrorBoundary } from './components/ErrorBoundary'
import { useStore } from './lib/store'
import { isAdminPath } from './lib/i18n'
import { BACKEND } from './api/mode'
import { bindOrderGalleryBridge } from './lib/orderGalleryBridge'
import './index.css'

const basename = import.meta.env.BASE_URL.replace(/\/$/, '') || undefined

// Apply the persisted language before first paint so fonts don't flash.
const path = basename && location.pathname.startsWith(basename) ? location.pathname.slice(basename.length) || '/' : location.pathname
document.documentElement.lang = isAdminPath(path) ? 'en' : useStore.getState().lang

const app = (
  <React.StrictMode>
    <BrowserRouter basename={basename}>
      <ErrorBoundary name="App" fallback={<AppCrash />} reloadOnChunkError>
        <App />
      </ErrorBoundary>
    </BrowserRouter>
  </React.StrictMode>
)

// `pnpm build:static` prerenders public routes in English (scripts/prerender.mjs).
// Hydrate only when the markup is for this path and the visitor is on English;
// otherwise drop it and client-render as before.
const root = document.getElementById('root')!
function mount() {
  const prerendered = root.dataset.prerendered
  const here = location.pathname.replace(/\/+$/, '') || '/'
  const wantsTamil = useStore.getState().lang === 'ta' || new URLSearchParams(location.search).get('lang') === 'ta'
  if (prerendered && prerendered === here && root.firstElementChild && !wantsTamil) {
    ReactDOM.hydrateRoot(root, app)
  } else {
    root.textContent = ''
    ReactDOM.createRoot(root).render(app)
  }
}

// LAN mode (VITE_BACKEND=lan): load this device's data from the studio server first.
if (BACKEND === 'lan') void import('./api').then(m => m.startBackend(path)).finally(mount)
else {
  // Mock mode: an order follows its gallery's submit and reopen (the server does this in LAN mode).
  bindOrderGalleryBridge()
  mount()
}
