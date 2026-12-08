import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, animate, motion, useMotionValue, useTransform, type MotionValue } from 'motion/react'
import { useLenis } from 'lenis/react'
import { Icon } from './Icon'
import { useScrollLock } from './ui'
import { GRAIN, Surface, isLight } from './AlbumSurface'
import { Kolam } from './tamil'
import { ALBUM, type AlbumSpec } from '../lib/data'
import { photoSrc, type PhotoRef } from '../lib/images'
import { useLang, useT } from '../lib/i18n'

/*
 * E-album: the client's chosen photos as a cinematic virtual album.
 *
 * The album lies on a dark velvet table seen from above. The cover lifts on its
 * spine (no hands), a title page turns, and every spread is toured by a camera
 * that glides into each photo before the next leaf flips. The sequence is a
 * small state machine (`View`) advanced by timers while `playing`; every step
 * can also be driven by hand (arrows, the transport bar, tapping a photo).
 *
 * Geometry: pages are laid out at a fixed logical size (2W × H for a spread)
 * and the whole stage is scaled to fit the viewport, so camera maths stay in
 * one coordinate system regardless of screen.
 */

const copy = {
  close: { en: 'Close', ta: 'மூடு' },
  play: { en: 'Play', ta: 'இயக்கு' },
  pause: { en: 'Pause', ta: 'நிறுத்து' },
  prev: { en: 'Previous page', ta: 'முந்தைய பக்கம்' },
  next: { en: 'Next page', ta: 'அடுத்த பக்கம்' },
  replay: { en: 'Watch again', ta: 'மீண்டும் பார்க்க' },
  tapHint: { en: 'Tap a photo to see it in full', ta: 'பெரிதாகப் பார்க்கத் தொடுங்கள்' },
  prevPhoto: { en: 'Previous photo', ta: 'முந்தைய படம்' },
  nextPhoto: { en: 'Next photo', ta: 'அடுத்த படம்' },
  backToAlbum: { en: 'Back to the album', ta: 'ஆல்பத்துக்குத் திரும்ப' },
  cover: { en: 'Cover', ta: 'அட்டை' },
  titlePage: { en: 'Title page', ta: 'தலைப்புப் பக்கம்' },
  spread: { en: 'Spread', ta: 'பக்கம்' },
  closing: { en: 'The last page', ta: 'கடைசிப் பக்கம்' },
  theEnd: { en: 'Made with love', ta: 'அன்புடன் உருவாக்கியது' },
  fin: { en: 'Every spread here is a sample. The real design arrives from our album makers.', ta: 'இவை மாதிரிப் பக்கங்கள்; உண்மையானது விரைவில்.' },
  photographs: { en: 'photographs', ta: 'புகைப்படங்கள்' },
  studio: { en: 'The Treasure Captures Events', ta: 'தி ட்ரெஷர் கேப்சர்ஸ் ஈவென்ட்ஸ்' },
  album: { en: 'Wedding album', ta: 'திருமண ஆல்பம்' },
  colophon: { en: 'Captured by', ta: 'படமாக்கியது' },
  keys: { en: '← → or drag a page to turn · space to pause · esc to close', ta: '← → புரட்ட · space நிறுத்த · esc மூட' },
  loading: { en: 'Opening your album', ta: 'உங்கள் ஆல்பம் திறக்கிறது' },
}

// ─── Timing (ms) ─────────────────────────────────────────────────────────────

const T = {
  closedHold: 2400,
  /** A turn on the auto tour; one the reader asks for is quicker, one queued behind it quicker still. */
  flip: 1600,
  flipHand: 1150,
  flipQueued: 850,
  arrive: 1500,
  focus: 2800,
  done: 1200,
  frontMatter: 2600,
}

const GLIDE = { duration: 1.5, ease: [0.65, 0, 0.3, 1] as const }
const SNAP = { duration: 0.9, ease: [0.3, 0, 0.2, 1] as const }

// ─── Geometry ────────────────────────────────────────────────────────────────

const PAGE_H = 620
const SIZE_RATIO: Record<string, { ratio: number; hf: number }> = {
  '12x36': { ratio: 1.5, hf: 1 },
  '12x30': { ratio: 1.25, hf: 1 },
  '10x24': { ratio: 1.2, hf: 10 / 12 },
  '12x12': { ratio: 1, hf: 1 },
}

const colorOf = (key: string) => ALBUM.colors.find(c => c.key === key) ?? ALBUM.colors[0]
const fontOf = (key: string) => ALBUM.fonts.find(f => f.key === key) ?? ALBUM.fonts[0]
const layoutOf = (key: string) => ALBUM.layouts.find(l => l.key === key) ?? ALBUM.layouts[0]

function shade(hex: string, amt: number) {
  const n = parseInt(hex.slice(1), 16)
  const mix = (c: number) => Math.round(amt < 0 ? c * (1 + amt) : c + (255 - c) * amt)
  return `rgb(${mix((n >> 16) & 255)}, ${mix((n >> 8) & 255)}, ${mix(n & 255)})`
}

type Cell = readonly [number, number, number, number]
interface PhotoSpread {
  layout: string
  cells: readonly Cell[]
  photos: PhotoRef[]
}

/**
 * Deal the photos into spreads. The client's chosen layout leads, then the
 * sequence varies so consecutive spreads never look alike. Layouts with more
 * cells than photos left are skipped so the last spread is never half empty.
 */
function dealSpreads(photos: PhotoRef[], first: string): PhotoSpread[] {
  const seq = ['story', 'classic', 'collage', 'panorama', 'classic', 'story', 'collage', 'panorama', 'classic']
  const order = [first, ...seq.filter(k => k !== first)]
  const out: PhotoSpread[] = []
  let i = 0
  let n = 0
  while (i < photos.length && out.length < 40) {
    let key = order[n % order.length]
    if (layoutOf(key).cells.length > photos.length - i) key = photos.length - i >= 2 ? 'classic' : 'panorama'
    const l = layoutOf(key)
    out.push({ layout: l.key, cells: l.cells, photos: photos.slice(i, i + l.cells.length) })
    i += l.cells.length
    n += 1
  }
  return out
}

// ─── View state ──────────────────────────────────────────────────────────────

/**
 * Spread numbering: 0 closed (front cover up), 1 title spread, 2…N photo
 * spreads, N+1 colophon, N+2 closed again (back cover up). `focus` walks the
 * cells of a photo spread: -1 overview on arrival, 0…n-1 a photo, n overview
 * before the leaf turns.
 */
interface View {
  spread: number
  focus: number
  /** Leaf `a` turns from spread `from` to `spread`. `drag`: the reader's finger drives it, not a timer. */
  flip: { a: number; b: number; dir: 1 | -1; from: number; ms: number; drag?: boolean } | null
}

export interface EAlbumViewerProps {
  open: boolean
  onClose: () => void
  spec: AlbumSpec
  photos: PhotoRef[]
}

export function EAlbumViewer({ open, onClose, spec, photos }: EAlbumViewerProps) {
  const lenis = useLenis()
  useScrollLock(open)
  useEffect(() => {
    if (!open) return
    lenis?.stop()
    return () => lenis?.start()
  }, [open, lenis])

  if (typeof document === 'undefined') return null
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[90] overflow-hidden bg-ink text-white"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.6 }}
          role="dialog"
          aria-modal="true"
          data-lenis-prevent
        >
          <Scene spec={spec} photos={photos} onClose={onClose} />
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  )
}

function Scene({ spec, photos, onClose }: { spec: AlbumSpec; photos: PhotoRef[]; onClose: () => void }) {
  const t = useT(copy)
  const lang = useLang()
  const spreads = useMemo(() => dealSpreads(photos, spec.layout ?? 'classic'), [photos, spec.layout])
  const N = spreads.length + 1 // last photo spread index
  const LAST = N + 2 // closed again
  const geo = SIZE_RATIO[spec.size] ?? SIZE_RATIO['12x30']
  const H = PAGE_H * geo.hf
  const W = H * geo.ratio

  const [view, setView] = useState<View>({ spread: 0, focus: -1, flip: null })
  const [playing, setPlaying] = useState(true)
  const [ready, setReady] = useState(false)
  const [chromeOn, setChromeOn] = useState(true)
  const idle = useRef<number>(0)

  const isPhoto = (i: number) => i >= 2 && i <= N
  const spreadAt = (i: number) => (isPhoto(i) ? spreads[i - 2] : null)

  // Warm the first few photos so the cover opens onto loaded pages.
  useEffect(() => {
    const first = spreads.slice(0, 2).flatMap(s => s.photos)
    let pending = first.length
    if (!pending) {
      setReady(true)
      return
    }
    const done = () => --pending <= 0 && setReady(true)
    for (const k of first) {
      const img = new Image()
      img.onload = done
      img.onerror = done
      img.src = photoSrc(k, 1400)
    }
    const guard = window.setTimeout(() => setReady(true), 2500)
    return () => window.clearTimeout(guard)
  }, [spreads])

  /**
   * Turn progress, 0 → 1, shared by the turning leaf, its curl, its shading and
   * the shadows it throws. A timer animates it; a drag sets it straight from the finger.
   */
  const turnP = useMotionValue(0)
  const viewRef = useRef(view)
  viewRef.current = view
  const pending = useRef<number | null>(null)

  const startFlip = useCallback(
    (to: number, opts: { ms?: number; drag?: boolean } = {}) => {
      const v = viewRef.current
      if (v.flip || to < 0 || to > LAST || to === v.spread) return false
      turnP.set(0)
      const dir: 1 | -1 = to > v.spread ? 1 : -1
      const next: View = { spread: to, focus: -1, flip: { a: Math.min(v.spread, to), b: Math.max(v.spread, to), dir, from: v.spread, ms: opts.ms ?? T.flip, drag: opts.drag } }
      viewRef.current = next
      setView(next)
      return true
    },
    [LAST, turnP],
  )
  /** The reader took over: hold the tour until they press play again. A turn asked for mid-turn waits its go. */
  const turn = useCallback(
    (to: number) => {
      setPlaying(false)
      if (viewRef.current.flip) pending.current = to
      else startFlip(to, { ms: T.flipHand })
    },
    [startFlip],
  )

  /** The leaf has landed: settle on the new spread, then run any turn queued behind it. */
  const land = useCallback(() => {
    const v = viewRef.current
    const next: View = { ...v, flip: null, focus: -1 }
    viewRef.current = next
    setView(next)
    turnP.set(0)
    const q = pending.current
    pending.current = null
    if (q !== null) startFlip(q, { ms: T.flipQueued })
  }, [startFlip, turnP])

  /** A drag let go short of halfway: the leaf falls back and the book returns to where it was. */
  const fallBack = useCallback(() => {
    const v = viewRef.current
    const next: View = { spread: v.flip ? v.flip.from : v.spread, focus: -1, flip: null }
    viewRef.current = next
    setView(next)
    turnP.set(0)
    pending.current = null
  }, [turnP])

  // Timed turns: run the progress from 0 to 1, then land.
  useEffect(() => {
    const f = view.flip
    if (!f || f.drag) return
    const c = animate(turnP, 1, { duration: f.ms / 1000, ease: FLIP_EASE, onComplete: land })
    return () => c.stop()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view.flip])

  // Auto tour: schedule the next beat from wherever we are.
  useEffect(() => {
    if (!playing || !ready || view.flip) return
    const s = spreadAt(view.spread)
    let delay: number
    let next: () => void
    if (view.spread === LAST) {
      setPlaying(false)
      return
    } else if (view.spread === 0) {
      delay = T.closedHold
      next = () => startFlip(1, { ms: T.flip })
    } else if (!s) {
      delay = T.frontMatter
      next = () => startFlip(view.spread + 1)
    } else if (view.focus < 0) {
      delay = T.arrive
      next = () => setView(v => ({ ...v, focus: 0 }))
    } else if (view.focus < s.cells.length) {
      delay = T.focus
      next = () => setView(v => ({ ...v, focus: v.focus + 1 }))
    } else {
      delay = T.done
      next = () => startFlip(view.spread + 1)
    }
    const id = window.setTimeout(next, delay)
    return () => window.clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, ready, view, LAST, startFlip])

  const replay = () => {
    setView({ spread: 0, focus: -1, flip: null })
    setPlaying(true)
  }
  /** Index into the whole album's photos of the one open in full; null while browsing the book. */
  const [full, setFull] = useState<number | null>(null)
  const drag = useRef<{ x: number; y: number; t: number; vx: number; lastX: number; on: boolean; moved: boolean } | null>(null)
  const starts = useMemo(() => {
    let n = 0
    return spreads.map(s => {
      const at = n
      n += s.photos.length
      return at
    })
  }, [spreads])
  const flat = useMemo(() => spreads.flatMap(s => s.photos), [spreads])
  const focusCell = (i: number) => {
    if (view.flip) return
    const si = view.spread - 2
    if (!spreads[si]) return
    setPlaying(false)
    setFull(starts[si] + i)
  }
  const stepFull = useCallback((d: number) => setFull(f => (f === null ? f : Math.max(0, Math.min(flat.length - 1, f + d)))), [flat.length])
  /** Leave the full view on the spread that holds the photo, resting on the overview. */
  const closeFull = useCallback(() => {
    setFull(f => {
      if (f !== null) {
        let si = 0
        while (si + 1 < starts.length && starts[si + 1] <= f) si++
        setView(v => (v.flip ? v : { spread: si + 2, focus: spreads[si]?.cells.length ?? 0, flip: null }))
      }
      return null
    })
  }, [starts, spreads])

  // Keyboard transport.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (full !== null) {
        if (e.key === 'Escape') closeFull()
        else if (e.key === 'ArrowRight') stepFull(1)
        else if (e.key === 'ArrowLeft') stepFull(-1)
        else if (e.key === ' ') e.preventDefault()
        return
      }
      if (e.key === 'Escape') onClose()
      else if (e.key === 'ArrowRight') turn(view.spread + 1)
      else if (e.key === 'ArrowLeft') turn(view.spread - 1)
      else if (e.key === ' ') {
        e.preventDefault()
        setPlaying(p => !p)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, turn, view.spread, full, closeFull, stepFull])

  // Chrome fades while the camera is on a photo; any pointer activity brings it back.
  const poke = () => {
    setChromeOn(true)
    window.clearTimeout(idle.current)
    idle.current = window.setTimeout(() => setChromeOn(false), 2600)
  }
  useEffect(() => () => window.clearTimeout(idle.current), [])
  const cur = spreadAt(view.spread)
  const onPhoto = !!cur && !view.flip && view.focus >= 0 && view.focus < cur.cells.length
  const chrome = chromeOn || !onPhoto

  // Stage fit.
  const box = useRef<HTMLDivElement>(null)
  const [vp, setVp] = useState({ w: 0, h: 0 })
  useEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setVp({ w: e.contentRect.width, h: e.contentRect.height }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const pad = vp.w < 640 ? 0.9 : 0.78
  const fit = vp.w ? Math.min((vp.w * pad) / (2 * W), (vp.h * 0.66) / H) : 0.4

  // Camera: top view for the closed book, a gentle tilt over spreads, flat and close on a photo.
  const closed = view.spread === 0 || view.spread === LAST
  const camera = useMemo(() => {
    if (onPhoto && cur) {
      const [cx, cy, cw, ch] = cur.cells[view.focus]
      const cellW = (cw / 100) * 2 * W
      const cellH = (ch / 100) * H
      const availW = vp.w / Math.max(fit, 0.01)
      const availH = vp.h / Math.max(fit, 0.01)
      const z = Math.max(1.15, Math.min(3.6, Math.min(availW / cellW, availH / cellH) * 0.84))
      const relX = ((cx + cw / 2) / 100) * 2 * W - W
      const relY = ((cy + ch / 2) / 100) * H - H / 2
      return { scale: z, x: -z * relX, y: -z * relY, rotateX: 0, rotateZ: 0 }
    }
    if (closed) return { scale: 1.2, x: 0, y: 0, rotateX: 38, rotateZ: -5 }
    return { scale: 1, x: 0, y: 0, rotateX: 16, rotateZ: 0 }
  }, [onPhoto, cur, view.focus, closed, W, H, vp, fit])

  const color = colorOf(spec.color)
  const label =
    view.spread === 0 || view.spread === LAST
      ? t.cover
      : view.spread === 1
        ? t.titlePage
        : view.spread === N + 1
          ? t.closing
          : `${t.spread} ${view.spread - 1} / ${spreads.length}`
  const ended = view.spread === LAST && !view.flip

  return (
    <div ref={box} className="absolute inset-0 select-none" onPointerMove={poke} onPointerDown={poke}>
      <Table hex={color.hex} />

      {/* Stage: grab a page and drag it over, like turning a real one. */}
      <div
        className="absolute inset-0 flex items-center justify-center"
        style={{ perspective: Math.round(3 * W * fit), perspectiveOrigin: '50% 42%', touchAction: 'pinch-zoom' }}
        onPointerDown={e => {
          if (e.button !== 0 || full !== null) return
          drag.current = { x: e.clientX, y: e.clientY, t: e.timeStamp, vx: 0, lastX: e.clientX, on: false, moved: false }
        }}
        onPointerMove={e => {
          const d = drag.current
          // A mouse that was let go outside the stage left a stale press behind.
          if (!d || (e.pointerType === 'mouse' && e.buttons === 0 && !d.on)) return
          const dx = e.clientX - d.x
          if (!d.on) {
            if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(e.clientY - d.y) * 1.2) return
            d.moved = true
            if (!startFlip(viewRef.current.spread + (dx < 0 ? 1 : -1), { drag: true, ms: T.flipHand })) {
              drag.current = null
              return
            }
            setPlaying(false)
            d.on = true
            e.currentTarget.setPointerCapture?.(e.pointerId)
          }
          const dt = Math.max(1, e.timeStamp - d.t)
          d.vx = (e.clientX - d.lastX) / dt
          d.lastX = e.clientX
          d.t = e.timeStamp
          // The page edge travels about two page widths on screen from one side to the other.
          const span = Math.max(120, 1.7 * W * fit)
          const dir = viewRef.current.flip?.dir ?? 1
          turnP.set(Math.max(0, Math.min(1, (-dir * dx) / span)))
        }}
        onPointerUp={() => {
          const d = drag.current
          if (!d?.on) return
          d.on = false
          const f = viewRef.current.flip
          if (!f) return
          const p = turnP.get()
          const flick = -f.dir * d.vx // px per ms along the turn
          const go = flick > 0.35 || (flick > -0.2 && p > 0.4)
          const left = go ? 1 - p : p
          animate(turnP, go ? 1 : 0, { duration: 0.25 + 0.6 * left, ease: [0.25, 0.6, 0.3, 1], onComplete: go ? land : fallBack })
        }}
        onPointerCancel={() => {
          const d = drag.current
          if (!d?.on) return
          d.on = false
          animate(turnP, 0, { duration: 0.35, ease: [0.25, 0.6, 0.3, 1], onComplete: fallBack })
        }}
        onClickCapture={e => {
          // A drag that ends on a photo turned the page; it shouldn't also open the photo.
          if (drag.current?.moved) {
            e.stopPropagation()
            e.preventDefault()
          }
          drag.current = null
        }}
      >
        {/*
          Fit with scale3d, not scale: a plain scale shrinks width and height but
          leaves depth full size, which blew every lifted or curling page up toward
          the camera (3–5× on a phone) and warped the curl under perspective.
        */}
        <div
          className="relative"
          style={{ width: 2 * W, height: H, transformStyle: 'preserve-3d', transform: `scale3d(${fit}, ${fit}, ${fit})`, transition: `transform ${SNAP.duration}s cubic-bezier(${SNAP.ease.join(',')})` }}
        >
          <motion.div
            className="absolute inset-0"
            style={{ transformStyle: 'preserve-3d', transformOrigin: '50% 50%' }}
            initial={false}
            animate={camera}
            transition={onPhoto ? GLIDE : { ...GLIDE, duration: 1.7 }}
          >
            <Book view={view} spec={spec} spreads={spreads} W={W} H={H} N={N} onCell={focusCell} p={turnP} />
          </motion.div>
        </div>
      </div>

      {/* Loading veil */}
      <AnimatePresence>
        {!ready && (
          <motion.div className="absolute inset-0 z-20 flex items-center justify-center bg-ink" initial={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.8 }}>
            <div className="flex flex-col items-center gap-4">
              <motion.span className="h-10 w-10 rounded-full border border-white/20 border-t-white/80" animate={{ rotate: 360 }} transition={{ duration: 1.1, repeat: Infinity, ease: 'linear' }} />
              <p className="t-label text-white/50">{t.loading}</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Top chrome */}
      <motion.div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start justify-between gap-3 p-4 sm:p-6" animate={{ opacity: chrome ? 1 : 0, y: chrome ? 0 : -8 }} transition={{ duration: 0.5 }}>
        <div className="min-w-0">
          <p className="t-label text-white/45">{t.album}</p>
          <p className="mt-1 truncate font-display text-[20px] font-medium leading-tight sm:text-[24px]">{spec.title || t.studio}</p>
          <p className="mt-0.5 text-[12.5px] tabular-nums text-white/50">{label}</p>
        </div>
        <button type="button" onClick={onClose} aria-label={t.close} className="pointer-events-auto flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur-md transition hover:bg-white/20 cursor-pointer">
          <Icon name="x" size={18} />
        </button>
      </motion.div>

      {/* Transport */}
      <motion.div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex flex-col items-center gap-3 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:p-6" animate={{ opacity: chrome ? 1 : 0, y: chrome ? 0 : 10 }} transition={{ duration: 0.5 }}>
        <Progress count={LAST + 1} at={view.spread} />
        <div className="pointer-events-auto flex items-center gap-2 rounded-full bg-white/10 p-1.5 backdrop-blur-md">
          <Transport icon="chevronLeft" label={t.prev} onClick={() => turn(view.spread - 1)} disabled={view.spread === 0 || !!view.flip} />
          <button
            type="button"
            onClick={() => (ended ? replay() : setPlaying(p => !p))}
            aria-label={ended ? t.replay : playing ? t.pause : t.play}
            className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-ink transition hover:scale-105 active:scale-95 cursor-pointer"
          >
            <Icon name={ended ? 'refresh' : playing ? 'pause' : 'play'} size={20} className={ended || !playing ? 'translate-x-px' : ''} />
          </button>
          <Transport icon="chevronRight" label={t.next} onClick={() => turn(view.spread + 1)} disabled={view.spread === LAST || !!view.flip} />
        </div>
        <p className="text-[11.5px] text-white/40">{cur ? t.tapHint : ''}</p>
        <p className="hidden text-[11px] text-white/25 lg:block">{t.keys}</p>
      </motion.div>

      {/* Full photo */}
      <AnimatePresence>
        {full !== null && flat[full] && (
          <FullPhoto
            k={flat[full]}
            at={full}
            count={flat.length}
            filter={spec.paper === 'matte' ? 'contrast(0.95) saturate(0.93)' : spec.paper === 'metallic' ? 'contrast(1.05) saturate(1.08)' : undefined}
            onStep={stepFull}
            onClose={closeFull}
            labels={{ close: t.backToAlbum, prev: t.prevPhoto, next: t.nextPhoto }}
          />
        )}
      </AnimatePresence>

      {/* Ending card */}
      <AnimatePresence>
        {ended && (
          <motion.div className="pointer-events-none absolute inset-0 z-10 flex items-end justify-center pb-[26svh] sm:items-center sm:pb-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.9, delay: 0.5 }}>
            <div className="mx-6 max-w-md text-center">
              {lang === 'ta' ? <Kolam size={44} className="mx-auto text-white/60" strokeWidth={1.2} /> : <span className="mx-auto block h-px w-12 bg-white/40" />}
              <p className="t-label mt-4 text-white/50">{t.theEnd}</p>
              <p className="mt-2 font-display text-[30px] font-medium leading-tight sm:text-[36px]">{spec.title || t.studio}</p>
              <p className="mt-3 text-[13px] leading-relaxed text-white/50">{t.fin}</p>
              <div className="pointer-events-auto mt-6 flex items-center justify-center gap-2">
                <button type="button" onClick={replay} className="flex h-11 items-center gap-2 whitespace-nowrap rounded-md bg-white px-5 text-[14px] font-semibold text-ink transition-colors duration-200 hover:bg-[#ececee] active:translate-y-px cursor-pointer">
                  <Icon name="refresh" size={16} /> {t.replay}
                </button>
                <button type="button" onClick={onClose} className="btn-dark flex h-11 items-center whitespace-nowrap rounded-md px-5 text-[14px] font-semibold transition-colors duration-200 active:translate-y-px cursor-pointer">
                  {t.close}
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

/** The tapped photo, uncropped and as large as the screen allows. Swipe or arrows to move, tap outside or Esc to go back. */
function FullPhoto({ k, at, count, filter, onStep, onClose, labels }: { k: PhotoRef; at: number; count: number; filter?: string; onStep: (d: number) => void; onClose: () => void; labels: { close: string; prev: string; next: string } }) {
  return (
    <motion.div
      className="absolute inset-0 z-30 flex items-center justify-center bg-black/92 backdrop-blur-sm"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
      onClick={onClose}
    >
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.img
          key={k}
          src={photoSrc(k, 2000)}
          alt=""
          draggable={false}
          className="max-h-[calc(100svh-9rem)] max-w-[calc(100vw-2rem)] touch-none object-contain shadow-[0_30px_60px_-20px_rgba(0,0,0,0.9)] sm:max-w-[calc(100vw-9rem)]"
          style={{ filter }}
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.98 }}
          transition={{ duration: 0.3 }}
          drag="x"
          dragSnapToOrigin
          dragElastic={0.4}
          onDragEnd={(_, info) => {
            if (info.offset.x < -60 || info.velocity.x < -400) onStep(1)
            else if (info.offset.x > 60 || info.velocity.x > 400) onStep(-1)
          }}
          onClick={e => e.stopPropagation()}
        />
      </AnimatePresence>

      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between p-4 sm:p-6">
        <p className="text-[12.5px] tabular-nums text-white/60">
          {at + 1} / {count}
        </p>
        <button type="button" onClick={e => (e.stopPropagation(), onClose())} aria-label={labels.close} className="pointer-events-auto flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur-md transition hover:bg-white/20 cursor-pointer">
          <Icon name="x" size={18} />
        </button>
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-center gap-3 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:inset-y-0 sm:items-center sm:justify-between sm:p-6">
        {[
          { d: -1, icon: 'chevronLeft' as const, label: labels.prev, off: at === 0 },
          { d: 1, icon: 'chevronRight' as const, label: labels.next, off: at === count - 1 },
        ].map(b => (
          <button
            key={b.d}
            type="button"
            disabled={b.off}
            onClick={e => (e.stopPropagation(), onStep(b.d))}
            aria-label={b.label}
            className="pointer-events-auto flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur-md transition hover:bg-white/20 disabled:opacity-25 cursor-pointer disabled:cursor-default"
          >
            <Icon name={b.icon} size={20} />
          </button>
        ))}
      </div>
    </motion.div>
  )
}

function Transport({ icon, label, onClick, disabled }: { icon: 'chevronLeft' | 'chevronRight'; label: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} aria-label={label} className="flex h-11 w-11 items-center justify-center rounded-full text-white transition hover:bg-white/15 disabled:opacity-30 disabled:hover:bg-transparent cursor-pointer disabled:cursor-default">
      <Icon name={icon} size={20} />
    </button>
  )
}

function Progress({ count, at }: { count: number; at: number }) {
  return (
    <div className="flex items-center gap-1" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <span key={i} className={`h-1 rounded-full transition-all duration-500 ${i === at ? 'w-6 bg-white' : i < at ? 'w-1.5 bg-white/60' : 'w-1.5 bg-white/20'}`} />
      ))}
    </div>
  )
}

/** Velvet tabletop: deep ink, a warm pool of light where the album sits, and the album colour bleeding softly into the shadows. */
function Table({ hex }: { hex: string }) {
  const lang = useLang()
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden="true">
      <div className="absolute inset-0" style={{ background: `radial-gradient(70% 55% at 50% 48%, ${shade(hex, -0.6)} 0%, #121214 45%, #060607 100%)` }} />
      <div className="absolute inset-0 opacity-[0.35] mix-blend-soft-light" style={{ backgroundImage: GRAIN, backgroundSize: '220px' }} />
      <motion.div
        className="absolute left-1/2 top-[44%] h-[70vmin] w-[90vmin] -translate-x-1/2 -translate-y-1/2 rounded-full"
        style={{ background: 'radial-gradient(ellipse at center, rgba(255,235,200,0.14), transparent 65%)' }}
        animate={{ opacity: [0.7, 1, 0.7], scale: [1, 1.06, 1] }}
        transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut' }}
      />
      {lang === 'ta' && <div className="kolam-bg-white absolute inset-0 opacity-[0.05]" style={{ maskImage: 'radial-gradient(ellipse at center, #000 20%, transparent 70%)', WebkitMaskImage: 'radial-gradient(ellipse at center, #000 20%, transparent 70%)' }} />}
    </div>
  )
}

// ─── The book ────────────────────────────────────────────────────────────────

interface BookProps {
  view: View
  spec: AlbumSpec
  spreads: PhotoSpread[]
  W: number
  H: number
  N: number
  onCell: (i: number) => void
  /** Turn progress of the leaf that is turning. */
  p: MotionValue<number>
}

/**
 * Every leaf is a persistent element hinged on the spine: leaf k carries the
 * right page of spread k on its front and the left page of spread k+1 on its
 * back, and simply rotates to -180° once the reader is past it. Nothing mounts
 * or unmounts during a turn, so images never reload mid-flip. Leaves far from
 * the current spread render blank to keep the DOM light.
 */
function Book({ view, spec, spreads, W, H, N, onCell, p }: BookProps) {
  const LAST = N + 2
  const { spread, flip } = view
  // Closed on either end, the book sits centred under the camera; open, the spine is the centre.
  const offset = spread === 0 ? -W / 2 : spread === LAST ? W / 2 : 0
  const thickness = 10 + spec.sheets * 0.22
  const leftOpen = spread > 0
  const rightOpen = spread < LAST
  const deep = -(LAST + 6)

  return (
    <motion.div className="absolute inset-0" style={{ transformStyle: 'preserve-3d' }} initial={false} animate={{ x: offset }} transition={GLIDE}>
      {/* floor shadow */}
      <div className="absolute" style={{ left: 0, top: 0, width: 2 * W, height: H, transform: `translateZ(${deep - thickness}px)` }}>
        <motion.div className="absolute inset-0" initial={false} animate={{ left: leftOpen ? 0 : W, right: rightOpen ? 0 : W }} transition={GLIDE} style={{ top: 0, bottom: 0, boxShadow: '0 60px 90px -30px rgba(0,0,0,0.75), 0 20px 30px -10px rgba(0,0,0,0.5)', background: '#111' }} />
      </div>
      <PageBlock side="left" W={W} H={H} thickness={thickness} visible={leftOpen} z={deep} />
      <PageBlock side="right" W={W} H={H} thickness={thickness} visible={rightOpen} z={deep} />

      {Array.from({ length: LAST }, (_, k) => {
        const turned = k < spread
        const depth = turned ? -(spread - 1 - k) : -(k - spread)
        const near = Math.abs(k - spread) <= 2 || Math.abs(k + 1 - spread) <= 2
        const live = !flip && (k === spread || k === spread - 1)
        const chain = k >= spread - 2 && k <= spread + 1
        return <Leaf key={k} k={k} turned={turned} depth={depth} flipping={!!flip && flip.a === k} near={near} live={live} chain={chain} view={view} spec={spec} spreads={spreads} W={W} H={H} N={N} onCell={onCell} p={p} />
      })}

      {/* shadows the turning leaf throws on the page it uncovers, then on the page it lands on */}
      {flip && <TurnShadows p={p} dir={flip.dir} W={W} />}
      {/* gutter shadow */}
      <motion.div className="pointer-events-none absolute inset-y-0 left-1/2 w-[14%] -translate-x-1/2" style={{ z: 1, background: 'linear-gradient(90deg, transparent, rgba(0,0,0,0.14) 44%, rgba(0,0,0,0.32) 50%, rgba(0,0,0,0.12) 56%, transparent)' }} initial={false} animate={{ opacity: leftOpen && rightOpen ? 1 : 0 }} transition={{ duration: 0.4 }} />
    </motion.div>
  )
}

/** Stacked page edges under each half so the open album has visible depth. */
function PageBlock({ side, W, H, thickness, visible, z }: { side: 'left' | 'right'; W: number; H: number; thickness: number; visible: boolean; z: number }) {
  const lines = Math.max(3, Math.round(thickness / 2.2))
  const shadow = Array.from({ length: lines }, (_, i) => `${side === 'left' ? -(i + 1) * 0.6 : (i + 1) * 0.6}px ${(i + 1) * 1.1}px 0 ${i % 2 ? '#d9d9dc' : '#f4f4f5'}`).join(', ')
  return (
    <motion.div
      className="pointer-events-none absolute rounded-[3px]"
      style={{ left: side === 'left' ? 2 : W, top: 2, width: W - 2, height: H - 4, background: '#fff', boxShadow: shadow, transform: `translateZ(${z}px)` }}
      initial={false}
      animate={{ opacity: visible ? 1 : 0 }}
      transition={{ duration: 0.4 }}
    />
  )
}

interface LeafProps extends BookProps {
  k: number
  turned: boolean
  depth: number
  flipping: boolean
  near: boolean
  live: boolean
  /** Leaves next to the open spread are drawn as bendable strips so they can curl when turned. */
  chain: boolean
}

const FLIP_EASE = [0.55, 0.05, 0.25, 1] as const

/** Hinge-by-hinge curl as the turn runs: the free edge leads while the page lifts, then trails as it floats down. */
function curl(v: number) {
  const lead = Math.sin(Math.PI * Math.min(v / 0.62, 1))
  const trail = Math.sin(Math.PI * Math.max((v - 0.55) / 0.45, 0))
  return -12 * lead + 7 * trail
}

function Leaf({ k, turned, depth, flipping, near, live, chain, view, spec, spreads, W, H, N, onCell, p }: LeafProps) {
  // Front is live when this leaf tops the right stack, back when it tops the left.
  const frontLive = live && !turned
  const backLive = live && turned
  const front = near ? <Page index={k} side="right" spec={spec} spreads={spreads} W={W} H={H} N={N} view={frontLive ? view : null} onCell={onCell} /> : <Blank />
  const back = near ? <Page index={k + 1} side="left" spec={spec} spreads={spreads} W={W} H={H} N={N} view={backLive ? view : null} onCell={onCell} /> : <Blank />
  // A turning leaf goes from where it lay to where `turned` says it ends.
  const end = turned ? -180 : 0
  const start = turned ? 0 : -180
  const sign = turned ? 1 : -1
  const rotateY = useTransform(p, v => (flipping ? start + (end - start) * v : end))
  // Lifts off the stack mid-turn, as paper arches away from its neighbours.
  const z = useTransform(p, v => depth + (flipping ? 52 * Math.sin(Math.PI * v) : 0))
  const bend = useTransform(p, v => (flipping ? sign * curl(v) : 0))
  // Light grazes the page as it stands on edge: darkest at 90°, clear when it lies flat.
  const shade = useTransform(p, v => (flipping ? Math.sin(Math.PI * v) : 0))
  return (
    <motion.div className="absolute" style={{ left: W, top: 0, width: W, height: H, transformOrigin: '0% 50%', transformStyle: 'preserve-3d', pointerEvents: 'none', rotateY, z }}>
      <Strip i={0} n={chain ? STRIPS : 1} W={W} H={H} bend={bend} shade={shade} front={front} back={back} frontLive={frontLive} backLive={backLive} />
    </motion.div>
  )
}

/** Strips a leaf can bend into while it turns; the leaves at rest use one. */
const STRIPS = 8
/** Logical px each strip overlaps the next (about 1 screen px at phone scale). */
const SEAM = 3

/**
 * One vertical strip of a leaf, hinged on the previous strip's outer edge.
 * Each strip draws the whole page shifted under a clip, so a chain of them
 * reads as one sheet. Hinges bend more toward the free edge, so the sheet
 * curls the way paper does when you lift it by its edge, not in a stiff arc.
 */
function Strip({ i, n, W, H, bend, shade, front, back, frontLive, backLive }: { i: number; n: number; W: number; H: number; bend: MotionValue<number>; shade: MotionValue<number>; front: ReactNode; back: ReactNode; frontLive: boolean; backLive: boolean }) {
  const w = W / n
  const last = i === n - 1
  // Each strip runs a little past its hinge into the next, so no hairline of table shows through the bend.
  const lap = last ? 0 : SEAM
  const face: CSSProperties = { position: 'absolute', top: 0, bottom: 0, left: 0, right: -lap, backfaceVisibility: 'hidden', overflow: 'hidden' }
  const weight = n > 2 && i > 0 ? 0.3 + (1.4 * (i - 1)) / (n - 2) : 1
  const rotateY = useTransform(bend, b => (i === 0 ? 0 : b * weight))
  // The curled edge turns furthest from the light, so it darkens most.
  const depth = n === 1 ? 0.4 : 0.12 + 0.38 * (i / (n - 1))
  const opacity = useTransform(shade, v => v * depth)
  // A soft sheen rides the bend: brightest across the middle of the curl.
  const sheen = useTransform([shade, bend], ([v, b]: number[]) => (n === 1 ? 0 : v * Math.min(1, Math.abs(b) / 10) * 0.35 * Math.sin((Math.PI * (i + 0.5)) / n)))
  return (
    <motion.div className="absolute top-0" style={{ left: i === 0 ? 0 : w, width: w, height: H, transformOrigin: '0% 50%', transformStyle: 'preserve-3d', pointerEvents: 'none', rotateY }}>
      {/* Only the live face takes taps: Safari hit-tests hidden backfaces, which would swallow taps on the photos. */}
      <div style={{ ...face, borderRadius: last ? '0 4px 4px 0' : 0, pointerEvents: frontLive ? 'auto' : 'none' }}>
        <div className="absolute top-0" style={{ left: -i * w, width: W, height: H }}>
          {front}
        </div>
        <motion.div className="pointer-events-none absolute inset-0" style={{ background: 'linear-gradient(90deg, rgba(0,0,0,0.42), rgba(0,0,0,0.6))', opacity }} />
        <motion.div className="pointer-events-none absolute inset-0" style={{ background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.9) 50%, transparent)', mixBlendMode: 'soft-light', opacity: sheen }} />
      </div>
      <div style={{ ...face, transform: 'rotateY(180deg)', borderRadius: last ? '4px 0 0 4px' : 0, pointerEvents: backLive ? 'auto' : 'none' }}>
        <div className="absolute top-0" style={{ left: -(n - 1 - i) * w + lap, width: W, height: H }}>
          {back}
        </div>
        <motion.div className="pointer-events-none absolute inset-0" style={{ background: 'linear-gradient(270deg, rgba(0,0,0,0.42), rgba(0,0,0,0.6))', opacity }} />
        <motion.div className="pointer-events-none absolute inset-0" style={{ background: 'linear-gradient(270deg, transparent, rgba(255,255,255,0.9) 50%, transparent)', mixBlendMode: 'soft-light', opacity: sheen }} />
      </div>
      {!last && <Strip i={i + 1} n={n} W={W} H={H} bend={bend} shade={shade} front={front} back={back} frontLive={frontLive} backLive={backLive} />}
    </motion.div>
  )
}

/**
 * The turning leaf's shadow: first on the page it uncovers, deepest by the
 * spine where the leaf still hangs close, then on the page it settles onto,
 * closing up as it lands.
 */
function TurnShadows({ p, dir, W }: { p: MotionValue<number>; dir: 1 | -1; W: number }) {
  const lift = useTransform(p, v => 0.55 * Math.sin(Math.PI * Math.min(v / 0.5, 1)))
  const settle = useTransform(p, v => 0.6 * Math.sin(Math.PI * Math.max((v - 0.5) / 0.5, 0)))
  const fromRight = dir === 1
  return (
    <>
      <motion.div className="pointer-events-none absolute inset-y-0" style={{ left: fromRight ? W : 0, width: W, z: 0.5, opacity: lift, background: `linear-gradient(${fromRight ? 90 : 270}deg, rgba(0,0,0,0.75), rgba(0,0,0,0.25) 45%, transparent 85%)` }} />
      <motion.div className="pointer-events-none absolute inset-y-0" style={{ left: fromRight ? 0 : W, width: W, z: 0.5, opacity: settle, background: `linear-gradient(${fromRight ? 270 : 90}deg, rgba(0,0,0,0.75), rgba(0,0,0,0.25) 40%, transparent 80%)` }} />
    </>
  )
}

// ─── Pages ───────────────────────────────────────────────────────────────────

interface PageProps {
  index: number
  side: 'left' | 'right'
  spec: AlbumSpec
  spreads: PhotoSpread[]
  W: number
  H: number
  N: number
  /** Current view when this page is live (tappable, highlights the focused photo); null on a turning leaf. */
  view: View | null
  onCell: (i: number) => void
}

/** Renders one page of a numbered spread: cover faces, endpapers, title page, colophon, or half of a photo spread. */
function Page({ index, side, spec, spreads, W, H, N, view, onCell }: PageProps) {
  const LAST = N + 2
  const color = colorOf(spec.color)
  if (index === 0) return side === 'right' ? <CoverFace spec={spec} photo={spreads[0]?.photos[0]} W={W} /> : null
  if (index === LAST) return side === 'left' ? <CoverFace spec={spec} W={W} back /> : null
  if (index === 1) return side === 'left' ? <Endpaper hex={color.hex} spec={spec} W={W} /> : <TitlePage spec={spec} W={W} />
  if (index === N + 1) return side === 'left' ? <Colophon spec={spec} W={W} count={spreads.reduce((n, s) => n + s.photos.length, 0)} /> : <Endpaper hex={color.hex} spec={spec} W={W} />
  const s = spreads[index - 2]
  if (!s) return <Blank />
  return <PhotoHalf spread={s} n={index - 1} side={side} spec={spec} W={W} H={H} view={view} onCell={onCell} />
}

const Blank = () => <div className="absolute inset-0 bg-white" />

function CoverFace({ spec, photo, W, back = false }: { spec: AlbumSpec; photo?: PhotoRef; W: number; back?: boolean }) {
  const color = colorOf(spec.color)
  const font = fontOf(spec.font)
  const light = isLight(color.hex)
  const acrylic = spec.cover === 'acrylic'
  const ink = acrylic ? '#ffffff' : color.ink
  const titleStyle: CSSProperties = {
    fontFamily: font.family,
    fontStyle: font.italic ? 'italic' : 'normal',
    color: ink,
    textShadow: light && !acrylic ? '0 1px 0 rgba(255,255,255,0.7), 0 -1px 0 rgba(0,0,0,0.08)' : '0 1px 1px rgba(0,0,0,0.45), 0 -0.5px 0 rgba(255,255,255,0.15)',
  }
  return (
    <div className="absolute inset-0 overflow-hidden" style={{ borderRadius: back ? '6px 2px 2px 6px' : '2px 6px 6px 2px', boxShadow: back ? 'inset -3px 0 6px rgba(0,0,0,0.25)' : 'inset 3px 0 6px rgba(0,0,0,0.25)' }}>
      <Surface cover={back && acrylic ? 'leather' : spec.cover} hex={color.hex} photo={back ? undefined : photo}>
        {!back && (
          <div className={`absolute inset-0 flex flex-col items-center px-[10%] text-center ${acrylic ? 'justify-end pb-[11%]' : 'justify-center'}`}>
            <p className="max-w-full break-words leading-[1.1]" style={{ ...titleStyle, fontSize: Math.max(18, W * 0.085) }}>
              {spec.title || '—'}
            </p>
            {spec.subtitle && (
              <p className="mt-3 max-w-full break-words" style={{ ...titleStyle, fontStyle: 'normal', fontFamily: font.key === 'modern' ? font.family : undefined, fontSize: Math.max(9, W * 0.03), letterSpacing: '0.22em', opacity: 0.85 }}>
                {spec.subtitle}
              </p>
            )}
            {!acrylic && spec.cover !== 'silk' && <span className="mt-4 h-px w-10" style={{ background: ink, opacity: 0.4 }} />}
          </div>
        )}
        {back && (
          <div className="absolute inset-x-0 bottom-[8%] flex justify-center">
            <span className="t-label" style={{ color: ink, opacity: 0.45, fontSize: Math.max(8, W * 0.022) }}>
              The Treasure Captures Events
            </span>
          </div>
        )}
      </Surface>
      <div className={`pointer-events-none absolute inset-y-0 w-5 ${back ? 'right-0' : 'left-0'}`} style={{ background: back ? 'linear-gradient(270deg, rgba(0,0,0,0.28), rgba(255,255,255,0.06) 40%, transparent)' : 'linear-gradient(90deg, rgba(0,0,0,0.28), rgba(255,255,255,0.06) 40%, transparent)' }} />
    </div>
  )
}

function Endpaper({ hex, spec, W }: { hex: string; spec: AlbumSpec; W: number }) {
  const base = shade(hex, isLight(hex) ? -0.08 : -0.35)
  const ink = isLight(hex) ? 'rgba(10,10,11,0.35)' : 'rgba(255,255,255,0.35)'
  const initials = spec.title
    .split(/\s*&\s*|\s+and\s+/i)
    .map(s => s.trim()[0])
    .filter(Boolean)
    .slice(0, 2)
    .join(' · ')
  const font = fontOf(spec.font)
  return (
    <div className="absolute inset-0 overflow-hidden" style={{ background: base }}>
      <div className="absolute inset-0 opacity-50 mix-blend-soft-light" style={{ backgroundImage: GRAIN, backgroundSize: '160px' }} />
      <div className="absolute inset-0" style={{ backgroundImage: `radial-gradient(circle, ${ink} 0.8px, transparent 1.3px)`, backgroundSize: '18px 18px', opacity: 0.5 }} />
      <div className="absolute inset-[6%] rounded-[2px] border" style={{ borderColor: ink }} />
      {initials && (
        <div className="absolute inset-0 flex items-center justify-center">
          <span style={{ fontFamily: font.family, fontStyle: font.italic ? 'italic' : 'normal', color: ink, fontSize: W * 0.13, letterSpacing: '0.08em' }}>{initials}</span>
        </div>
      )}
    </div>
  )
}

function TitlePage({ spec, W }: { spec: AlbumSpec; W: number }) {
  const t = useT(copy)
  const lang = useLang()
  const font = fontOf(spec.font)
  return (
    <div className="absolute inset-0 overflow-hidden bg-[#faf8f3] text-ink">
      <div className="absolute inset-0 opacity-[0.12] mix-blend-multiply" style={{ backgroundImage: GRAIN, backgroundSize: '140px' }} />
      <div className="absolute inset-0 flex flex-col items-center justify-center px-[12%] text-center">
        {lang === 'ta' ? <Kolam size={W * 0.12} className="text-ruby/70" strokeWidth={1.2} animate={false} /> : <span className="block h-px bg-ruby/50" style={{ width: W * 0.12 }} />}
        <p className="t-label mt-[6%] text-ink/45" style={{ fontSize: Math.max(8, W * 0.024) }}>
          {t.album}
        </p>
        <p className="mt-[4%] max-w-full break-words leading-[1.08]" style={{ fontFamily: font.family, fontStyle: font.italic ? 'italic' : 'normal', fontSize: Math.max(20, W * 0.11) }}>
          {spec.title || '—'}
        </p>
        {spec.subtitle && (
          <p className="mt-[5%] text-ink/55" style={{ fontSize: Math.max(9, W * 0.032), letterSpacing: '0.2em' }}>
            {spec.subtitle}
          </p>
        )}
        <span className="mt-[8%] block h-px bg-fg/15" style={{ width: W * 0.08 }} />
        <p className="mt-[4%] text-ink/40" style={{ fontSize: Math.max(8, W * 0.022), letterSpacing: '0.16em' }}>
          {t.studio.toUpperCase()}
        </p>
      </div>
    </div>
  )
}

function Colophon({ spec, W, count }: { spec: AlbumSpec; W: number; count: number }) {
  const t = useT(copy)
  const font = fontOf(spec.font)
  return (
    <div className="absolute inset-0 overflow-hidden bg-[#faf8f3] text-ink">
      <div className="absolute inset-0 opacity-[0.12] mix-blend-multiply" style={{ backgroundImage: GRAIN, backgroundSize: '140px' }} />
      <div className="absolute inset-0 flex flex-col items-center justify-center px-[14%] text-center">
        <p style={{ fontFamily: font.family, fontStyle: font.italic ? 'italic' : 'normal', fontSize: Math.max(16, W * 0.07) }}>{t.theEnd}</p>
        <p className="mt-[4%] text-ink/55" style={{ fontSize: Math.max(9, W * 0.03), letterSpacing: '0.14em' }}>
          {count} {t.photographs}
        </p>
        <span className="mt-[8%] block h-px bg-fg/15" style={{ width: W * 0.08 }} />
        <p className="mt-[5%] text-ink/40" style={{ fontSize: Math.max(8, W * 0.022), letterSpacing: '0.16em' }}>
          {t.colophon.toUpperCase()}
        </p>
        <p className="mt-[2%] text-ink/70" style={{ fontFamily: font.family, fontSize: Math.max(12, W * 0.045) }}>
          {t.studio}
        </p>
      </div>
    </div>
  )
}

/** One half of a photo spread. The full 2W layout is drawn and clipped, so panoramas run across the gutter. */
function PhotoHalf({ spread, n, side, spec, W, H, view, onCell }: { spread: PhotoSpread; n: number; side: 'left' | 'right'; spec: AlbumSpec; W: number; H: number; view: View | null; onCell: (i: number) => void }) {
  const matte = spec.paper === 'matte'
  const filter = matte ? 'contrast(0.95) saturate(0.93)' : spec.paper === 'metallic' ? 'contrast(1.05) saturate(1.08)' : undefined
  const focused = view && view.focus >= 0 && view.focus < spread.cells.length ? view.focus : -1
  return (
    <div className="absolute inset-0 bg-white">
      <div className="absolute inset-0 opacity-[0.07] mix-blend-multiply" style={{ backgroundImage: GRAIN, backgroundSize: '120px' }} />
      <div className="absolute top-0" style={{ left: side === 'left' ? 0 : -W, width: 2 * W, height: H }}>
        {spread.cells.map(([x, y, w, h], i) => {
          const big = w >= 40 || h >= 60
          const k = spread.photos[i]
          if (!k) return null
          return (
            <button
              key={i}
              type="button"
              disabled={!view}
              tabIndex={view ? 0 : -1}
              onClick={() => onCell(i)}
              aria-label={`${n}.${i + 1}`}
              className={`absolute overflow-hidden bg-fg/5 ${view ? 'cursor-pointer' : 'cursor-default'}`}
              style={{ left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%`, boxShadow: focused === i ? '0 0 0 2px rgba(159,10,48,0.6)' : '0 1px 2px rgba(0,0,0,0.08)', transition: 'box-shadow 0.4s' }}
            >
              <img src={photoSrc(k, big ? 1400 : 900)} alt="" draggable={false} className="h-full w-full object-cover" style={{ filter }} loading="eager" decoding="async" />
              {spec.paper !== 'matte' && <span className="pointer-events-none absolute inset-0" style={{ background: 'linear-gradient(125deg, transparent 40%, rgba(255,255,255,0.14) 52%, transparent 64%)' }} />}
            </button>
          )
        })}
      </div>
      {/* page number */}
      <span className={`pointer-events-none absolute bottom-[2.2%] font-display italic text-ink/35 ${side === 'left' ? 'left-[3.5%]' : 'right-[3.5%]'}`} style={{ fontSize: Math.max(8, W * 0.022) }}>
        {String(side === 'left' ? n * 2 - 1 : n * 2).padStart(2, '0')}
      </span>
      {spec.paper === 'metallic' && <div className="pointer-events-none absolute inset-0" style={{ background: 'linear-gradient(120deg, rgba(255,255,255,0) 30%, rgba(255,240,244,0.22) 50%, rgba(255,255,255,0) 70%)', mixBlendMode: 'screen' }} />}
    </div>
  )
}

/** Launcher card: the closed album resting on the table, shown on the e-album page before the viewer opens. */
export function EAlbumPoster({ spec, photo, children, className = '' }: { spec: AlbumSpec; photo?: PhotoRef; children?: ReactNode; className?: string }) {
  const color = colorOf(spec.color)
  const font = fontOf(spec.font)
  const ink = spec.cover === 'acrylic' ? '#fff' : color.ink
  return (
    <div className={`relative isolate overflow-hidden rounded-[28px] sm:rounded-[32px] ${className}`} style={{ background: `radial-gradient(80% 70% at 50% 40%, ${shade(color.hex, -0.55)} 0%, #121214 55%, #060607 100%)` }}>
      <div className="pointer-events-none absolute inset-0 opacity-[0.35] mix-blend-soft-light" style={{ backgroundImage: GRAIN, backgroundSize: '220px' }} />
      <div className="absolute inset-0 flex items-center justify-center" style={{ perspective: 1400 }}>
        <motion.div
          className="relative h-[62%] overflow-hidden rounded-[3px_6px_6px_3px] shadow-[0_40px_60px_-20px_rgba(0,0,0,0.8)]"
          style={{ aspectRatio: (SIZE_RATIO[spec.size] ?? SIZE_RATIO['12x30']).ratio, transformStyle: 'preserve-3d' }}
          initial={{ rotateX: 40, rotateZ: -6, y: 10 }}
          animate={{ rotateX: [40, 36, 40], y: [10, 2, 10] }}
          transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut' }}
        >
          <Surface cover={spec.cover} hex={color.hex} photo={photo}>
            <div className={`absolute inset-0 flex flex-col items-center px-[10%] text-center ${spec.cover === 'acrylic' ? 'justify-end pb-[11%]' : 'justify-center'}`}>
              <p className="max-w-full break-words text-[clamp(14px,2.6vw,26px)] leading-[1.1]" style={{ fontFamily: font.family, fontStyle: font.italic ? 'italic' : 'normal', color: ink }}>
                {spec.title || '—'}
              </p>
            </div>
          </Surface>
        </motion.div>
      </div>
      {children}
    </div>
  )
}
