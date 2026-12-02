import { useState, type ReactNode } from 'react'
import { motion, useReducedMotion } from 'motion/react'

/**
 * A card that turns over in 3D to show its back. Hover turns it on a mouse; a tap
 * (or Enter / Space) turns it anywhere else. The front holds everything a reader
 * needs, so nobody has to flip to compare; the back is the example picture.
 *
 * Spring with a small bounce, so a quick hover in and out retargets instead of
 * restarting. Reduced motion: the faces crossfade, no turn.
 */
export function FlipCard({ front, back, label, className = '' }: { front: ReactNode; back: ReactNode; label: string; className?: string }) {
  const reduce = useReducedMotion()
  const [flipped, setFlipped] = useState(false)
  const spring = { type: 'spring' as const, duration: 0.7, bounce: 0.18 }
  return (
    <button
      type="button"
      aria-pressed={flipped}
      aria-label={label}
      onClick={() => setFlipped(f => !f)}
      onPointerEnter={e => e.pointerType === 'mouse' && setFlipped(true)}
      onPointerLeave={e => e.pointerType === 'mouse' && setFlipped(false)}
      className={`group relative block h-full w-full cursor-pointer text-left [perspective:1200px] focus-visible:outline-none ${className}`}
    >
      <motion.span
        className="relative block h-full [transform-style:preserve-3d]"
        initial={false}
        animate={reduce ? undefined : { rotateY: flipped ? 180 : 0 }}
        transition={spring}
      >
        <motion.span
          className="relative block h-full [backface-visibility:hidden] group-focus-visible:ring-2 group-focus-visible:ring-ruby rounded-[22px] sm:rounded-[26px]"
          initial={false}
          animate={reduce ? { opacity: flipped ? 0 : 1 } : undefined}
          transition={{ duration: 0.2 }}
        >
          {front}
        </motion.span>
        <motion.span
          aria-hidden={!flipped}
          className="absolute inset-0 block overflow-hidden rounded-[22px] [backface-visibility:hidden] sm:rounded-[26px]"
          style={reduce ? undefined : { transform: 'rotateY(180deg)' }}
          initial={false}
          animate={reduce ? { opacity: flipped ? 1 : 0 } : undefined}
          transition={{ duration: 0.2 }}
        >
          {back}
        </motion.span>
      </motion.span>
    </button>
  )
}
