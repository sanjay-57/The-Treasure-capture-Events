/*
 * When the page transition will have finished uncovering the new page. A hero's entry
 * waits for that, so its first beat plays in the open and not behind the shutter.
 * Kept out of React: the shutter marks it before the new page has even mounted.
 */

let openAt = 0

/** Called by the shutter as it starts: the new page is uncovered `ms` from now. */
export function markTransition(ms: number) {
  openAt = performance.now() + ms
}

/** Seconds an entry should wait before it starts: zero on a first load. */
export function entryDelay() {
  return Math.max(0, (openAt - performance.now()) / 1000)
}
