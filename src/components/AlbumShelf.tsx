import { motion, useReducedMotion } from 'motion/react'
import { Surface } from './AlbumSurface'
import { useLang, type Bi } from '../lib/i18n'
import type { PhotoRef } from '../lib/images'

/**
 * Album covers as books on a shelf (client review, Dec 2026): each stands spine-out; the
 * one you point at leans out, and the chosen one slides out and turns its cover to you.
 */
export function AlbumShelf<K extends string>({ covers, value, onChange, hex, photo, notes }: {
  covers: readonly { key: K; name: Bi }[]
  value: K
  onChange: (key: K) => void
  hex: string
  photo?: PhotoRef
  notes: Record<string, Bi | undefined>
}) {
  const lang = useLang()
  const reduce = useReducedMotion()
  const chosen = covers.find(c => c.key === value)
  return (
    <div>
      <div role="radiogroup" className="relative flex h-[210px] items-end justify-center gap-2 overflow-x-auto px-2 pb-[14px] sm:gap-3" style={{ perspective: 900 }}>
        {covers.map(c => {
          const on = c.key === value
          return (
            <motion.button
              key={c.key}
              type="button"
              role="radio"
              aria-checked={on}
              aria-label={c.name[lang]}
              onClick={() => onChange(c.key)}
              layout={!reduce}
              initial={false}
              animate={on ? { y: -14, width: 120, rotateY: 0 } : { y: 0, width: 38, rotateY: 0 }}
              whileHover={on || reduce ? undefined : { y: -8, rotateZ: -3 }}
              transition={{ type: 'spring', stiffness: 260, damping: 26 }}
              className="relative h-[170px] shrink-0 cursor-pointer overflow-hidden rounded-[4px] shadow-[0_14px_24px_-14px_rgba(10,10,11,0.6)] outline-offset-4"
              style={{ transformOrigin: 'bottom center' }}
            >
              <Surface cover={c.key} hex={hex} photo={photo} mini />
              {/* Spine shading and title; fades away as the book turns its cover to you. */}
              <motion.span
                aria-hidden="true"
                animate={{ opacity: on ? 0 : 1 }}
                className="absolute inset-0 flex items-center justify-center bg-gradient-to-r from-black/35 via-transparent to-black/35"
              >
                <span className="whitespace-nowrap text-[10.5px] font-semibold uppercase tracking-[0.18em] text-white/90 [writing-mode:vertical-rl]">{c.name[lang]}</span>
              </motion.span>
            </motion.button>
          )
        })}
        {/* The shelf board. */}
        <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[14px] rounded-[3px] bg-gradient-to-b from-[#8a5a34] to-[#5d3a1f] shadow-[0_10px_18px_-8px_rgba(0,0,0,0.5)]" />
      </div>
      {chosen && (
        <motion.div key={chosen.key} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="mt-4 text-center">
          <p className="text-[15px] font-semibold text-ink">{chosen.name[lang]}</p>
          {notes[chosen.key] && <p className="mt-0.5 text-[12.5px] text-ink/55">{notes[chosen.key]![lang]}</p>}
        </motion.div>
      )}
    </div>
  )
}
