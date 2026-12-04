import { useEffect } from 'react'

/*
 * A shutter on the main buttons: pressing one closes a small iris over it, centred on
 * the finger or pointer, and opens it again, like a camera taking the picture. Works on
 * every primary (ruby) button and link without touching each one: a single listener
 * finds the button pressed and adds a short-lived overlay (styled by .shutter-iris in
 * index.css). Anything can opt in with data-shutter, or out with data-shutter="off".
 * Skipped when motion is reduced.
 */

const PRIMARY = /(^|\s)(btn-ruby|bg-ruby|glass-ruby)(\s|$)/

export function ShutterPress() {
  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)')
    const down = (e: PointerEvent) => {
      if (reduce.matches || e.button !== 0) return
      const el = (e.target as Element | null)?.closest<HTMLElement>('a, button')
      if (!el || el.dataset.shutter === 'off') return
      if (el.dataset.shutter === undefined && !PRIMARY.test(el.className)) return
      if ((el as HTMLButtonElement).disabled) return
      const r = el.getBoundingClientRect()
      if (getComputedStyle(el).position === 'static') el.style.position = 'relative'
      el.querySelector(':scope > .shutter-iris')?.remove()
      const iris = document.createElement('span')
      iris.className = 'shutter-iris'
      iris.setAttribute('aria-hidden', 'true')
      iris.style.setProperty('--sx', `${e.clientX - r.left}px`)
      iris.style.setProperty('--sy', `${e.clientY - r.top}px`)
      iris.addEventListener('animationend', () => iris.remove(), { once: true })
      el.appendChild(iris)
    }
    document.addEventListener('pointerdown', down, { passive: true })
    return () => document.removeEventListener('pointerdown', down)
  }, [])
  return null
}
