/*
 * Paid e-invite designs without a booking. Payment is manual (UPI to the studio),
 * so staff hand the customer a short code tied to their phone number, and the
 * code opens the paid designs on that customer's device.
 *
 * The code is worked out from the phone number, so it can be checked with no
 * server. That also means it is a courtesy lock, not a secure one: it moves to
 * the server (one stored code per payment) with the internet phase.
 */

const SALT = 'ttc-einvite-2026'
/** No 0 / O / 1 / I, so a code read out over the phone is hard to mistype. */
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const KEY = 'ttc-invite-unlock'

/** Last ten digits: the same person may type +91, 0 or neither. */
export const phoneDigits = (phone: string) => phone.replace(/\D/g, '').slice(-10)

/** Six-letter code for a ten-digit phone number; '' until the number is complete. */
export function inviteUnlockCode(phone: string): string {
  const d = phoneDigits(phone)
  if (d.length < 10) return ''
  let h = 0x811c9dc5
  for (const ch of `${d}:${SALT}`) h = Math.imul(h ^ ch.charCodeAt(0), 0x01000193) >>> 0
  let out = ''
  for (let i = 0; i < 6; i++) {
    out += ALPHABET[h % 32]
    h = Math.floor(h / 32)
  }
  return out
}

export const checkInviteUnlock = (phone: string, code: string) => {
  const want = inviteUnlockCode(phone)
  return !!want && code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '') === want
}

/** True once this device has entered a matching phone number and code. */
export function inviteUnlocked(): boolean {
  try {
    const saved = JSON.parse(window.localStorage.getItem(KEY) ?? 'null') as { phone?: string; code?: string } | null
    return !!saved && checkInviteUnlock(saved.phone ?? '', saved.code ?? '')
  } catch {
    return false
  }
}

/** Remembers a correct pair on this device; false for a wrong one. */
export function saveInviteUnlock(phone: string, code: string): boolean {
  if (!checkInviteUnlock(phone, code)) return false
  try {
    window.localStorage.setItem(KEY, JSON.stringify({ phone: phoneDigits(phone), code: inviteUnlockCode(phone) }))
  } catch {
    // Private mode: the unlock lasts for this visit only.
  }
  return true
}
