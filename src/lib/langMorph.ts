/*
 * The English ⇄ Tamil switch, done in place. The words on screen soften and lift away
 * in a wave from the top of the screen down, the language flips, and the new words
 * settle in the same order, sharpening as they land, so each line reads as turning
 * into its translation rather than the page being swapped.
 *
 * Only what is on screen animates: elements that hold text directly and overlap the
 * viewport, capped so a long page stays smooth. Uses the Web Animations API and the
 * `translate` property, so it never fights the transforms motion sets on the same elements.
 */

const TEXT = 'h1, h2, h3, h4, h5, p, li, blockquote, label, figcaption, dt, dd, a, button, span, strong, em, small'
const CAP = 160
const OUT_MS = 230
const IN_MS = 620
/** How far the wave travels across the screen, top to bottom. */
const OUT_SPREAD = 140
const IN_SPREAD = 300

/** Elements on screen that hold text themselves, outermost first, none inside another. */
function onScreen(): HTMLElement[] {
  const vh = window.innerHeight
  const picked: HTMLElement[] = []
  for (const el of document.body.querySelectorAll<HTMLElement>(TEXT)) {
    if (picked.length >= CAP) break
    if (el.closest('[data-no-morph], [aria-hidden="true"], svg')) continue
    const own = [...el.childNodes].some(n => n.nodeType === Node.TEXT_NODE && n.textContent!.trim())
    if (!own) continue
    // Skip anything inside an element already picked: its parent carries it.
    if (picked.some(p => p.contains(el))) continue
    const r = el.getBoundingClientRect()
    if (r.bottom < 0 || r.top > vh || r.width === 0) continue
    picked.push(el)
  }
  return picked
}

const delayFor = (el: HTMLElement, spread: number) => {
  const top = el.getBoundingClientRect().top
  return Math.max(0, Math.min(1, top / window.innerHeight)) * spread
}

let running: Animation[] = []
let busy = false

/** Morphs the page from one language to the other; `flip` changes the language. */
export function morphLanguage(flip: () => void) {
  // A second tap mid-switch is ignored: the first one is already on its way.
  if (busy) return
  busy = true
  running.forEach(a => a.cancel())
  running = []
  const out = onScreen()
  const anims = out.map(el =>
    el.animate(
      [
        { opacity: 1, filter: 'blur(0px)', translate: '0 0' },
        { opacity: 0, filter: 'blur(6px)', translate: '0 -4px' },
      ],
      { duration: OUT_MS, delay: delayFor(el, OUT_SPREAD), easing: 'cubic-bezier(0.4, 0, 1, 1)', fill: 'forwards' },
    ),
  )
  running = anims
  window.setTimeout(() => {
    flip()
    busy = false
    // Let React commit the new language and the browser lay it out before measuring.
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        anims.forEach(a => a.cancel())
        running = onScreen().map(el =>
          el.animate(
            [
              { opacity: 0, filter: 'blur(8px)', translate: '0 5px' },
              { opacity: 1, filter: 'blur(0px)', translate: '0 0' },
            ],
            { duration: IN_MS, delay: delayFor(el, IN_SPREAD), easing: 'cubic-bezier(0.16, 1, 0.3, 1)', fill: 'backwards' },
          ),
        )
      }),
    )
  }, OUT_MS + OUT_SPREAD)
}
