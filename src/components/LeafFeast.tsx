import { useRef, useState } from 'react'
import { AnimatePresence, motion, useInView, useReducedMotion } from 'motion/react'
import { Icon, type IconName } from './Icon'
import { EASE } from './motion'

/*
 * "What's in the package", served on a banana leaf, after the feast reel the
 * client sent. Half a leaf, midrib along the top, unrolls when it scrolls into
 * view; then each thing in the package is served onto it like a dish at a
 * wedding lunch, one ladle at a time: small portions along the top row, the
 * main shoot as the rice in front. Switching the package clears the leaf and
 * serves again. A numbered list beside it names every dish.
 */

export interface Dish { id: string; label: string; icon: IconName }
export interface Plate { key: string; name: string; dishes: Dish[] }

/** Where dishes go on the leaf, as % of its width / height; the first is the rice. */
const SLOTS: [number, number][] = [
  [70, 66], [19, 34], [31, 30], [43, 28], [55, 28], [67, 30], [79, 33],
  [26, 64], [41, 70], [89, 58], [12, 62], [54, 56],
]

/** Food colours for the servings: turmeric, beetroot, greens, sambar, curd, payasam… */
const FOOD = ['#f3c232', '#c2305a', '#5f9a3a', '#b3641e', '#f4eee0', '#e5862d', '#8d3b8f', '#d9a441', '#3f7f5f', '#c7402c', '#efe2b8']

const LEAF = 'M10 40 C 90 18, 260 8, 520 8 S 940 14, 990 26 C 996 120, 986 250, 960 330 C 820 382, 560 404, 320 396 C 160 388, 60 360, 18 320 C 4 230, 2 120, 10 40 Z'

export function LeafFeast({ plates, labels }: { plates: Plate[]; labels: { serve: string; again: string } }) {
  const reduce = useReducedMotion()
  const ref = useRef<HTMLDivElement>(null)
  const seen = useInView(ref, { once: true, amount: 0.35 })
  const [pick, setPick] = useState(plates.length - 1)
  const [round, setRound] = useState(0)
  const plate = plates[pick]
  const dishes = plate.dishes.slice(0, SLOTS.length)
  const lag = reduce ? 0 : 0.22

  return (
    <div ref={ref}>
      <div className="mb-6 flex flex-wrap items-center justify-center gap-2">
        {plates.map((p, i) => (
          <button key={p.key} type="button" onClick={() => { setPick(i); setRound(r => r + 1) }} aria-pressed={i === pick}
            className={`min-h-10 whitespace-nowrap rounded-full border px-4 text-[13.5px] font-semibold transition cursor-pointer ${i === pick ? 'border-ruby bg-ruby text-white' : 'border-fg/15 text-fg/70 hover:border-fg/40'}`}>
            {p.name}
          </button>
        ))}
        <button type="button" onClick={() => setRound(r => r + 1)} className="ml-1 inline-flex min-h-10 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-[13px] text-fg/55 transition hover:text-fg cursor-pointer">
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

          {seen && (
            <AnimatePresence mode="popLayout">
              {dishes.map((d, i) => {
                const [x, y] = SLOTS[i]
                const main = i === 0
                const colour = main ? '#fbf8f0' : FOOD[(i - 1) % FOOD.length]
                const light = main || colour === '#f4eee0' || colour === '#efe2b8' || colour === '#f3c232'
                return (
                  <motion.div key={`${round}-${plate.key}-${d.id}`}
                    className="absolute flex items-center justify-center rounded-full"
                    style={{
                      left: `${x}%`, top: `${y}%`, width: main ? '17%' : '9.2%', aspectRatio: main ? '1.35 / 1' : '1 / 1', translateX: '-50%', translateY: '-50%',
                      background: main
                        ? 'radial-gradient(circle at 40% 35%, #ffffff, #f4efe2 55%, #e3dccb)'
                        : `radial-gradient(circle at 38% 32%, ${colour}, ${colour} 55%, rgba(0,0,0,0.25) 140%)`,
                      boxShadow: '0 10px 14px -8px rgba(0,0,0,0.55), inset 0 -3px 6px rgba(0,0,0,0.18), inset 0 2px 3px rgba(255,255,255,0.35)',
                      color: light ? '#3a2a10' : '#ffffff',
                    }}
                    initial={reduce ? { opacity: 0 } : { opacity: 0, y: -90, scale: 0.4, rotate: -40 }}
                    animate={{ opacity: 1, y: 0, scale: 1, rotate: 0 }}
                    exit={{ opacity: 0, scale: 0.6, transition: { duration: 0.2 } }}
                    transition={{ delay: 0.9 + i * lag, type: 'spring', stiffness: 260, damping: 17 }}
                  >
                    <Icon name={d.icon} size={main ? 26 : 16} className="drop-shadow-[0_1px_0_rgba(255,255,255,0.25)] max-sm:scale-75" />
                    <span className="absolute -right-1 -top-1 flex h-[1.35rem] min-w-[1.35rem] items-center justify-center rounded-full bg-ink px-1 text-[10.5px] font-semibold tabular-nums text-white ring-2 ring-[#2f7431] max-sm:h-4 max-sm:min-w-4 max-sm:text-[8.5px]">{i + 1}</span>
                  </motion.div>
                )
              })}
            </AnimatePresence>
          )}
        </div>

        {/* The menu card. */}
        <ol className="mx-auto w-full max-w-md space-y-2.5">
          <li className="t-label mb-3 text-fg/45">{labels.serve.replace('{x}', plate.name)}</li>
          {seen && dishes.map((d, i) => (
            <motion.li key={`${round}-${plate.key}-${d.id}`} className="flex items-center gap-3 text-[15px] text-fg/80"
              initial={{ opacity: 0, x: 14 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.9 + i * lag, duration: 0.5, ease: EASE }}>
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-fg/[0.07] text-[11px] font-semibold tabular-nums text-fg/70">{i + 1}</span>
              <Icon name={d.icon} size={16} className="shrink-0 text-ruby" />
              <span>{d.label}</span>
            </motion.li>
          ))}
        </ol>
      </div>
    </div>
  )
}
