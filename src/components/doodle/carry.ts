/*
 * Minnal carries a muhurtham date from the home page to the booking form.
 *
 * The date card asks carry(); if Minnal is on the page, awake and in view, it takes
 * the date (the card's click is then held back), runs it to /book?date=…, and leaves a
 * note in sessionStorage so the Minnal on the booking page arrives still holding it.
 * If no Minnal answers, carry() returns false and the card's link works as before.
 */

export interface Carry { date: string; label: string; from: DOMRect }

type Carrier = (c: Carry) => boolean
let carrier: Carrier | null = null

/** Minnal registers itself; returns the unregister. */
export function setCarrier(c: Carrier) {
  carrier = c
  return () => { if (carrier === c) carrier = null }
}

/** True when Minnal took the date and will do the navigating. */
export const carry = (c: Carry) => (carrier ? carrier(c) : false)

const KEY = 'ttc-minnal-carried'
/** How long the note stays good: the booking page reads it on arrival. */
const TTL = 12_000

export interface Handed { date: string; label: string }

export function handOver(h: Handed) {
  try { sessionStorage.setItem(KEY, JSON.stringify({ ...h, at: Date.now() })) } catch { /* private mode */ }
}

/** Reads the note without clearing it: the booking page may remount on its first redirect. */
export function peekHanded(): Handed | null {
  try {
    const raw = sessionStorage.getItem(KEY)
    if (!raw) return null
    const v = JSON.parse(raw) as Handed & { at: number }
    if (Date.now() - v.at > TTL) { sessionStorage.removeItem(KEY); return null }
    return { date: v.date, label: v.label }
  } catch { return null }
}

export function clearHanded() {
  try { sessionStorage.removeItem(KEY) } catch { /* private mode */ }
}
