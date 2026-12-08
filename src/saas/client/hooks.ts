import { useEffect, useRef, useState } from 'react'
import { isLan } from '../../api/mode'
import { useOutbox } from '../../api/outbox'
import type { Pick as ProofPick } from '../types'
import { createSyncQueue, diffPicks, type SyncState } from './syncQueue'

export function useMinWidth(px: number) {
  const query = `(min-width: ${px}px)`
  const [match, setMatch] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches)
  useEffect(() => {
    const mq = window.matchMedia(query)
    const on = () => setMatch(mq.matches)
    on()
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [query])
  return match
}

/**
 * Save state of the hearts. On the LAN server each tap goes through the outbox (src/api/outbox.ts),
 * so "Saved" shows only once the server confirmed it, and "offline" while taps wait on the phone.
 * In local mode the store already saved to this browser and the queue only shows the moment.
 */
export function useSelectionSync(eventId: string, picks: ProofPick[]): SyncState {
  const local = useLocalSync(eventId, picks)
  const pending = useOutbox(s => s.calls.some(c => c.tag === eventId))
  const offline = useOutbox(s => s.offline)
  const [touched, setTouched] = useState(false)
  useEffect(() => {
    if (pending) setTouched(true)
  }, [pending])
  if (!isLan()) return local
  if (pending) return offline ? 'offline' : 'saving'
  return touched ? 'saved' : 'idle'
}

function useLocalSync(eventId: string, picks: ProofPick[]): SyncState {
  const [state, setState] = useState<SyncState>('idle')
  const prev = useRef(picks)
  const queue = useRef<ReturnType<typeof createSyncQueue> | null>(null)
  useEffect(() => {
    const q = createSyncQueue({ onState: setState })
    queue.current = q
    const onOnline = () => void q.flush()
    window.addEventListener('online', onOnline)
    return () => {
      void q.flush()
      q.dispose()
      window.removeEventListener('online', onOnline)
    }
  }, [eventId])
  useEffect(() => {
    if (prev.current === picks) return
    queue.current?.push(diffPicks(prev.current, picks))
    prev.current = picks
  }, [picks])
  return state
}
