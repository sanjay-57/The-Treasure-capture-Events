import { useRef, useState } from 'react'
import { AnimatePresence, motion, useInView, useReducedMotion } from 'motion/react'
import { Icon, type IconName } from './Icon'
import { EASE } from './motion'

/*
 * "What's in the package", served on a banana leaf, after the feast reel the
 * client sent. Half a leaf, midrib along the top, unrolls when it scrolls into
 * view; then each thing in the package is served onto it like a dish at a
 * wedding lunch, one ladle at a time.
 *
 * The leaf is always laid for the biggest package: every place keeps its spot
 * and its number whichever package is picked. A smaller package lifts off what
 * it doesn't include and leaves the place empty and struck through, so you can
 * see what you'd be missing; a smaller portion of the same thing (A4 frame
 * instead of A3) is served smaller, with the bigger one named beside it. The
 * menu card lists every place the same way: struck through, "from Elite".
 */

/** One place on the leaf. `id` is the place, not the catalogue item: an A4 and an A3 frame share one. */
export interface Dish { id: string; label: string; icon: IconName }
/** Plates go smallest package first; the last one lays the leaf. */
export interface Plate { key: string; name: string; dishes: Dish[] }

/** Where dishes go on the leaf, as % of its width / height; the first is the rice. */
const SLOTS: [number, number][] = [
  [67, 66], [15, 31], [27, 28], [39, 26], [51, 25], [63, 26], [75, 28], [87, 32],
  [17, 64], [31, 69], [45, 70], [89, 63],
]

/** Food colours for the servings: turmeric, beetroot, greens, sambar, curd, payasam… */
const FOOD = ['#f3c232', '#c2305a', '#5f9a3a', '#b3641e', '#f4eee0', '#e5862d', '#8d3b8f', '#d9a441', '#3f7f5f', '#c7402c', '#efe2b8']
const LIGHT = new Set(['#f4eee0', '#efe2b8', '#f3c232'])

const LEAF = 'M10 40 C 90 18, 260 8, 520 8 S 940 14, 990 26 C 996 120, 986 250, 960 330 C 820 382, 560 404, 320 396 C 160 388, 60 360, 18 320 C 4 230, 2 120, 10 40 Z'

type Seat = { dish: Dish; here?: Dish; from: string }

export function LeafFeast({ plates, labels }: {
  plates: Plate[]
  /** serve: "On the {x} leaf"; count: "{n} of {m} served"; from: "From {x}". */
  labels: { serve: string; again: string; count: string; from: string }
}) {
  const reduce = useReducedMotion()
  const ref = useRef<HTMLDivElement>(null)
  const seen = useInView(ref, { once: true, amount: 0.35 })
  const [pick, setPick] = useState(plates.length - 1)
  const [round, setRound] = useState(0)
  /** True until the first package switch: the opening serve is slow, a switch is quick. */
  const [opening, setOpening] = useState(true)
  const plate = plates[pick]
  const top = plates[plates.length - 1]

  // The full leaf: the biggest package's places, then anything only a smaller one has.
  const places: Dish[] = [...top.dishes]
  for (const p of plates) for (const d of p.dishes) if (!places.some(x => x.id === d.id)) places.push(d)
  const seats: Seat[] = places.slice(0, SLOTS.length).map(dish => ({
    dish,
    here: plate.dishes.find(d => d.id === dish.id),
    from: plates.find(p => p.dishes.some(d => d.id === dish.id))!.name,
  }))
  const served = seats.filter(s => s.here).length

  const base = opening ? 0.9 : 0.05
  const lag = reduce ? 0 : opening ? 0.22 : 0.07

  return (
    <div ref={ref}>
      <div className="mb-6 flex flex-wrap items-center justify-center gap-2">
        {plates.map((p, i) => (
          <button key={p.key} type="button" onClick={() => { if (i !== pick) { setPick(i); setOpening(false) } }} aria-pressed={i === pick}
            className={`min-h-10 whitespace-nowrap rounded-full border px-4 text-[13.5px] font-semibold transition cursor-pointer ${i === pick ? 'border-ruby bg-ruby text-white' : 'border-fg/15 text-fg/70 hover:border-fg/40'}`}>
            {p.name}
          </button>
        ))}
        <button type="button" onClick={() => { setRound(r => r + 1); setOpening(true) }} className="ml-1 inline-flex min-h-10 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-[13px] text-fg/55 transition hover:text-fg cursor-pointer">
          <Icon name="refresh" size={14} />{labels.again}
        </button>
      </div>

      <div className="grid items-center gap-8 lg:grid-cols-[1.5fr_1fr] lg:gap-12">
        {/* The leaf. */}
        <div className="relative mx-auto aspect-[1000/410] w-full max-w-4xl">
          <motion.svg viewBox="0 0 1000 410" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden="true"
            initial={{ clipPath: 'inset(0 100% 0 0)' }} animate={seen ? { clipPath: 'inset(0 0% 0 0)' } : undefined} transition={{ duration: reduce ? 0 : 1.3, ease: EASE }}>
            <defs>
              <linearGradient id="leaf-g" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#3f8a3a" />
                <stop offset="0.5" stopColor="#2f7431" />
                <stop offset="1" stopColor="#245d27" />
              </linearGradient>
              <clipPath id="leaf-c"><path d={LEAF} /></clipPath>
            </defs>
            <path d={LEAF} fill="rgba(0,0,0,0.25)" transform="translate(6 14)" style={{ filter: 'blur(8px)' }} />
            <path d={LEAF} fill="url(#leaf-g)" />
            {/* Veins: fine diagonal lines running off the midrib. */}
            <g stroke="rgba(255,255,255,0.12)" strokeWidth="1.4" clipPath="url(#leaf-c)">
              {Array.from({ length: 38 }, (_, i) => {
                const x = 30 + i * 25.5
                return <path key={i} d={`M${x} 26 L${x - 26} 380`} />
              })}
            </g>
            <path d="M10 40 C 90 18, 260 8, 520 8 S 940 14, 990 26" fill="none" stroke="#a6c96a" strokeWidth="9" strokeLinecap="round" />
            <path d="M10 46 C 90 26, 260 17, 520 17 S 940 22, 990 33" fill="none" stroke="rgba(0,0,0,0.18)" strokeWidth="3" />
            <path d={LEAF} fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth="2" />
          </motion.svg>

          {seen && seats.map((s, i) => {
            const [x, y] = SLOTS[i]
            const main = i === 0
            const colour = main ? '#fbf8f0' : FOOD[(i - 1) % FOOD.length]
            const light = main || LIGHT.has(colour)
            const smaller = !!s.here && s.here.label !== s.dish.label
            return (
              <div key={s.dish.id} className="absolute" style={{ left: `${x}%`, top: `${y}%`, width: main ? '17%' : '9.2%', aspectRatio: main ? '1.35 / 1' : '1 / 1', transform: 'translate(-50%, -50%)' }}>
                {/* The empty place: always there, seen only when nothing is served on it. */}
                <motion.div className="absolute inset-0 flex items-center justify-center overflow-hidden rounded-full border-2 border-dashed border-white/30 text-white/35"
                  initial={{ opacity: 0 }} animate={{ opacity: s.here ? 0 : 1 }} transition={{ duration: 0.3, delay: s.here ? 0 : 0.2 }}>
                  <Icon name={s.dish.icon} size={main ? 22 : 14} className="max-sm:scale-75" />
                  <span className="absolute left-[8%] right-[8%] top-1/2 h-[2px] -rotate-[28deg] rounded-full bg-white/40" />
                </motion.div>

                <AnimatePresence>
                  {s.here && (
                    <motion.div key={`${round}-${smaller ? 'small' : 'full'}`}
                      className="absolute inset-0 flex items-center justify-center rounded-full"
                      style={{
                        background: main
                          ? 'radial-gradient(circle at 40% 35%, #ffffff, #f4efe2 55%, #e3dccb)'
                          : `radial-gradient(circle at 38% 32%, ${colour}, ${colour} 55%, rgba(0,0,0,0.25) 140%)`,
                        boxShadow: '0 10px 14px -8px rgba(0,0,0,0.55), inset 0 -3px 6px rgba(0,0,0,0.18), inset 0 2px 3px rgba(255,255,255,0.35)',
                        color: light ? '#3a2a10' : '#ffffff',
                      }}
                      initial={reduce ? { opacity: 0 } : { opacity: 0, y: -90, scale: 0.4, rotate: -40 }}
                      animate={{ opacity: 1, y: 0, scale: smaller ? 0.72 : 1, rotate: 0 }}
                      exit={reduce ? { opacity: 0 } : { opacity: 0, y: -40, scale: 0.5, transition: { duration: 0.28, ease: EASE } }}
                      transition={{ delay: base + i * lag, type: 'spring', stiffness: 260, damping: 17 }}
                    >
                      <Icon name={s.dish.icon} size={main ? 26 : 16} className="drop-shadow-[0_1px_0_rgba(255,255,255,0.25)] max-sm:scale-75" />
                    </motion.div>
                  )}
                </AnimatePresence>

                <span className={`absolute -right-1 -top-1 z-10 flex h-[1.35rem] min-w-[1.35rem] items-center justify-center rounded-full px-1 text-[10.5px] font-semibold tabular-nums ring-2 ring-[#2f7431] transition-colors duration-300 max-sm:h-4 max-sm:min-w-4 max-sm:text-[8.5px] ${s.here ? 'bg-ink text-white' : 'bg-[#4f8a4a] text-white/60'}`}>{i + 1}</span>
              </div>
            )
          })}
        </div>

        {/* The menu card: every place, struck through when this leaf leaves it empty. */}
        <div className="mx-auto w-full max-w-md">
          <p className="t-label mb-3 flex items-baseline justify-between gap-3 text-fg/45">
            <span>{labels.serve.replace('{x}', plate.name)}</span>
            <span className="tabular-nums normal-case tracking-normal">{labels.count.replace('{n}', String(served)).replace('{m}', String(seats.length))}</span>
          </p>
          <ol className="space-y-2.5">
            {seen && seats.map((s, i) => {
              const smaller = !!s.here && s.here.label !== s.dish.label
              return (
                <motion.li key={`${round}-${s.dish.id}`} className="flex items-center gap-3 text-[15px]"
                  initial={{ opacity: 0, x: 14 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: opening ? 0.9 + i * (reduce ? 0 : 0.22) : 0, duration: 0.5, ease: EASE }}>
                  <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold tabular-nums transition-colors duration-300 ${s.here ? 'bg-fg/[0.07] text-fg/70' : 'border border-dashed border-fg/20 text-fg/30'}`}>{i + 1}</span>
                  <Icon name={s.dish.icon} size={16} className={`shrink-0 transition-colors duration-300 ${s.here ? 'text-ruby' : 'text-fg/25'}`} />
                  <span className="min-w-0 flex-1">
                    <span className={`transition-colors duration-300 ${s.here ? 'text-fg/80' : 'text-fg/35 line-through decoration-fg/35'}`}>{(s.here ?? s.dish).label}</span>
                    {smaller && <span className="block text-[12px] text-fg/40">{top.name}: {s.dish.label}</span>}
                  </span>
                  {!s.here && (
                    <span className="shrink-0 whitespace-nowrap rounded-full border border-fg/12 px-2 py-0.5 text-[11px] font-semibold text-fg/45">{labels.from.replace('{x}', s.from)}</span>
                  )}
                </motion.li>
              )
            })}
          </ol>
        </div>
      </div>
    </div>
  )
}
