import type { ReactNode } from 'react'
import { CRIMSON } from './tokens'

/**
 * The stage: an always-dark rounded panel (in both themes) with a radial glow from the top.
 * Customer pages pass the studio's accent as `glow`. The .sc-stage class (src/index.css) resets
 * the colour tokens to the dark values, so text-ink, bg-white and friends inside read as dark.
 */
export function Stage({ caption, glow = CRIMSON, className = '', children }: { caption?: string; glow?: string; className?: string; children?: ReactNode }) {
  return (
    <div
      data-theme="dark"
      className={`sc-stage relative overflow-hidden rounded-[28px] ${className}`}
      style={{ backgroundColor: '#0a0a0a', backgroundImage: `radial-gradient(120% 90% at 50% 0%, color-mix(in srgb, ${glow} 42%, transparent), transparent 62%)` }}
    >
      {caption && <p className="pointer-events-none absolute left-5 top-4 z-10 text-[11px] font-medium uppercase tracking-[0.22em] text-white/55 sm:left-6 sm:top-5">{caption}</p>}
      {children}
    </div>
  )
}
