import { Icon } from '../../components/Icon'
import { CRIMSON_GRADIENT, type Tone } from './tokens'
import { TOOLS, type ToolKey } from './tools'

/** Label colour per surface: white ~75% on crimson, light grey on black, dark grey on white. */
const LABEL: Record<Tone, string> = { crimson: 'text-white/75', black: 'text-[#b5b5b5]', white: 'text-[#555555]' }
/** Unlit tile per surface when the surface is given; without one the tile follows the theme. */
const UNLIT: Record<Tone, string> = {
  white: 'border border-[#ececec] bg-white text-[#0a0a0a] shadow-[0_12px_26px_-16px_rgba(0,0,0,0.28)]',
  crimson: 'border border-white/70 bg-white text-[#0a0a0a] shadow-[0_14px_28px_-16px_rgba(0,0,0,0.5)]',
  black: 'border border-[#2a2a2a] bg-[#1a1a1a] text-[#f2f2f2]',
}

/**
 * One tool tile: a rounded square (radius 28% of the side) with the tool's icon, the label
 * underneath. Select wears the crimson gradient with a white heart (near-black on a crimson surface); the others are white tiles
 * with black line icons on light, #1a1a1a tiles with a #2a2a2a hairline on dark.
 * `active` given: only the active tile is lit (crimson), so a row can work as navigation.
 * `tone` names the surface the tile sits on (label and unlit tile colours); omitted, it follows the theme.
 * `cell` gives the tile + label a fixed width (labels centred and allowed to wrap), so a row spaces evenly.
 */
export function ToolTile({ tool, size = 64, active, showLabel = true, tone, cell, className = '' }: { tool: ToolKey; size?: number; active?: boolean; showLabel?: boolean; tone?: Tone; cell?: number; className?: string }) {
  const t = TOOLS[tool]
  const lit = active === undefined ? tool === 'select' : active
  const iconSize = Math.round(size * 0.42)
  // On the crimson board the lit tile is near-black (board-crimson.jpg): crimson on crimson would vanish.
  const litBg = tone === 'crimson' ? '#0a0a0a' : CRIMSON_GRADIENT
  const litShadow = tone === 'crimson' ? 'shadow-[0_14px_28px_-14px_rgba(0,0,0,0.6)]' : 'shadow-[0_14px_28px_-14px_rgba(200,14,45,0.7)]'
  const unlit = tone ? UNLIT[tone] : 'border border-[#ececec] bg-white text-[#0a0a0a] shadow-[0_12px_26px_-16px_rgba(0,0,0,0.28)] dark:border-[#2a2a2a] dark:bg-[#1a1a1a] dark:text-[#f2f2f2] dark:shadow-none'
  return (
    <span className={`inline-flex shrink-0 flex-col items-center gap-2.5 ${className}`} style={cell ? { width: cell } : undefined}>
      <span
        aria-hidden="true"
        className={`grid place-items-center transition-[background,box-shadow,color] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          lit ? `text-white ${litShadow}` : unlit
        }`}
        style={{ width: size, height: size, borderRadius: size * 0.28, background: lit ? litBg : undefined }}
      >
        <Icon name={t.icon} size={iconSize} strokeWidth={tool === 'select' ? 1.4 : 1.7} fill={tool === 'select' ? 'currentColor' : 'none'} />
      </span>
      {showLabel ? (
        <span className={`text-[11px] font-medium uppercase leading-[1.4] tracking-[0.18em] sm:text-[12px] ${cell ? 'pl-[0.18em] text-center [text-wrap:balance]' : 'whitespace-nowrap'} ${tone ? LABEL[tone] : 'text-ink/70'}`}>{t.label}</span>
      ) : (
        <span className="sr-only">{t.label}</span>
      )}
    </span>
  )
}
