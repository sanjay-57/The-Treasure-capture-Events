import fs from 'node:fs'
import { cert, initializeApp, type App } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'

export interface FirebaseConfig {
  projectId: string
  /** Service-account JSON from Firebase (Project settings → Service accounts). Kept outside ~/tce, mode 600. */
  credentialsPath: string
}

/** Checks a Firebase ID token and returns the phone number Firebase verified by SMS (E.164, e.g. +919876543210). */
export type PhoneTokenCheck = (idToken: string) => Promise<{ phone: string; authTime: number }>

/** How long after the SMS code is typed the token may still be exchanged for a session. */
const FRESH_SECONDS = 10 * 60

export function firebasePhoneCheck(cfg: FirebaseConfig): PhoneTokenCheck {
  const sa = JSON.parse(fs.readFileSync(cfg.credentialsPath, 'utf8'))
  if (sa.project_id !== cfg.projectId) throw new Error(`Firebase key is for ${sa.project_id}, not ${cfg.projectId}`)
  const app: App = initializeApp({ credential: cert(sa), projectId: cfg.projectId }, 'tce-phone')
  const auth = getAuth(app)
  return async idToken => {
    // Checks the signature, expiry, audience (our project) and that the user was not disabled or signed out.
    const t = await auth.verifyIdToken(idToken, true)
    if (t.firebase?.sign_in_provider !== 'phone' || !t.phone_number) throw new Error('not a phone sign-in')
    return { phone: t.phone_number, authTime: t.auth_time }
  }
}

export const isFresh = (authTime: number, nowMs = Date.now()) => nowMs / 1000 - authTime <= FRESH_SECONDS
