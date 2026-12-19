import { render } from 'preact'
import './styles/tokens.css'
import './styles/app.css'
import { App } from './app'
import { firebaseConfigured } from './firebase-config'
import { auth, setupPending, start } from './store'

// Paint first; Firebase (the bulk of the download) loads after.
render(<App />, document.getElementById('app')!)

async function boot() {
  const demo = import.meta.env.DEV && (!firebaseConfigured || new URLSearchParams(location.search).has('demo'))
  if (demo) {
    const { createMemoryBackend } = await import('./backend/memory')
    start(createMemoryBackend())
    return
  }
  if (!firebaseConfigured) {
    // Published before Firebase is set up: show the sign-in screen, closed.
    setupPending.value = true
    auth.value = { status: 'signed-out' }
    return
  }
  const { createFirebaseBackend } = await import('./backend/firebase')
  start(createFirebaseBackend())
}

void boot()

// Keep the app shell on the phone so it opens with no signal. Data offline is
// Firestore's job; this only caches the page and its built files.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  addEventListener('load', () => void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`))
}
