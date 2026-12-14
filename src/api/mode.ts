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
