import { useEffect, useRef } from 'react'

/**
 * Forms inside the project editor that keep typed values until their own Save (the gallery's
 * quota and deadline). The editor says "Changes save as you type", so leaving the form, by
 * Save & Close, Next or another tab, saves what was typed instead of dropping it.
 */

type Flush = () => boolean
const forms = new Set<{ current: Flush }>()

/** `flush` saves when there is something to save; false when the values are not valid. */
export function useSaveOnLeave(flush: Flush, enabled = true) {
  const ref = useRef(flush)
  ref.current = flush
  useEffect(() => {
    if (!enabled) return
    forms.add(ref)
    return () => {
      forms.delete(ref)
      ref.current()
    }
  }, [enabled])
}

/** Saves every open form; false if one could not be saved (it shows why). */
export const flushForms = () => [...forms].map(f => f.current()).every(Boolean)
