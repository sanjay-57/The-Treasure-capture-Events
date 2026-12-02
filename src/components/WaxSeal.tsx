import { motion, useReducedMotion } from 'motion/react'

/**
 * A small wax seal that presses down onto whatever it sits in: the "sealed and sent"
 * moment of the booking submit (from the hold-to-seal reel; a plain tap still submits,
 * since a hold on the main conversion button would read as a dead button).
 *
 * Drop (220ms, strong ease-out) → squash on contact → settle. Reduced motion: fades in.
 */
export function WaxSeal({ size = 22, className = '' }: { size?: number; className?: string }) {
  const reduce = useReducedMotion()
  return (
    <motion.span
      aria-hidden="true"
      className={`relative inline-block shrink-0 ${className}`}
      style={{ width: size, height: size }}
      initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 1.6, rotate: -14, y: -6 }}
      animate={reduce ? { opacity: 1 } : { opacity: 1, scale: [1.6, 0.9, 1], rotate: [-14, 2, 0], y: [-6, 0, 0] }}
      transition={reduce ? { duration: 0.2 } : { duration: 0.42, times: [0, 0.52, 1], ease: [0.23, 1, 0.32, 1] }}
    >
      <svg viewBox="0 0 40 40" width={size} height={size} className="block drop-shadow-[0_2px_3px_rgba(0,0,0,0.35)]">
        {/* Uneven wax edge */}
        <path
          d="M20 1.5c3 0 4 2.2 6.6 3.2s5-.4 6.9 1.6.6 4.4 1.7 7 3.4 3.6 3.4 6.7-2.3 4.1-3.4 6.7-.2 5-2.1 7-4.5.4-7 1.5-3.4 3.3-6.1 3.3-3.9-2.3-6.5-3.3-5 .5-7-1.5-.6-4.4-1.6-7S1.5 23.1 1.5 20s2.4-4 3.4-6.6-.3-5 1.6-7 4.5-.6 7.1-1.6S17 1.5 20 1.5Z"
          fill="#68021c"
        />
        <circle cx="20" cy="20" r="12.5" fill="#8a0a2a" />
        <circle cx="20" cy="20" r="12.5" fill="none" stroke="#c9a227" strokeOpacity="0.55" strokeWidth="1" />
        {/* Kolam-style four-petal mark, pressed into the wax */}
        <g fill="none" stroke="#e7c766" strokeOpacity="0.85" strokeWidth="1.4" strokeLinecap="round">
          <path d="M20 12.5c2.6 2.6 2.6 5 0 7.5-2.6-2.5-2.6-4.9 0-7.5Z" />
          <path d="M20 27.5c2.6-2.6 2.6-5 0-7.5-2.6 2.5-2.6 4.9 0 7.5Z" />
          <path d="M12.5 20c2.6-2.6 5-2.6 7.5 0-2.5 2.6-4.9 2.6-7.5 0Z" />
          <path d="M27.5 20c-2.6-2.6-5-2.6-7.5 0 2.5 2.6 4.9 2.6 7.5 0Z" />
        </g>
        <circle cx="20" cy="20" r="1.3" fill="#e7c766" />
        {/* Soft highlight so it reads as a raised blob, not a flat disc */}
        <ellipse cx="14" cy="11.5" rx="6" ry="3" fill="#fff" opacity="0.12" transform="rotate(-30 14 11.5)" />
      </svg>
    </motion.span>
  )
}
