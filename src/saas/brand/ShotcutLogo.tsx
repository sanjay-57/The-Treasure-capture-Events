import { useId } from 'react'
import { useTheme } from '../../lib/theme'
import { PRODUCT } from '../brand'
import { BRAND_FONT, CRIMSON, CRIMSON_BRIGHT, CRIMSON_DEEP, TONES, type Tone } from './tokens'
import { ToolTile } from './ToolTile'
import { TOOL_ORDER } from './tools'

/**
 * The Shotcut logo (plan 2.2): SHORTCUT with the R cut out. A dashed slot stands where the R
 * was, scissors sit on its top edge, three fall lines inside, and the R hangs below as a tilted
 * instant print captioned RAW. Pure SVG with live text, no image file.
 *
 *   board  : THE + wordmark + the three tool tiles + endorsement (+ optional tagline)
 *   header : wordmark (smaller print), a hairline, "by The Treasure / Captures Events"
 *   mark   : the R print alone on a crimson rounded square (favicon, 32 px spots)
 *
 * `tone` follows the surface; by default white on the light theme, black on dark.
 * `animate` plays the entrance once (scissors snip, slot draws, R drops, fall lines fade);
 * with reduced motion the final state shows and nothing moves (src/index.css, .sc-logo-*).
 */
type Variant = 'board' | 'header' | 'mark'

export function ShotcutLogo({ variant, tone, tagline = false, animate = false, className = '' }: { variant: Variant; tone?: Tone; tagline?: boolean; animate?: boolean; className?: string }) {
  const { dark } = useTheme()
  const t: Tone = tone ?? (dark ? 'black' : 'white')

  if (variant === 'mark') return <Mark className={className} />

  if (variant === 'header') {
    const c = TONES[t]
    return (
      <span className={`inline-flex items-center gap-3 ${className}`} role="img" aria-label={`${PRODUCT.name} ${PRODUCT.by}`}>
        <Wordmark tone={t} compact animate={animate} className="h-11 w-auto" />
        <span aria-hidden="true" className="h-8 w-px" style={{ background: c.dash, opacity: 0.6 }} />
        <span aria-hidden="true" className="text-[10.5px] uppercase leading-[1.35] tracking-[0.16em]" style={{ color: c.grey, fontFamily: BRAND_FONT }}>
          by The Treasure
          <br />
          Captures Events
        </span>
      </span>
    )
  }

  const c = TONES[t]
  return (
    <div className={`flex flex-col items-center text-center ${className}`} role="img" aria-label={`The ${PRODUCT.name}. ${PRODUCT.tagline} ${PRODUCT.by}`}>
      <span aria-hidden="true" className={`block text-[clamp(10px,1.1vw,14px)] uppercase tracking-[0.5em] ${animate ? 'sc-logo-fade' : ''}`} style={{ color: c.grey, fontFamily: BRAND_FONT, paddingLeft: '0.5em' }}>
        The
      </span>
      <Wordmark tone={t} animate={animate} className="mt-[clamp(12px,2vw,28px)] w-full max-w-[640px]" />
      {/* Equal fixed cells so the tiles sit at equal intervals however long each label is. */}
      <div aria-hidden="true" className={`mt-[clamp(20px,3vw,40px)] flex items-start justify-center gap-[clamp(4px,1.6vw,24px)] ${animate ? 'sc-logo-rise' : ''}`}>
        {TOOL_ORDER.map(k => (
          <ToolTile key={k} tool={k} size={56} tone={t} cell={112} />
        ))}
      </div>
      {tagline && (
        <p aria-hidden="true" className="mt-[clamp(18px,2.6vw,32px)] font-display text-[clamp(18px,2vw,26px)] italic" style={{ color: t === 'white' ? CRIMSON : '#ffffff' }}>
          {PRODUCT.tagline}
        </p>
      )}
      <p aria-hidden="true" className="mt-[clamp(18px,2.6vw,32px)] text-[11px] uppercase tracking-[0.42em] sm:text-[12px]" style={{ color: c.grey, fontFamily: BRAND_FONT, paddingLeft: '0.42em' }}>
        {PRODUCT.by}
      </p>
    </div>
  )
}

/* Geometry on a 1180-wide canvas: cap height 140 (font size 200), baseline y=300. */
const SLOT = { x: 475, w: 130, top: 120, bottom: 392 }
const MID = SLOT.x + SLOT.w / 2

function Wordmark({ tone, compact = false, animate, className = '' }: { tone: Tone; compact?: boolean; animate: boolean; className?: string }) {
  const id = useId().replace(/:/g, '')
  const c = TONES[tone]
  const a = (cls: string) => (animate ? cls : undefined)
  // The header keeps the print small and close so the lockup stays short.
  const print = compact ? { x: MID + 22, y: 410, s: 0.62 } : { x: MID + 18, y: 470, s: 1 }
  const vb = compact ? '0 14 1180 470' : '0 14 1180 600'
  const text = { fontFamily: BRAND_FONT, fontWeight: 700, fontSize: 200, letterSpacing: 8, fill: c.ink } as const
  return (
    <svg viewBox={vb} className={`overflow-visible ${className}`} aria-hidden="true">
      <defs>
        <linearGradient id={`${id}g`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={CRIMSON_BRIGHT} />
          <stop offset="0.55" stopColor={CRIMSON} />
          <stop offset="1" stopColor={CRIMSON_DEEP} />
        </linearGradient>
        <filter id={`${id}s`} x="-30%" y="-30%" width="160%" height="170%">
          <feDropShadow dx="0" dy="14" stdDeviation="14" floodColor="#000" floodOpacity={tone === 'white' ? 0.16 : 0.45} />
        </filter>
      </defs>

      <text x={SLOT.x - 18} y={300} textAnchor="end" style={text}>
        SHO
      </text>
      <text x={SLOT.x + SLOT.w + 18} y={300} textAnchor="start" style={text}>
        TCUT
      </text>

      {/* The slot: dashed top and sides, open at the bottom. */}
      <path
        className={a('sc-logo-slot')}
        d={`M${SLOT.x} ${SLOT.bottom} V${SLOT.top} H${SLOT.x + SLOT.w} V${SLOT.bottom}`}
        fill="none"
        stroke={c.dash}
        strokeWidth={5}
        strokeDasharray="14 10"
      />

      {/* Fall lines, the middle one longer. */}
      <g className={a('sc-logo-fall')} stroke={c.fall} strokeWidth={5} strokeLinecap="round">
        <path d={`M${MID - 24} 196 V276`} />
        <path d={`M${MID} 180 V296`} />
        <path d={`M${MID + 24} 196 V276`} />
      </g>

      {/* Scissors pointing down, on the slot's top edge. */}
      <g className={a('sc-logo-snip')} fill="none" stroke={c.scissors} strokeWidth={9} strokeLinecap="round">
        <circle cx={MID - 21} cy={44} r={14} />
        <circle cx={MID + 21} cy={44} r={14} />
        <path d={`M${MID - 13} 56 L${MID + 26} 108 M${MID + 13} 56 L${MID - 26} 108`} />
      </g>

      {/* The R print, tilted 14 degrees anticlockwise, hanging off the slot's bottom right. */}
      <g transform={`translate(${print.x} ${print.y}) scale(${print.s})`}>
        <g className={a('sc-logo-drop')}>
          <g transform="rotate(-14)" filter={`url(#${id}s)`}>
            <rect x={-78} y={-92} width={156} height={184} rx={6} fill="#ffffff" />
            <rect x={-62} y={-76} width={124} height={124} rx={2} fill={c.square === 'black' ? '#0a0a0a' : `url(#${id}g)`} />
            <text x={0} y={18} textAnchor="middle" style={{ fontFamily: BRAND_FONT, fontWeight: 700, fontSize: 96, fill: '#ffffff' }}>
              R
            </text>
            <text x={3} y={78} textAnchor="middle" style={{ fontFamily: BRAND_FONT, fontWeight: 500, fontSize: 19, letterSpacing: 6, fill: '#8a8a8a' }}>
              RAW
            </text>
          </g>
        </g>
      </g>
    </svg>
  )
}

/** The R print alone on a crimson rounded square. */
function Mark({ className = '' }: { className?: string }) {
  const id = useId().replace(/:/g, '')
  return (
    <svg viewBox="0 0 64 64" className={className} role="img" aria-label={PRODUCT.name}>
      <defs>
        <linearGradient id={`${id}b`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={CRIMSON_BRIGHT} />
          <stop offset="0.55" stopColor={CRIMSON} />
          <stop offset="1" stopColor={CRIMSON_DEEP} />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="15" fill={`url(#${id}b)`} />
      <g transform="translate(32 33) rotate(-14)">
        <rect x={-17} y={-20} width={34} height={40} rx={2} fill="#ffffff" />
        <rect x={-13.5} y={-16.5} width={27} height={27} rx={1} fill="#0a0a0a" />
        <text x={0} y={4.5} textAnchor="middle" style={{ fontFamily: BRAND_FONT, fontWeight: 700, fontSize: 21, fill: '#ffffff' }}>
          R
        </text>
      </g>
    </svg>
  )
}
