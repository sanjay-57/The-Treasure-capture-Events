/**
 * Studio sign-in by SMS OTP through Firebase Phone Auth (docs/firebase-otp.md).
 * The browser gets the 6-digit SMS code checked by Firebase, then hands Firebase's ID token to our
 * server (/api/auth/firebase), which checks it and signs the studio in. Loaded only when used, so
 * the Firebase SDK never weighs on other pages.
 *
 * These config values are public by design (they ship in every Firebase web app); what protects
 * sign-in is the authorized-domains list, the SMS region policy (India only) and the server check.
 */
import type { ConfirmationResult, RecaptchaVerifier } from 'firebase/auth'

const config = {
  apiKey: 'AIzaSyAVLxXRmzX3EtMTwCQyg_r6IHkg2ct6ch0',
  authDomain: 'tce-studio-33866.firebaseapp.com',
  projectId: 'tce-studio-33866',
  storageBucket: 'tce-studio-33866.firebasestorage.app',
  messagingSenderId: '1044643332993',
  appId: '1:1044643332993:web:8bdc827bf3c5ae76979e80',
}

let verifier: RecaptchaVerifier | null = null

async function sdk() {
  const [{ initializeApp, getApps }, auth] = await Promise.all([import('firebase/app'), import('firebase/auth')])
  const app = getApps()[0] ?? initializeApp(config)
  return { auth, a: auth.getAuth(app) }
}

/** Sends the SMS. `containerId` is an empty element that holds the invisible reCAPTCHA. Phone is 10 Indian digits. */
export async function sendSmsCode(phone10: string, containerId: string, lang: 'en' | 'ta'): Promise<ConfirmationResult> {
  const { auth, a } = await sdk()
  a.languageCode = lang
  verifier ??= new auth.RecaptchaVerifier(a, containerId, { size: 'invisible' })
  try {
    return await auth.signInWithPhoneNumber(a, `+91${phone10}`, verifier)
  } catch (e) {
    // The page asks for a fresh reCAPTCHA after a failed send.
    verifier.clear()
    verifier = null
    throw new Error(message(e))
  }
}

/** Checks the 6-digit code with Firebase and returns the ID token for our server. */
export async function confirmSmsCode(c: ConfirmationResult, code: string): Promise<string> {
  try {
    const cred = await c.confirm(code)
    return await cred.user.getIdToken()
  } catch (e) {
    throw new Error(message(e))
  }
}

/** Signs out of Firebase in this browser; our own session cookie is what keeps the studio signed in. */
export async function firebaseSignOut() {
  const { auth, a } = await sdk()
  await auth.signOut(a).catch(() => {})
}

function message(e: unknown): string {
  const code = (e as { code?: string })?.code ?? ''
  const known: Record<string, string> = {
    'auth/invalid-verification-code': 'That code is not right.',
    'auth/code-expired': 'That code has expired. Ask for a new one.',
    'auth/session-expired': 'That code has expired. Ask for a new one.',
    'auth/too-many-requests': 'Too many tries from this device. Wait a while and try again.',
    'auth/quota-exceeded': 'SMS limit reached for today. Try again later or call us.',
    'auth/invalid-phone-number': 'Enter a valid 10-digit mobile number.',
    'auth/operation-not-allowed': 'SMS is not available for this number.',
    'auth/network-request-failed': 'No internet connection. Check and try again.',
    'auth/captcha-check-failed': 'Security check failed. Reload the page and try again.',
  }
  // Unknown codes show the code itself, so a screenshot is enough to find the cause.
  return known[code] ?? `Could not send or check the code. Try again.${code ? ` (${code.replace('auth/', '')})` : ''}`
}
