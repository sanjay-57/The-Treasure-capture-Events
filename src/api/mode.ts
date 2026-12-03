/**
 * mock (default): stores live in this browser only, as in the Figma Make preview.
 * lan: stores load from and write to the server on the studio laptop (server/, docs/backend-plan.md).
 */
export const BACKEND: 'mock' | 'lan' = import.meta.env?.VITE_BACKEND === 'lan' ? 'lan' : 'mock'
export const isLan = () => BACKEND === 'lan'

/**
 * TESTING: the 4-digit code screen is switched off for customers and photographers.
 * The phone number alone signs in. In LAN mode the server must run with FIXED_CODE
 * set to TEST_CODE (server/.env). Set SKIP_OTP to false to bring the code screen back.
 */
export const SKIP_OTP = true
export const TEST_CODE = '1234'
