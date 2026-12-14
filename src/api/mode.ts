/**
 * mock (default): stores live in this browser only, as in the Figma Make preview.
 * lan: stores load from and write to the server on the studio laptop (server/, docs/backend-plan.md).
 */
export const BACKEND: 'mock' | 'lan' = import.meta.env?.VITE_BACKEND === 'lan' ? 'lan' : 'mock'
export const isLan = () => BACKEND === 'lan'

/**
 * TESTING shortcut: no 4-digit code screen, the phone number alone signs in with TEST_CODE.
 * On in the browser-only preview and for the local scripts (dev:lan, lan:start set VITE_SKIP_OTP=true;
 * that server must run with FIXED_CODE=TEST_CODE). Off for the live VPS build (deploy/deploy.sh),
 * where the real code from WhatsApp or the admin screen is typed in.
 */
export const SKIP_OTP = BACKEND === 'mock' || import.meta.env?.VITE_SKIP_OTP === 'true'
export const TEST_CODE = '1234'

/**
 * Studio sign-in by Firebase SMS OTP (6 digits): the live VPS build only. Firebase refuses phone
 * sign-in on localhost, so local scripts keep the code shortcut above. VITE_FIREBASE_OTP=off at build
 * time falls back to the 4-digit WhatsApp / admin-screen codes.
 */
export const FIREBASE_OTP = BACKEND === 'lan' && !SKIP_OTP && import.meta.env?.VITE_FIREBASE_OTP !== 'off'
