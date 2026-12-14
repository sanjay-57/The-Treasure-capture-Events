/** Shotcut brand constants (docs/shotcut-design-plan.md 2 and 3.1). The page tokens live in src/index.css. */
export type Tone = 'white' | 'black' | 'crimson'

export const CRIMSON = '#c80e2d'
export const CRIMSON_BRIGHT = '#fa3b5a'
export const CRIMSON_DEEP = '#8e0a21'
/** Select tile, R print. Never on large areas. */
export const CRIMSON_GRADIENT = `linear-gradient(135deg, ${CRIMSON_BRIGHT}, ${CRIMSON} 55%, ${CRIMSON_DEEP})`
/** End card, sign-in backdrop, price tile only. */
export const CRIMSON_BOARD = 'linear-gradient(135deg, #af0d25, #4b020b)'
/** The one motion curve. */
export const EASE = 'cubic-bezier(0.16, 1, 0.3, 1)'
export const BRAND_FONT = "'DM Sans', Inter, system-ui, -apple-system, sans-serif"

/** Colours of each logo colourway. */
export const TONES: Record<Tone, { ink: string; grey: string; dash: string; fall: string; scissors: string; square: 'gradient' | 'black' }> = {
  white: { ink: '#0a0a0a', grey: '#8a8a8a', dash: 'rgba(10,10,10,0.45)', fall: 'rgba(10,10,10,0.35)', scissors: CRIMSON, square: 'gradient' },
  black: { ink: '#ffffff', grey: '#6f6f6f', dash: 'rgba(255,255,255,0.45)', fall: 'rgba(255,255,255,0.35)', scissors: CRIMSON_BRIGHT, square: 'gradient' },
  crimson: { ink: '#ffffff', grey: 'rgba(255,255,255,0.55)', dash: 'rgba(255,255,255,0.45)', fall: 'rgba(255,255,255,0.35)', scissors: '#ffffff', square: 'black' },
}
