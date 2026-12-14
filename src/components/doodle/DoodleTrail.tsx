import { useEffect, useMemo, useState } from 'react'
import { motion, useMotionValue, useMotionValueEvent, useReducedMotion, useScroll, useTransform, type MotionValue } from 'motion/react'
import { SKETCHES, type SketchKey } from './sketches'
import { type Quiz, routeFor } from './guide'
import { Minnal } from './Minnal'
import type { Bi } from '../../lib/i18n'

/*
 * The doodle trail: a gold ink line in the page's left margin that draws itself as the
 * guest scrolls, as if someone were sketching the visit. At each section it swings out
 * into the section's top padding and doodles something about that section (a kolam by
 * the districts, a filter coffee by "come by", a paper plane by "contact us"), then
 * carries on. Minnal, the studio's doodle camera, runs along the tip and says a line at
 * each sketch (see guide.ts and Minnal.tsx). Scrolling back up rubs the line out again.
 *
 * Where the sketches go:
 *  - each top-level <section> in <main> with room above its content (margin + padding
 *    ≥ 40px) takes the next stop from the page's route (guide.ts), in page order, then
 *    the route's `fill` sketches once the stops run out;
 *  - any element marked `data-doodle="<sketch>"` adds that sketch in the margin or
 *    padding above the element after it, or failing that in the padding below the one
 *    before it (for pages built without sections, or a section with no top padding).
 *    A section right after a marker takes no stop of its own.
 *
 * It is decoration only: aria-hidden, no pointer events, never over text (the line runs
 * in the margin outside the content column and the sketches sit in empty padding). With
 * reduced motion everything is drawn at once and Minnal walks without running.
 */

interface Mark { y: number; key: SketchKey; say?: Bi; quiz?: Quiz }
interface Layout { height: number; start: number; end: number; marks: Mark[] }

/** Geometry for one screen width: the line's x, and the sketches' size and centre x. */
const geometry = (wide: boolean) => (wide ? { x: 17, size: 44, cx: 66 } : { x: 9, size: 32, cx: 38 })
const STEP = 8

function measure(main: HTMLElement, path: string): Layout {
  const top = main.getBoundingClientRect().top
  const at = (el: Element) => el.getBoundingClientRect().top - top
  const marks: Mark[] = []
  const route = routeFor(path)
  const stops = route.stops
  const fill = route.fill ?? []
  // Stops claimed by a data-doodle marker aren't handed to sections.
  const marked = new Set([...main.querySelectorAll<HTMLElement>('[data-doodle]')].map(el => el.dataset.doodle))
  const list = stops.filter(s => !marked.has(s.sketch))
  let next = 0
  let filled = 0
  const sections = [...main.querySelectorAll('section')].filter(s => !s.parentElement?.closest('section'))
  let start = 0
  for (const s of sections) {
    const y = at(s)
    const cs = getComputedStyle(s)
    const margin = parseFloat(cs.marginTop)
    const pad = margin + parseFloat(cs.paddingTop)
    // The hero: the line starts below it.
    if (y < 8) { start = Math.max(start, y + s.getBoundingClientRect().height); continue }
    // A section right after a data-doodle marker has its stop from the marker.
    if ((s.previousElementSibling as HTMLElement | null)?.dataset.doodle) continue
    // Any real gap above the content counts, so a section keeps its stop at every width.
    if (pad < 40) continue
    const markY = y - margin + pad / 2
    if (next < list.length) {
      const stop = list[next++]
      marks.push({ y: markY, key: stop.sketch, say: stop.say, quiz: stop.quiz })
    } else if (fill.length) marks.push({ y: markY, key: fill[filled++ % fill.length] })
  }
  for (const el of main.querySelectorAll<HTMLElement>('[data-doodle]')) {
    const key = el.dataset.doodle as SketchKey
    const after = el.nextElementSibling
    if (!(key in SKETCHES) || !after) continue
    const stop = stops.find(s => s.sketch === key)
    const say = stop?.say
    const quiz = stop?.quiz
    const cs = getComputedStyle(after)
    const room = parseFloat(cs.marginTop) + parseFloat(cs.paddingTop)
    if (room >= 40) { marks.push({ y: at(el) + room / 2, key, say, quiz }); continue }
    // No room above the next element (a pinned scroller, say): use the gap below the one before.
    const before = el.previousElementSibling
    if (!before) continue
    const bs = getComputedStyle(before)
    const below = parseFloat(bs.paddingBottom) + parseFloat(bs.marginBottom)
    if (below >= 40) marks.push({ y: at(el) - below / 2, key, say, quiz })
  }
  marks.sort((a, b) => a.y - b.y)
  // The box itself, not scrollHeight: scrollHeight counts this trail's own SVG, so it could only
  // ever grow, and a page that got shorter (lazy images, a smaller filter) kept a stale tail
  // running past the footer as blank space.
  const height = main.offsetHeight
  // Pages without a hero start near the top, under the header.
  // A hero that fills the page (sign-in, 404) leaves no room below it: run down beside it.
  if (start === 0 || height - start < 320) start = Math.min(160, height / 4)
  return { height, start, end: height - 24, marks }
}

/** Smooth bump: 1 at the centre, 0 at ±1 and beyond. */
const bell = (t: number) => (Math.abs(t) >= 1 ? 0 : 0.5 + 0.5 * Math.cos(Math.PI * t))

function trace(layout: Layout, g: ReturnType<typeof geometry>) {
  const reach = g.cx - g.size / 2 - 6 - g.x
  const xAt = (y: number) => {
    let x = g.x + 2.4 * Math.sin(y / 97) + 1.2 * Math.sin(y / 31)
    for (const m of layout.marks) x += reach * bell((y - m.y) / 95)
    return x
  }
  const ys: number[] = []
  for (let y = layout.start; y < layout.end; y += STEP) ys.push(y)
  ys.push(layout.end)
  const lens: number[] = [0]
  let d = `M${xAt(ys[0]).toFixed(1)} ${ys[0].toFixed(1)}`
  for (let i = 1; i < ys.length; i++) {
    const x0 = xAt(ys[i - 1]), x1 = xAt(ys[i])
    lens.push(lens[i - 1] + Math.hypot(x1 - x0, ys[i] - ys[i - 1]))
    d += ` L${x1.toFixed(1)} ${ys[i].toFixed(1)}`
  }
  const lenAt = (y: number) => {
    if (y <= layout.start) return 0
    if (y >= layout.end) return lens[lens.length - 1]
    const f = (y - layout.start) / STEP
    const i = Math.floor(f)
    return lens[i] + (lens[Math.min(i + 1, lens.length - 1)] - lens[i]) * (f - i)
  }
  return { d, total: lens[lens.length - 1], lenAt, xAt }
}

const GOLD = '#b98a2f'

function Stroke({ d, p, i, n }: { d: string; p: MotionValue<number>; i: number; n: number }) {
  const s = n > 1 ? 0.5 / (n - 1) : 0
  const w = n > 1 ? 0.5 : 1
  const offset = useTransform(p, v => 1 - Math.min(1, Math.max(0, (v - i * s) / w)))
  return <motion.path d={d} pathLength={1} strokeDasharray="1 1" style={{ strokeDashoffset: offset }} vectorEffect="non-scaling-stroke" />
}

function Sketch({ mark, tip, g }: { mark: Mark; tip: MotionValue<number>; g: ReturnType<typeof geometry> }) {
  const p = useTransform(tip, [mark.y - 70, mark.y + 120], [0, 1], { clamp: true })
  const strokes = SKETCHES[mark.key]
  const k = g.size / 48
  return (
    <g transform={`translate(${g.cx - g.size / 2} ${mark.y - g.size / 2}) scale(${k})`}>
      {strokes.map((d, i) => <Stroke key={i} d={d} p={p} i={i} n={strokes.length} />)}
    </g>
  )
}

export function DoodleTrail({ path }: { path: string }) {
  const reduce = !!useReducedMotion()
  const [layout, setLayout] = useState<Layout | null>(null)
  const [wide, setWide] = useState(() => typeof window !== 'undefined' && window.innerWidth >= 768)
  const key = path.replace(/\/+$/, '') || '/'

  // Measure the page, and again whenever it changes size (lazy images, the page transition).
  useEffect(() => {
    const main = document.querySelector('main')
    if (!main) return
    let raf = 0
    const run = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        setWide(window.innerWidth >= 768)
        setLayout(prev => {
          const next = measure(main, key)
          const same = prev && prev.height === next.height && prev.start === next.start && prev.marks.length === next.marks.length && prev.marks.every((m, i) => Math.abs(m.y - next.marks[i].y) < 2)
          return same ? prev : next
        })
      })
    }
    const ro = new ResizeObserver(run)
    ro.observe(main)
    window.addEventListener('resize', run)
    // The incoming page is scaled while it settles in; measure again once it has.
    const timers = [100, 1400, 3000].map(ms => setTimeout(run, ms))
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', run)
      timers.forEach(clearTimeout)
      cancelAnimationFrame(raf)
    }
  }, [key])

  const g = geometry(wide)
  const shape = useMemo(() => (layout ? trace(layout, g) : null), [layout, g.x, g.cx, g.size]) // eslint-disable-line react-hooks/exhaustive-deps

  // The tip of the pen: a little below the middle of the screen, in page coordinates.
  const { scrollY } = useScroll()
  const tip = useMotionValue(0)
  // The same point, unclamped: Minnal waits at the top of the page before the line starts.
  const pen = useMotionValue(0)
  const place = () => {
    const main = document.querySelector('main')
    if (!main || !layout) return
    const pageY = scrollY.get() + window.innerHeight * 0.62 - (main.getBoundingClientRect().top + scrollY.get())
    pen.set(pageY)
    tip.set(reduce ? layout.end : Math.max(layout.start, Math.min(layout.end, pageY)))
  }
  useMotionValueEvent(scrollY, 'change', place)
  useEffect(place) // eslint-disable-line react-hooks/exhaustive-deps

  const offset = useTransform(tip, y => (shape ? shape.total - shape.lenAt(y) : 0))

  if (!layout || !shape) return null
  return (
    <>
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute left-0 top-0 z-[4] overflow-visible print:hidden"
      width={g.cx + g.size}
      height={layout.height}
      viewBox={`0 0 ${g.cx + g.size} ${layout.height}`}
      fill="none"
      stroke={GOLD}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <motion.path d={shape.d} strokeWidth={1.3} strokeOpacity={0.8} strokeDasharray={`${shape.total} ${shape.total}`} style={{ strokeDashoffset: offset }} />
      <g strokeWidth={1.4}>
        {layout.marks.map(m => <Sketch key={`${m.key}-${Math.round(m.y)}`} mark={m} tip={tip} g={g} />)}
      </g>
    </svg>
    <Minnal pageY={pen} start={layout.start} end={layout.end} xAt={shape.xAt} marks={layout.marks} intro={routeFor(key).intro} wide={wide} />
    </>
  )
}
