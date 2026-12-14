import { useCallback, useEffect, useState } from 'react'
import { useStore } from '../../lib/store'
import { useStudioStore } from '../store'
import type { StudioEvent } from '../types'
import { isLan } from '../../api/mode'
import { checkPin, eventGateOpen, type PinCheck } from '../../api/auth'
import { pinKey } from '../portal/helpers'

/**
 * Per-browser state for one share code:
 * - PIN success and "entered" live in sessionStorage (ask again in a new tab session). The same PIN
 *   typed on the portal or the poses page opens the gallery too (one code, one PIN).
 * - The "who is choosing" name lives in localStorage (same phone, same person).
 * - First visit switches the language to the event's language once.
 * - 'opened' is logged once per browser session.
 */

const ss = typeof window !== 'undefined' ? window.sessionStorage : undefined
const ls = typeof window !== 'undefined' ? window.localStorage : undefined
const get = (s: Storage | undefined, k: string) => {
  try {
    return s?.getItem(k) ?? null
  } catch {
    return null
  }
}
const put = (s: Storage | undefined, k: string, v: string | null) => {
  try {
    if (v === null) s?.removeItem(k)
    else s?.setItem(k, v)
  } catch {
    /* private mode: fine, just not remembered */
  }
}

export function useClientSession(code: string, event: StudioEvent | undefined) {
  const k = (x: string) => `tcs:${x}:${code}`
  // In LAN mode the server's grant decides (it also covers a PIN typed on the portal or poses page).
  // Without the server, a gallery with a PIN stays open only while the PIN this tab typed still matches it.
  const wasEntered = () =>
    isLan() ? eventGateOpen(event?.id) && (get(ss, k('entered')) === '1' || !!event?.pin) : event?.pin ? get(ss, pinKey(code)) === event.pin : get(ss, k('entered')) === '1'
  const [entered, setEntered] = useState(wasEntered)
  const [name, setNameState] = useState(() => get(ls, k('name')) ?? '')
  // Moving to another link inside the app reuses this component: that link needs its own PIN.
  const [forCode, setForCode] = useState(code)
  if (forCode !== code) {
    setForCode(code)
    setEntered(wasEntered())
    setNameState(get(ls, k('name')) ?? '')
  }

  // The studio changed or regenerated the PIN: ask for the new one.
  useEffect(() => {
    if (entered && !isLan() && !wasEntered()) setEntered(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [event?.pin])

  // First visit to this code: use the event's language.
  useEffect(() => {
    if (!event || get(ls, k('lang'))) return
    put(ls, k('lang'), event.lang)
    // Tamil switched off for now: useStore.getState().setLang(event.lang)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [event?.id])

  // Log the open once per browser session.
  useEffect(() => {
    if (!event || !entered || get(ss, k('opened'))) return
    put(ss, k('opened'), '1')
    useStudioStore.getState().logActivity(event.id, 'opened', name || undefined)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [event?.id, entered])

  const enter = useCallback(
    (pin: string | undefined, who: string): PinCheck | Promise<PinCheck> => {
      if (isLan())
        return checkPin(code, pin, undefined).then(r => {
          if (r.ok) finish(who)
          return r
        })
      if (event?.pin && pin?.trim() !== event.pin) return { ok: false, why: 'wrong' }
      // Remember it for the portal and poses pages of the same code too.
      if (event?.pin) put(ss, pinKey(code), event.pin)
      finish(who)
      return { ok: true }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [event?.pin, code],
  )

  function finish(who: string) {
    setName(who)
    put(ss, k('entered'), '1')
    setEntered(true)
  }

  /** "Who is choosing", kept on this phone for this link. */
  function setName(who: string) {
    const n = who.trim().slice(0, 40)
    put(ls, k('name'), n || null)
    setNameState(n)
  }

  const rememberLang = useCallback((l: string) => put(ls, k('lang'), l), [code]) // eslint-disable-line react-hooks/exhaustive-deps

  return { entered, name, enter, setName, rememberLang }
}
