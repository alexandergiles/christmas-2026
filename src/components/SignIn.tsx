import { useState } from 'preact/hooks'
import { auth, setupPending, signIn, signOut } from '../store'

export function SignIn() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const a = auth.value
  const denied = a.status === 'denied'

  const go = async () => {
    setBusy(true)
    setError(null)
    try {
      await signIn()
    } catch (err) {
      const code = (err as { code?: string }).code ?? ''
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') setError(null)
      else if (code === 'auth/popup-blocked') setError('The sign-in window was blocked. Allow pop-ups for this site and try again.')
      else if (code === 'auth/network-request-failed') setError('No connection. Try again when you have signal.')
      else if (code === 'auth/unauthorized-domain') setError('This web address isn’t on the Firebase authorized domains list yet.')
      else if (code === 'auth/operation-not-allowed' || code === 'auth/configuration-not-found')
        setError('Google sign-in isn’t turned on for this project yet (Firebase → Authentication → Sign-in method).')
      else if (code === 'auth/too-many-requests') setError('Too many tries. Wait a minute, then try again.')
      // Unknown: keep the code visible so it can be looked up.
      else setError(`Sign-in didn’t work. Try again.${code ? ` (${code.replace('auth/', '')})` : ''}`)
    } finally {
      setBusy(false)
    }
  }

  return (
    <main class="signin">
      <div class="signin-card">
        <div class="signin-doors" aria-hidden="true">
          {Array.from({ length: 8 }, (_, i) => (
            <span class={i === 6 ? 'x' : ''}>{i === 6 ? '25' : ''}</span>
          ))}
        </div>
        <h1 class="signin-title">Christmas week</h1>
        <p class="signin-sub">Our plan for the week, shared between two phones.</p>
        {setupPending.value ? (
          <p class="signin-msg" role="status">
            Almost ready. Sign-in opens once setup is finished.
          </p>
        ) : denied ? (
          <>
            <p class="signin-msg" role="alert">
              {a.email} isn’t on the list for this site. Sign in with an account that was added.
            </p>
            <button type="button" class="btn btn-primary btn-big" onClick={() => signOut()}>
              Use a different account
            </button>
          </>
        ) : (
          <button type="button" class="btn btn-primary btn-big" onClick={go} disabled={busy || a.status === 'loading'}>
            <GoogleMark />
            {a.status === 'loading' ? 'Checking…' : busy ? 'Opening Google…' : 'Sign in with Google'}
          </button>
        )}
        {(error || (a.status === 'signed-out' && a.error)) && (
          <p class="signin-msg" role="alert">
            {error ?? (a.status === 'signed-out' ? a.error : '')}
          </p>
        )}
      </div>
    </main>
  )
}

function GoogleMark() {
  return (
    <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  )
}
