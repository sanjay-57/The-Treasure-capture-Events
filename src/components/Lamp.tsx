/*
 * The agal vilakku: a small clay diya with a cotton wick, drawn in line. Lit, its flame
 * sways and the glow breathes; put out, the flame shrinks to nothing and a curl of smoke
 * rises once. Used by the theme toggle (lit = light mode) and the page loader.
 * Animation lives in index.css (.diya-*), and stops under reduced motion.
 */

/** `smoke`: puff when put out (only after the guest blows it out, not on page load). */
export function Diya({ lit, size = 20, smoke = false, className = '' }: { lit: boolean; size?: number; smoke?: boolean; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={`diya ${lit ? 'diya-lit' : 'diya-out'} ${smoke ? 'diya-puff' : ''} overflow-visible ${className}`} aria-hidden="true">
      <defs>
        <radialGradient id="diya-glow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#ffb547" stopOpacity="0.55" />
          <stop offset="1" stopColor="#ffb547" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="diya-flame" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#e0315a" />
          <stop offset="0.45" stopColor="#ffb547" />
          <stop offset="1" stopColor="#fff4d6" />
        </linearGradient>
      </defs>
      <circle className="diya-glow" cx="12" cy="9" r="9" fill="url(#diya-glow)" />
      {/* The flame, on its wick at the spout. */}
      <path className="diya-flame" d="M12 3.2 C 14.2 6, 14.4 8.6, 12 10.6 C 9.6 8.6, 9.8 6, 12 3.2 Z" fill="url(#diya-flame)" />
      <path className="diya-smoke" d="M12 9.5 c -1.6 -1.6 1.6 -2.6 0 -4.4 c -1.4 -1.6 1.2 -2.6 0.2 -4" fill="none" stroke="currentColor" strokeWidth="0.9" strokeLinecap="round" />
      <path d="M12 10.6 v1.2" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" />
      {/* The clay bowl, with its pinched spout and a rim line. */}
      <path d="M3 13.2 C 4.2 18.6, 8 20.4, 12 20.4 S 19.8 18.6, 21 13.2 C 17.4 14.6, 14.6 12.6, 12 12.2 C 9.4 12.6, 6.6 14.6, 3 13.2 Z" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M6.5 16.4 q5.5 2.2 11 0" fill="none" stroke="currentColor" strokeWidth="0.9" strokeLinecap="round" opacity="0.55" />
    </svg>
  )
}

/** The page loader: a lit diya, shown only if loading takes more than a moment. */
export function LampLoader({ className = 'min-h-[60svh]' }: { className?: string }) {
  return (
    <div className={`lamp-loader flex items-center justify-center ${className}`} role="status" aria-label="Loading">
      <Diya lit size={46} className="text-[#b98a2f]" />
    </div>
  )
}
