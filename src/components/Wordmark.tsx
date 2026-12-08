import { COMMON } from '../lib/i18n'

/**
 * The full studio name as a two-line lockup: "The Treasure Captures" in the display
 * serif, with "EVENTS" tracked out between hairlines underneath, the same width.
 * Stacked, it fits the nav pill and phone headers where one line would crowd the links.
 * The name is English in both languages, so this never switches font.
 */
export function Wordmark({ size = 19, light = false, className = '' }: { size?: number; light?: boolean; className?: string }) {
  return (
    <span className={`inline-flex flex-col leading-none ${light ? 'text-white' : 'text-ink'} ${className}`} aria-label={COMMON.brand.en}>
      <span aria-hidden="true" className="block whitespace-nowrap font-semibold tracking-tight" style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: size }}>
        The Treasure Captures
      </span>
      <span aria-hidden="true" className="mt-[0.22em] flex items-center gap-[0.5em]" style={{ fontSize: Math.max(8, size * 0.47) }}>
        <span className={`h-px flex-1 ${light ? 'bg-gold-bright/60' : 'bg-ruby/35'}`} />
        <span className={`font-sans font-semibold uppercase tracking-[0.42em] [margin-right:-0.42em] ${light ? 'text-gold-bright' : 'text-ruby'}`}>Events</span>
        <span className={`h-px flex-1 ${light ? 'bg-gold-bright/60' : 'bg-ruby/35'}`} />
      </span>
    </span>
  )
}
