import { create } from 'zustand'
import { useLang, type Lang } from './i18n'
import { useStore } from './store'

/*
 * The language the voice helpers (booking voice guide, cart assistant) speak and
 * listen in. It is separate from the site's language: it follows the site until the
 * visitor picks one inside a voice panel, and that pick never changes the website.
 * Shared, so choosing Tamil in one voice panel switches the other too.
 */

const KEY = 'ttc-voice-lang'

function stored(): Lang | null {
  try {
    const v = localStorage.getItem(KEY)
    return v === 'en' || v === 'ta' ? v : null
  } catch {
    return null
  }
}

const useChoice = create<{ choice: Lang | null }>(() => ({ choice: stored() }))

/** Sets the voice language only; the website's language stays as it is. */
export function setVoiceLang(l: Lang): void {
  useChoice.setState({ choice: l })
  try {
    localStorage.setItem(KEY, l)
  } catch {
    /* private mode */
  }
}

/** Current voice language outside React (action closures, async handlers). */
export const getVoiceLang = (): Lang => useChoice.getState().choice ?? useStore.getState().lang

/** Current voice language: the visitor's pick, else the site's language. */
export function useVoiceLang(): Lang {
  const site = useLang()
  return useChoice(s => s.choice) ?? site
}
