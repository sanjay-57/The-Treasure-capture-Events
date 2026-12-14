import { useId, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { Icon } from '../../../components/Icon'
import { Qr } from '../../../components/Qr'
import type { Lang } from '../../../lib/i18n'
import { birthdayLabel, dateParts, directionsUrl, milestone, timeLabel, type Invite } from '../../../lib/invite'
import { rnd } from '../themes'
import { Invocation, Kalash, Rule, Toran } from './motifs'
import { Burst, Reveal } from './sections'
import { shade, type BirthdayKind, type StoryTheme } from './theme'

/*
 * The four birthday designs. Each draws its own opener, hero and single card
 * for one honoree, the age and the hosts; the rest of the story page (date
 * with its scratch card and countdown, the programme, venue, RSVP, wishes,
 * finale) is the shared one in sections.tsx, which switches to birthday
 * wording for these designs.
 *
 *  - Little Thottil (first birthday): a saree cradle by the nursery window,
 *    a cot mobile with a moon, a star, a baby elephant and a cloud, and the
 *    age in stitched felt.
 *  - Balloon Pop (kids): guests pop a wall of balloons to get in, then blow
 *    out the candles on a two-tier cake.
 *  - Neon Night (teens and grown-ups): tear the ticket stub; the age flickers
 *    on in neon under a turning disco ball.
 *  - Manivizha (60th, 70th, 80th): silk panels part, mango-leaf thoranam,
 *    brass kuthuvilakku either side of the age, and the family's blessings.
 *
 * Everything is drawn here in SVG and CSS. Sizes are in em off the stage's
 * font size, or in container units of the stage.
 */

const EASE = [0.22, 1, 0.36, 1] as const

const copy = {
  peek: { en: 'Shh… tap gently to peek in', ta: 'மெதுவாக… தொட்டுப் பாருங்கள்' },
  pop: { en: 'Tap to pop the balloons', ta: 'பலூன்களை உடைக்கத் தொடுங்கள்' },
  tear: { en: 'Tap to tear the ticket', ta: 'சீட்டைக் கிழிக்கத் தொடுங்கள்' },
  unwrap: { en: 'Tap to open', ta: 'திறக்கத் தொடுங்கள்' },
  invited: { en: 'You’re invited', ta: 'உங்களுக்கு அழைப்பு' },
  admit: { en: 'Admit one', ta: 'அனுமதிச் சீட்டு' },
  stub: { en: 'Keep this stub', ta: 'இதை வைத்திருங்கள்' },
  littleOne: { en: 'Our little one', ta: 'எங்கள் செல்லக் குழந்தை' },
  party: { en: 'It’s a party!', ta: 'கொண்டாட்டம்!' },
  joinUs: { en: 'Join us as', ta: 'அன்புடன் அழைக்கிறோம்' },
  elders: { en: 'With the blessings of the elders', ta: 'பெரியோர்களின் நல்லாசியுடன்' },
  seek: { en: 'We seek your presence and blessings', ta: 'தங்கள் வருகையையும் ஆசியையும் வேண்டுகிறோம்' },
  blow: { en: 'Tap the cake to blow out the candles', ta: 'மெழுகுவர்த்திகளை அணைக்கக் கேக்கைத் தொடுங்கள்' },
  wish: { en: 'Make a wish!', ta: 'மனதில் ஓர் ஆசை!' },
  relight: { en: 'Light them again', ta: 'மீண்டும் ஏற்றுக' },
  cake: { en: 'Birthday cake', ta: 'பிறந்தநாள் கேக்' },
  withLove: { en: 'With love,', ta: 'அன்புடன்,' },
  invitedBy: { en: 'Invited by', ta: 'அழைப்பவர்கள்' },
  note: { en: 'A note from the family', ta: 'குடும்பத்தினரின் வார்த்தை' },
  scroll: { en: 'Scroll', ta: 'கீழே' },
  scan: { en: 'Scan for directions', ta: 'வழிக்கு ஸ்கேன் செய்யவும்' },
}

/** The line over the name and the one under it, worded for the design and the age. */
function lines(kind: BirthdayKind, invite: Invite, lang: Lang): { above: string; below: string } {
  const age = invite.age
  const label = birthdayLabel(age, lang)
  const ta = lang === 'ta'
  switch (kind) {
    case 'thottil':
      return { above: copy.littleOne[lang], below: ta ? `${label} விழா` : age ? `turns ${age}!` : 'has a birthday!' }
    case 'balloons':
      return { above: copy.party[lang], below: ta ? `${label} கொண்டாட்டம்` : age ? `is turning ${age}!` : 'is having a birthday!' }
    case 'neon':
      return { above: copy.joinUs[lang], below: ta ? `${label} விழா` : age ? `turns ${age}` : 'celebrates a birthday' }
    case 'manivizha':
      return { above: copy.elders[lang], below: ta ? `${label} விழா` : age ? `celebrates ${age} blessed years` : 'celebrates a birthday' }
  }
}

/** "from 6:30 pm" / "மாலை 6:30 முதல்". */
const fromTime = (time: string, lang: Lang) => (lang === 'ta' ? `${timeLabel(time, lang)} முதல்` : `from ${timeLabel(time, lang)}`)

const hasTamil = (s: string) => /[஀-௿]/.test(s)

/** Letters as drawn: a Tamil letter keeps its vowel signs and pulli. */
const graphemes = (s: string) => s.match(/[஀-௿][ஂா-்ௗ]*|[\s\S]/g) ?? []

const BALLOON_INK = ['#d6361f', '#c97a00', '#137f92', '#2f8a46', '#6a45d6']
const BALLOON = ['#ff5a5f', '#ffc83d', '#3ec1d3', '#7bd389', '#8e6cf0', '#ff8fc7']

// ─── The honoree's name ─────────────────────────────────────────────────────

function HonoreeName({ th, name, delay = 0, live = true, scale = 1 }: { th: StoryTheme; name: string; delay?: number; live?: boolean; scale?: number }) {
  const kind = th.birthday!
  // A long single word (Meenakshisundaram) shrinks to fit the phone rather than spill off it.
  const longest = Math.max(1, ...name.split(/\s+/).map(w => graphemes(w).length))
  const size = `${3.1 * (th.nameScale ?? 1) * scale * (hasTamil(name) ? 0.78 : 1) * Math.min(1, 10 / longest)}em`
  const font = `${th.script}, ${th.ta}, sans-serif`
  const enter = live ? { initial: { opacity: 0, y: 14, scale: 0.94 }, animate: { opacity: 1, y: 0, scale: 1 }, transition: { duration: 0.9, delay, ease: EASE } } : {}
  if (kind === 'balloons') {
    // Each letter its own balloon colour, tipped a little this way and that.
    return (
      <motion.p {...enter} className="max-w-full px-[0.1em] leading-[1.08]" style={{ fontFamily: font, fontSize: size }} aria-label={name}>
        {/* Letters sit in their word, so a long name breaks between words, never inside one. */}
        {name.split(/\s+/).filter(Boolean).map((word, w, words) => {
          const offset = words.slice(0, w).join('').length + w
          return (
            <span key={w} aria-hidden="true">
              <span className="inline-block whitespace-nowrap">
                {graphemes(word).map((g, j) => {
                  const i = offset + j
                  return (
                    <span key={j} className="inline-block" style={{ color: th.dark ? BALLOON[i % BALLOON.length] : BALLOON_INK[i % BALLOON_INK.length], transform: `rotate(${i % 2 ? 4 : -4}deg) translateY(${i % 3 === 1 ? -0.04 : 0}em)`, textShadow: th.dark ? undefined : '0 0.05em 0 rgba(43,35,80,0.18)' }}>
                      {g}
                    </span>
                  )
                })}
              </span>
              {w < words.length - 1 ? ' ' : null}
            </span>
          )
        })}
      </motion.p>
    )
  }
  const look: CSSProperties =
    kind === 'neon' && th.dark
      ? { color: '#fff4fd', textShadow: `0 0 0.06em #fff, 0 0 0.2em ${th.accent}, 0 0 0.5em ${th.accent}, 0 0 1em ${shade(th.accent, -0.2)}` }
      : kind === 'thottil'
        ? { color: th.accent, fontWeight: 600, textShadow: th.dark ? undefined : '0 0.04em 0 rgba(255,255,255,0.9)' }
        : { color: th.accent }
  return (
    <motion.p {...enter} className="max-w-full px-[0.1em] leading-[1.12] [overflow-wrap:anywhere]" style={{ fontFamily: font, fontSize: size, ...look }}>
      {name}
    </motion.p>
  )
}

// ─── Drawn pieces ───────────────────────────────────────────────────────────

/** A small candle or lamp flame; it flickers on its own base. */
function Flame({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse cx="0" cy="-6" rx="7" ry="9" fill="#ffb347" opacity={0.3} className="st-glow" />
      <path d="M0 -15C4 -9 5 -6 5 -3A5 5 0 0 1 -5 -3C-5 -6 -4 -9 0 -15Z" fill="#ffb020" className="st-flame" style={{ transformBox: 'fill-box', transformOrigin: '50% 100%' }} />
      <path d="M0 -9C1.8 -6 2.4 -4.6 2.4 -3.2A2.4 2.4 0 0 1 -2.4 -3.2C-2.4 -4.6 -1.8 -6 0 -9Z" fill="#fff3b0" />
    </g>
  )
}

function starPath(r: number, inner = 0.45, points = 5) {
  let d = ''
  for (let i = 0; i < points * 2; i++) {
    const a = (i * Math.PI) / points - Math.PI / 2
    const k = i % 2 ? r * inner : r
    d += `${i ? 'L' : 'M'}${(Math.cos(a) * k).toFixed(1)} ${(Math.sin(a) * k).toFixed(1)}`
  }
  return `${d}Z`
}

/** The cot mobile: a wooden hoop with a moon, a star, a baby elephant, a cloud and a star swinging on threads. */
function CotMobile({ live, className, style }: { live: boolean; className?: string; style?: CSSProperties }) {
  const items = [
    { x: 74, len: 58, kind: 'moon', c: '#f7cf72' },
    { x: 112, len: 100, kind: 'star', c: '#8fd0b4' },
    { x: 150, len: 70, kind: 'elephant', c: '#f2a9ba' },
    { x: 188, len: 104, kind: 'cloud', c: '#b9c6f2' },
    { x: 226, len: 60, kind: 'star', c: '#f4b0c0' },
  ] as const
  const shape = (k: (typeof items)[number]['kind'], c: string) => {
    switch (k) {
      case 'moon':
        return <><path d="M4 -16A16 16 0 1 0 4 16A7 16 0 0 1 4 -16Z" fill={c} /><path d="M-6 -2q2.5 2 5 0" stroke="#6b5a3a" strokeWidth="1.2" fill="none" strokeLinecap="round" /></>
      case 'star':
        return <path d={starPath(15)} fill={c} stroke={shade(c, -0.15)} strokeWidth="1" strokeLinejoin="round" />
      case 'cloud':
        return <path d="M-17 7a7 7 0 0 1 1-13a9 9 0 0 1 17-4a7.5 7.5 0 0 1 14 6a6 6 0 0 1-2 11z" fill={c} stroke={shade(c, -0.12)} strokeWidth="1" />
      case 'elephant':
        return (
          <g>
            <ellipse cx="3" cy="3" rx="15" ry="11" fill={c} />
            <rect x="-8" y="9" width="5" height="8" rx="2" fill={c} />
            <rect x="9" y="9" width="5" height="8" rx="2" fill={c} />
            <circle cx="-10" cy="-4" r="9" fill={c} />
            <ellipse cx="-6" cy="-4" rx="5.5" ry="7" fill={shade(c, -0.12)} />
            <path d="M-17 -1q-6 6-2 12q2 2 4 0" stroke={c} strokeWidth="4.5" fill="none" strokeLinecap="round" />
            <circle cx="-13" cy="-6" r="1.3" fill="#4a3a4a" />
            <path d="M18 2q4 2 3 6" stroke={shade(c, -0.15)} strokeWidth="1.5" fill="none" strokeLinecap="round" />
          </g>
        )
    }
  }
  return (
    <svg viewBox="0 0 300 200" aria-hidden="true" className={className} style={style}>
      <path d="M150 0V14" stroke="#b08460" strokeWidth="2" />
      <path d="M58 22Q150 6 242 22" stroke="#c99a6a" strokeWidth="5" fill="none" strokeLinecap="round" />
      <circle cx="58" cy="22" r="4.5" fill="#e8b96a" />
      <circle cx="242" cy="22" r="4.5" fill="#e8b96a" />
      {items.map((it, i) => (
        <g key={i} className={live ? 'st-swing' : undefined} style={{ transformBox: 'view-box', transformOrigin: `${it.x}px 16px`, animationDelay: `${-i * 0.7}s`, animationDuration: `${3.4 + i * 0.35}s` }}>
          <path d={`M${it.x} 16V${16 + it.len}`} stroke="#bba893" strokeWidth="1" />
          <g transform={`translate(${it.x} ${16 + it.len + 14})`}>{shape(it.kind, it.c)}</g>
        </g>
      ))}
    </svg>
  )
}

/** The age in stitched felt: a fat soft numeral with a running stitch round its edge. */
function FeltNumber({ value, color, size, className }: { value: number; color: string; size: string; className?: string }) {
  const digits = String(value).length
  const w = 62 * digits + 24
  const text = { x: w / 2, y: 86, textAnchor: 'middle' as const, fontFamily: 'Fredoka, sans-serif', fontWeight: 700, fontSize: 100 }
  return (
    <svg viewBox={`0 0 ${w} 104`} aria-hidden="true" className={className} style={{ height: size, width: 'auto', overflow: 'visible' }}>
      <text {...text} fill={shade(color, -0.12)} stroke={shade(color, -0.12)} strokeWidth="12" strokeLinejoin="round" transform="translate(2 4)">{value}</text>
      <text {...text} fill={color} stroke={color} strokeWidth="10" strokeLinejoin="round">{value}</text>
      <text {...text} fill="none" stroke="#ffffff" strokeWidth="1.8" strokeDasharray="5 4" strokeLinecap="round" opacity={0.95}>{value}</text>
    </svg>
  )
}

/** A thottil: a silk saree knotted into a cradle, hung by two ropes from a wooden beam. */
function SareeCradle({ live, className, style }: { live: boolean; className?: string; style?: CSSProperties }) {
  const dots = Array.from({ length: 14 }, (_, i) => {
    const t = (i + 0.5) / 14
    const x = 30 + t * 140
    const y = 148 + Math.sin(t * Math.PI) * 30
    return <circle key={i} cx={x.toFixed(1)} cy={y.toFixed(1)} r="2.2" fill="#fff4d6" opacity={0.85} />
  })
  return (
    <svg viewBox="0 0 200 220" aria-hidden="true" className={className} style={{ overflow: 'visible', ...style }}>
      <rect x="6" y="4" width="188" height="12" rx="5" fill="#a8754a" />
      <rect x="6" y="4" width="188" height="4" rx="2" fill="#c99a6a" />
      <g className={live ? 'st-sway' : undefined} style={{ transformBox: 'view-box', transformOrigin: '100px 12px', animationDuration: '4.2s' }}>
        <path d="M44 16L26 140M156 16L174 140" stroke="#c9a27a" strokeWidth="2.6" strokeLinecap="round" />
        <path d="M22 138Q100 236 178 138Q100 170 22 138Z" fill="#f29ab0" />
        <path d="M22 138Q100 170 178 138" stroke="#e8b96a" strokeWidth="5" fill="none" strokeLinecap="round" />
        <path d="M30 150Q100 222 170 150" stroke="#e8b96a" strokeWidth="2" fill="none" strokeDasharray="1 5" strokeLinecap="round" />
        {dots}
        <ellipse cx="100" cy="158" rx="30" ry="9" fill="#fff8ef" />
        <circle cx="128" cy="154" r="7" fill="#f6d2b8" />
        <path d="M124 150q4-4 8 0" stroke="#4a3a4a" strokeWidth="1.2" fill="none" />
        <path d="M150 112q4-4 8 0M156 100q3-3 6 0M161 90q2-2 4 0" stroke="#b9a7c9" strokeWidth="1.6" fill="none" strokeLinecap="round" className={live ? 'st-twinkle' : undefined} />
      </g>
    </svg>
  )
}

/** One balloon on its string; `w` is its width. */
function Balloon({ c, w, className, style }: { c: string; w: string; className?: string; style?: CSSProperties }) {
  return (
    <svg viewBox="0 0 40 74" aria-hidden="true" className={className} style={{ width: w, height: 'auto', overflow: 'visible', ...style }}>
      <path d="M20 2C9 2 3 11 3 21c0 12 9 21 17 24c8-3 17-12 17-24C37 11 31 2 20 2z" fill={c} />
      <path d="M20 2C9 2 3 11 3 21c0 12 9 21 17 24c8-3 17-12 17-24C37 11 31 2 20 2z" fill="url(#bd-shine)" />
      <ellipse cx="12" cy="13" rx="3.4" ry="6.4" fill="#ffffff" opacity={0.5} transform="rotate(-22 12 13)" />
      <path d="M17 45l3 4 3-4z" fill={shade(c, -0.22)} />
      <path d="M20 49q-4 6 0 12t0 12" stroke="#6b6b80" strokeWidth="0.9" fill="none" />
    </svg>
  )
}

/** The gradient the balloons share (declared once per page). */
function BalloonDefs() {
  return (
    <svg width="0" height="0" aria-hidden="true" className="absolute">
      <defs>
        <radialGradient id="bd-shine" cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.25" />
          <stop offset="0.6" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="1" stopColor="#000000" stopOpacity="0.18" />
        </radialGradient>
      </defs>
    </svg>
  )
}

/** A string of paper flags across the top. */
function Bunting({ className, style, count = 11 }: { className?: string; style?: CSSProperties; count?: number }) {
  const w = 400
  const step = w / count
  return (
    <svg viewBox={`0 0 ${w} 70`} preserveAspectRatio="none" aria-hidden="true" className={className} style={style}>
      <path d={`M0 6Q${w / 2} 34 ${w} 6`} stroke="#6b5a80" strokeWidth="1.4" fill="none" />
      {Array.from({ length: count }, (_, i) => {
        const x = step * i + step * 0.12
        const x2 = x + step * 0.76
        const y = (px: number) => 6 + (1 - Math.pow((px - w / 2) / (w / 2), 2)) * 14
        const c = BALLOON[i % BALLOON.length]
        return <path key={i} d={`M${x.toFixed(1)} ${y(x).toFixed(1)}L${x2.toFixed(1)} ${y(x2).toFixed(1)}L${((x + x2) / 2).toFixed(1)} ${(y((x + x2) / 2) + 32).toFixed(1)}Z`} fill={c} />
      })}
    </svg>
  )
}

/** A two-tier drip cake with the age in candles (a number candle past eight); tap it to blow them out. */
function Cake({ age, lit, className, style }: { age?: number; lit: boolean; className?: string; style?: CSSProperties }) {
  const n = !age ? 1 : age > 8 ? 0 : age
  const candles = Array.from({ length: n }, (_, i) => (n === 1 ? 100 : 66 + (i * 68) / (n - 1)))
  const cream = '#fff8f1'
  const drips = (x0: number, x1: number, y: number, k: number, seed: number) =>
    Array.from({ length: k }, (_, i) => {
      const x = x0 + 6 + (i * (x1 - x0 - 12)) / (k - 1)
      return <rect key={i} x={(x - 3).toFixed(1)} y={y} width="6" height={(5 + rnd(i + seed) * 12).toFixed(1)} rx="3" fill={cream} />
    })
  const sprinkles = (x0: number, x1: number, y0: number, y1: number, k: number, seed: number) =>
    Array.from({ length: k }, (_, i) => (
      <rect key={i} x={(x0 + rnd(i * 3 + seed) * (x1 - x0)).toFixed(1)} y={(y0 + rnd(i * 3 + seed + 1) * (y1 - y0)).toFixed(1)} width="5" height="1.8" rx="0.9" fill={BALLOON[i % BALLOON.length]} transform={`rotate(${Math.round(rnd(i + seed + 2) * 180)} ${(x0 + rnd(i * 3 + seed) * (x1 - x0)).toFixed(1)} ${(y0 + rnd(i * 3 + seed + 1) * (y1 - y0)).toFixed(1)})`} />
    ))
  return (
    <svg viewBox="0 0 200 190" aria-hidden="true" className={className} style={{ overflow: 'visible', ...style }}>
      <ellipse cx="100" cy="176" rx="86" ry="10" fill="#e6e1f3" />
      <ellipse cx="100" cy="173" rx="80" ry="7" fill="#f6f3fc" />
      <rect x="28" y="112" width="144" height="60" rx="10" fill="#ff8fa3" />
      {sprinkles(36, 164, 132, 166, 16, 7)}
      <rect x="26" y="110" width="148" height="12" rx="6" fill={cream} />
      {drips(26, 174, 116, 9, 3)}
      <rect x="52" y="70" width="96" height="46" rx="8" fill="#ffd36b" />
      {sprinkles(58, 142, 88, 112, 10, 31)}
      <rect x="50" y="68" width="100" height="11" rx="5.5" fill={cream} />
      {drips(50, 150, 73, 6, 17)}
      {n > 0
        ? candles.map((x, i) => (
            <g key={i}>
              <rect x={x - 3} y="44" width="6" height="26" rx="1.5" fill={BALLOON[(i + 2) % BALLOON.length]} />
              <path d={`M${x - 3} 50l6 -3M${x - 3} 58l6 -3M${x - 3} 66l6 -3`} stroke="#ffffff" strokeWidth="1.4" opacity={0.8} />
              <path d={`M${x} 44v-4`} stroke="#4a3a2a" strokeWidth="1.2" />
              {lit && <Flame x={x} y={41} s={0.8} />}
            </g>
          ))
        : (
            <g>
              <text x="100" y="66" textAnchor="middle" fontFamily="Lilita One, sans-serif" fontSize="40" fill="#8e6cf0" stroke="#ffffff" strokeWidth="3" paintOrder="stroke">{age}</text>
              <path d="M100 32v-4" stroke="#4a3a2a" strokeWidth="1.2" />
              {lit && <Flame x={100} y={29} s={0.9} />}
            </g>
          )}
    </svg>
  )
}

/** A mirror ball on a chain; its facets slide round behind a round window, so it seems to turn. */
function DiscoBall({ live, className, style }: { live: boolean; className?: string; style?: CSSProperties }) {
  const id = useId().replace(/:/g, '')
  const rows = Array.from({ length: 11 }, (_, r) => r - 5)
  return (
    <svg viewBox="0 0 100 112" aria-hidden="true" className={className} style={{ overflow: 'visible', ...style }}>
      <defs>
        <clipPath id={`${id}c`}><circle cx="50" cy="66" r="40" /></clipPath>
        <radialGradient id={`${id}s`} cx="0.36" cy="0.32" r="0.75">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.55" />
          <stop offset="0.45" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="1" stopColor="#0a0418" stopOpacity="0.65" />
        </radialGradient>
      </defs>
      <path d="M50 0V26" stroke="#9c90b8" strokeWidth="1.4" />
      <rect x="45" y="22" width="10" height="6" rx="1.5" fill="#c9c0e0" />
      <g clipPath={`url(#${id}c)`}>
        <circle cx="50" cy="66" r="40" fill="#3a3256" />
        <g className={live ? 'bd-facets' : undefined}>
          {rows.flatMap(r =>
            Array.from({ length: 16 }, (_, c) => {
              const k = rnd(r * 31 + c * 7 + 11)
              const fill = k > 0.93 ? '#ff6ad9' : k > 0.86 ? '#5ff0ff' : `hsl(255 ${12 + k * 10}% ${34 + k * 56}%)`
              return <rect key={`${r}-${c}`} x={2 + c * 8} y={62 + r * 8} width="7.2" height="7.2" rx="0.6" fill={fill} />
            }),
          )}
        </g>
        <circle cx="50" cy="66" r="40" fill={`url(#${id}s)`} />
      </g>
      {[[22, 40, 5], [80, 54, 4], [64, 92, 3.5]].map(([x, y, r], i) => (
        <path key={i} d={starPath(r, 0.25, 4)} transform={`translate(${x} ${y})`} fill="#ffffff" className={live ? 'st-twinkle' : undefined} style={{ animationDelay: `${i * 0.8}s` }} />
      ))}
    </svg>
  )
}

/** The age in neon tubes; it flickers on once the page opens. */
function NeonAge({ th, age, play, size = '5.6em' }: { th: StoryTheme; age: number; play: boolean; size?: string }) {
  const glow = th.dark
    ? { color: '#f2fdff', textShadow: `0 0 0.04em #fff, 0 0 0.12em ${th.trim}, 0 0 0.3em ${th.trim}, 0 0 0.6em ${shade(th.trim, -0.3)}` }
    : { color: shade(th.accent, -0.1), textShadow: `0 0 0.18em ${th.accent}55` }
  return (
    <p className={`leading-none ${play ? 'bd-flicker' : ''}`} aria-hidden="true" style={{ fontFamily: 'Monoton, Unbounded, sans-serif', fontSize: size, ...glow }}>
      {age}
    </p>
  )
}

/** A brass kuthuvilakku: finial, a dish of five wicks, a knotted stem and a round base. */
function Kuthuvilakku({ id, className, style }: { id: string; className?: string; style?: CSSProperties }) {
  const brass = `url(#${id})`
  return (
    <svg viewBox="0 0 60 170" aria-hidden="true" className={className} style={{ overflow: 'visible', ...style }}>
      <defs>
        <linearGradient id={id} x1="0" x2="1">
          <stop offset="0" stopColor="#8a5a12" />
          <stop offset="0.45" stopColor="#f5d27a" />
          <stop offset="1" stopColor="#a8701a" />
        </linearGradient>
      </defs>
      <path d="M30 2q7 9 0 18q-7-9 0-18z" fill={brass} />
      <circle cx="30" cy="22" r="3" fill={brass} />
      <rect x="28" y="24" width="4" height="10" fill={brass} />
      <path d="M6 36q24 16 48 0z" fill={brass} />
      <ellipse cx="30" cy="36" rx="24" ry="4.5" fill={brass} />
      {[[8, 36], [19, 33], [30, 32], [41, 33], [52, 36]].map(([x, y], i) => <Flame key={i} x={x} y={y - 2} s={0.7} />)}
      <rect x="27" y="44" width="6" height="96" fill={brass} />
      {[62, 88, 114].map(y => <ellipse key={y} cx="30" cy={y} rx="6.5" ry="3.4" fill={brass} />)}
      <path d="M12 162q18-30 36 0z" fill={brass} />
      <ellipse cx="30" cy="163" rx="22" ry="5" fill={brass} />
    </svg>
  )
}

/** The age in a gold medallion ringed with kolam dots. */
function Medallion({ th, age, size }: { th: StoryTheme; age: number; size: string }) {
  const paper = th.paper.startsWith('rgba') ? (th.dark ? '#1a1410' : '#fffaf0') : th.paper
  return (
    <svg viewBox="0 0 120 120" aria-hidden="true" style={{ width: size, height: size }}>
      <circle cx="60" cy="60" r="57" fill={paper} stroke={th.trim} strokeWidth="2.5" />
      <circle cx="60" cy="60" r="49" fill="none" stroke={th.trim} strokeWidth="1" />
      {Array.from({ length: 24 }, (_, i) => {
        const a = (i / 24) * Math.PI * 2
        return <circle key={i} cx={(60 + Math.cos(a) * 53).toFixed(1)} cy={(60 + Math.sin(a) * 53).toFixed(1)} r="1.5" fill={th.accent} />
      })}
      <text x="60" y="76" textAnchor="middle" fontFamily={`${th.serif}, serif`} fontWeight={700} fontSize={age > 99 ? 34 : 46} fill={th.accent}>{age}</text>
    </svg>
  )
}

/** The pieces of the Manivizha hero: thoranam, lamps and the medallion, with the honoree between. */
function LampsAndAge({ th, age, size = '9em' }: { th: StoryTheme; age?: number; size?: string }) {
  const id = useId().replace(/:/g, '')
  return (
    <div className="flex items-end justify-center gap-[0.8em]">
      <Kuthuvilakku id={`${id}a`} style={{ height: size, width: 'auto' }} />
      {age ? <Medallion th={th} age={age} size={`calc(${size} * 0.62)`} /> : <Kalash color={th.accent} size={`calc(${size} * 0.5)`} />}
      <Kuthuvilakku id={`${id}b`} style={{ height: size, width: 'auto' }} />
    </div>
  )
}

// ─── Opener ─────────────────────────────────────────────────────────────────

const DURATION: Record<BirthdayKind, number> = { thottil: 2300, balloons: 2300, neon: 2300, manivizha: 2600 }

/** The birthday openers: nursery curtains, a wall of balloons, a ticket, silk panels. Tap anywhere. */
export function BirthdayOpener({ th, invite, lang, onStart, onOpened }: { th: StoryTheme; invite: Invite; lang: Lang; onStart: () => void; onOpened: () => void }) {
  const kind = th.birthday!
  const [open, setOpen] = useState(false)
  const done = useRef(false)
  const tap = () => {
    if (open) return
    setOpen(true)
    onStart()
    navigator.vibrate?.(18)
    window.setTimeout(() => {
      if (done.current) return
      done.current = true
      onOpened()
    }, DURATION[kind])
  }
  const label = { thottil: copy.peek, balloons: copy.pop, neon: copy.tear, manivizha: copy.unwrap }[kind][lang]
  const name = invite[lang][0]
  return (
    <motion.div
      className="absolute inset-0 z-40 cursor-pointer overflow-hidden"
      role="button"
      tabIndex={0}
      aria-label={label}
      onClick={tap}
      onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tap() } }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.5 }}
      style={{ fontSize: 'clamp(13px, 4cqw, 18px)' }}
    >
      {kind === 'thottil' && <NurseryOpener th={th} open={open} name={name} lang={lang} />}
      {kind === 'balloons' && <BalloonWall th={th} open={open} name={name} lang={lang} />}
      {kind === 'neon' && <TicketOpener th={th} open={open} invite={invite} lang={lang} />}
      {kind === 'manivizha' && <SilkOpener th={th} open={open} invite={invite} lang={lang} />}
      <AnimatePresence>
        {!open && (
          <motion.p key="tap" className="absolute inset-x-0 bottom-[7cqh] z-10 flex justify-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ delay: 0.6 }}>
            <span className="st-pulse inline-flex items-center gap-2 rounded-full px-4 py-2 text-[0.8em] font-semibold shadow-lg backdrop-blur-md"
              style={{ background: kind === 'neon' || kind === 'manivizha' ? 'rgba(0,0,0,0.45)' : 'rgba(255,255,255,0.85)', color: kind === 'neon' || kind === 'manivizha' ? '#fff' : th.ink, border: `1px solid ${kind === 'manivizha' ? th.trim : th.line}` }}>
              <Icon name="sparkle" size={14} />{label}
            </span>
          </motion.p>
        )}
      </AnimatePresence>
    </motion.div>
  )
}

function NurseryOpener({ th, open, name, lang }: { th: StoryTheme; open: boolean; name: string; lang: Lang }) {
  const gingham = `repeating-linear-gradient(0deg, rgba(184,70,106,0.16) 0 12px, transparent 12px 24px), repeating-linear-gradient(90deg, rgba(184,70,106,0.16) 0 12px, transparent 12px 24px), #fff4f5`
  return (
    <>
      <motion.div className="absolute inset-0" style={{ background: 'linear-gradient(180deg, #fdeee9 0%, #f6e6f0 100%)' }} animate={open ? { opacity: 0 } : { opacity: 1 }} transition={{ delay: 1.2, duration: 1 }}>
        {/* The window: a night sky with the moon. */}
        <div className="absolute left-1/2 top-[8cqh] h-[44cqh] w-[62cqw] -translate-x-1/2 overflow-hidden rounded-t-[31cqw] border-[2.4cqw] border-white shadow-[0_10px_30px_-12px_rgba(67,52,79,0.4)]"
          style={{ background: 'linear-gradient(180deg, #2f3470 0%, #5d5fa8 70%, #8e86c4 100%)' }}>
          <div className="absolute right-[18%] top-[16%] h-[9cqw] w-[9cqw] rounded-full" style={{ background: '#fff3c4', boxShadow: '0 0 30px 6px rgba(255,243,196,0.45)' }} />
          {Array.from({ length: 12 }, (_, i) => (
            <span key={i} className="st-twinkle absolute rounded-full bg-white" style={{ left: `${8 + rnd(i) * 84}%`, top: `${6 + rnd(i + 20) * 70}%`, width: 3, height: 3, animationDelay: `${rnd(i + 3) * 3}s` }} />
          ))}
          <div className="absolute inset-x-0 top-1/2 h-[1.4cqw] bg-white" />
          <div className="absolute inset-y-0 left-1/2 w-[1.4cqw] -translate-x-1/2 bg-white" />
        </div>
        <div className="absolute inset-x-[8cqw] bottom-[16cqh] text-center" style={{ color: th.ink }}>
          <p className="text-[0.78em] uppercase tracking-[0.28em]" style={{ color: th.muted }}>{copy.invited[lang]}</p>
          <p className="mt-[0.2em] text-[2.2em] font-semibold leading-tight [overflow-wrap:anywhere]" style={{ fontFamily: `${th.script}, ${th.ta}, sans-serif`, color: th.accent }}>{name}</p>
        </div>
      </motion.div>
      {/* Curtains part; the cradle is drawn up out of the way. */}
      <motion.div className="absolute inset-y-0 left-0 w-[30cqw]" style={{ background: gingham, boxShadow: '6px 0 18px -8px rgba(67,52,79,0.35)', borderRight: '3px solid #f7c6d0' }}
        animate={open ? { x: '-105%' } : { x: 0 }} transition={{ duration: 1.3, ease: [0.65, 0, 0.25, 1] }} />
      <motion.div className="absolute inset-y-0 right-0 w-[30cqw]" style={{ background: gingham, boxShadow: '-6px 0 18px -8px rgba(67,52,79,0.35)', borderLeft: '3px solid #f7c6d0' }}
        animate={open ? { x: '105%' } : { x: 0 }} transition={{ duration: 1.3, ease: [0.65, 0, 0.25, 1] }} />
      <motion.div className="absolute left-1/2 top-[22cqh] w-[58cqw] -translate-x-1/2" animate={open ? { y: '-80cqh' } : { y: 0 }} transition={{ duration: 1.4, delay: 0.25, ease: [0.65, 0, 0.25, 1] }}>
        <SareeCradle live={!open} className="w-full" />
      </motion.div>
    </>
  )
}

function BalloonWall({ th, open, name, lang }: { th: StoryTheme; open: boolean; name: string; lang: Lang }) {
  const reduce = useReducedMotion()
  const spots = Array.from({ length: 16 }, (_, i) => ({
    x: (i % 4) * 25 - 6 + rnd(i) * 10,
    y: Math.floor(i / 4) * 24 - 6 + rnd(i + 9) * 8,
    w: 30 + rnd(i + 4) * 12,
    c: BALLOON[i % BALLOON.length],
    order: Math.floor(rnd(i + 40) * 16),
  }))
  return (
    <>
      <BalloonDefs />
      <motion.div className="absolute inset-0" style={{ background: th.bg }} animate={open ? { opacity: 0 } : { opacity: 1 }} transition={{ delay: 1.6, duration: 0.6 }} />
      {spots.map((b, i) => (
        <div key={i} className="absolute" style={{ left: `${b.x}%`, top: `${b.y}%`, width: `${b.w}cqw` }}>
          <motion.div animate={open ? { scale: [1, 1.18, 0], opacity: [1, 1, 0] } : { scale: 1, opacity: 1 }} transition={{ delay: b.order * 0.08, duration: 0.28, times: [0, 0.6, 1] }}>
            <Balloon c={b.c} w="100%" className={open ? undefined : 'bd-drift'} style={{ animationDelay: `${-rnd(i + 2) * 4}s` }} />
          </motion.div>
          {open && !reduce && (
            <div className="pointer-events-none absolute left-1/2 top-[30%]">
              {Array.from({ length: 6 }, (_, k) => {
                const a = (k / 6) * Math.PI * 2 + i
                return (
                  <motion.span key={k} className="absolute h-[0.5em] w-[0.22em] rounded-[1px]" style={{ background: b.c }}
                    initial={{ x: 0, y: 0, opacity: 0 }} animate={{ x: Math.cos(a) * 46, y: Math.sin(a) * 46 + 20, opacity: [0, 1, 0], rotate: 200 }}
                    transition={{ delay: b.order * 0.08 + 0.12, duration: 0.6, ease: 'easeOut' }} />
                )
              })}
            </div>
          )}
        </div>
      ))}
      <motion.div className="absolute left-1/2 top-[38cqh] w-[70cqw] -translate-x-1/2 rounded-[1.4em] px-[1em] py-[1.1em] text-center shadow-xl"
        style={{ background: '#ffffff', color: th.ink, border: `3px solid ${th.ink}`, boxShadow: `6px 6px 0 ${th.ink}` }}
        animate={open ? { scale: 0.6, opacity: 0, rotate: -8 } : { scale: 1, opacity: 1, rotate: -3 }} transition={{ duration: 0.5, delay: open ? 0.3 : 0 }}>
        <p className="text-[0.8em] font-semibold uppercase tracking-[0.2em]" style={{ color: th.muted }}>{copy.invited[lang]}</p>
        <p className="mt-[0.15em] text-[2em] leading-tight [overflow-wrap:anywhere]" style={{ fontFamily: `${th.script}, ${th.ta}, sans-serif`, color: th.accent }}>{name}</p>
      </motion.div>
    </>
  )
}

function TicketOpener({ th, open, invite, lang }: { th: StoryTheme; open: boolean; invite: Invite; lang: Lang }) {
  const p = dateParts(invite.date, lang)
  const bars = Array.from({ length: 34 }, (_, i) => rnd(i + 77))
  const holo = `linear-gradient(135deg, ${th.seal} 0%, #7a3cff 50%, ${th.trim} 100%)`
  const notch = (side: 'left' | 'right') => <span className="absolute top-[72%] h-[6cqw] w-[6cqw] -translate-y-1/2 rounded-full" style={{ [side]: '-3cqw', background: '#0d0620' }} />
  return (
    <>
      <motion.div className="absolute inset-0" style={{ background: `radial-gradient(120% 70% at 50% 20%, ${th.shell[2]} 0%, ${th.shell[1]} 55%, #07030f 100%)` }}
        animate={open ? { opacity: 0 } : { opacity: 1 }} transition={{ delay: 1.5, duration: 0.7 }} />
      <div className="absolute left-1/2 top-[13cqh] h-[62cqh] w-[72cqw] -translate-x-1/2">
        {/* The ticket: the body flies up, the stub tears off and falls. */}
        <motion.div className="absolute inset-x-0 top-0 h-[72%] overflow-hidden rounded-t-[1.2em] p-[0.25em]" style={{ background: holo }}
          animate={open ? { y: '-120cqh', rotate: -6 } : { y: 0, rotate: 0 }} transition={{ delay: 0.55, duration: 1.1, ease: [0.65, 0, 0.25, 1] }}>
          <div className="flex h-full flex-col items-center justify-center rounded-t-[1em] px-[0.8em] text-center" style={{ background: '#140a2a', color: '#f6efff' }}>
            <p className="text-[0.66em] uppercase tracking-[0.4em]" style={{ fontFamily: 'Unbounded, sans-serif', color: th.trim }}>{copy.admit[lang]}</p>
            <p className="mt-[0.4em] text-[2.4em] leading-tight [overflow-wrap:anywhere]" style={{ fontFamily: `${th.script}, ${th.ta}, cursive`, color: '#fff4fd', textShadow: `0 0 0.2em ${th.seal}` }}>{invite[lang][0]}</p>
            <p className="mt-[0.4em] text-[0.8em] uppercase tracking-[0.18em]" style={{ fontFamily: lang === 'ta' ? undefined : 'Unbounded, sans-serif' }}>{birthdayLabel(invite.age, lang)}</p>
            <p className="mt-[0.9em] text-[0.74em] tracking-[0.12em]" style={{ color: 'rgba(246,239,255,0.7)' }}>{p.day} {p.month} {p.year}</p>
          </div>
        </motion.div>
        <motion.div className="absolute inset-x-0 bottom-0 h-[28%] rounded-b-[1.2em] p-[0.25em] pt-0" style={{ background: holo, transformOrigin: '0% 0%' }}
          animate={open ? { y: '70cqh', rotate: 24, opacity: 0 } : { y: 0, rotate: 0, opacity: 1 }} transition={{ duration: 1, ease: [0.5, 0, 0.75, 0] }}>
          <div className="flex h-full items-center justify-between gap-[0.6em] rounded-b-[1em] px-[0.9em]" style={{ background: '#140a2a', borderTop: `2px dashed ${th.trim}` }}>
            <div className="flex h-[55%] items-end gap-[1px]" aria-hidden="true">
              {bars.map((b, i) => <span key={i} className="block h-full" style={{ width: b > 0.6 ? 3 : 1.5, background: '#f6efff', opacity: b > 0.15 ? 0.9 : 0 }} />)}
            </div>
            <div className="text-right">
              <p className="text-[1.3em] leading-none" style={{ fontFamily: 'Unbounded, sans-serif', color: th.seal }}>{invite.age ? `Nº ${String(invite.age).padStart(3, '0')}` : '★'}</p>
              <p className="mt-[0.3em] text-[0.6em] uppercase tracking-[0.2em]" style={{ color: 'rgba(246,239,255,0.6)' }}>{copy.stub[lang]}</p>
            </div>
          </div>
        </motion.div>
        {!open && notch('left')}
        {!open && notch('right')}
      </div>
    </>
  )
}

function SilkOpener({ th, open, invite, lang }: { th: StoryTheme; open: boolean; invite: Invite; lang: Lang }) {
  const [base, dark, light] = th.shell
  const silk = (side: 'l' | 'r') => ({
    background: `radial-gradient(circle, ${th.trim}40 0 1.5px, transparent 2px) 0 0 / 22px 22px, linear-gradient(${side === 'l' ? 90 : 270}deg, ${dark} 0%, ${base} 40%, ${light} 85%, ${base} 100%)`,
  })
  const zari = `repeating-linear-gradient(180deg, ${th.trim} 0 6px, ${shade(th.trim, -0.3)} 6px 8px, ${th.trim} 8px 14px, ${shade(th.trim, 0.3)} 14px 16px)`
  const ms = milestone(invite.age)
  return (
    <div className="absolute inset-0" style={{ perspective: '1200px' }}>
      <motion.div className="absolute inset-y-0 left-0 w-1/2" style={{ ...silk('l'), transformOrigin: '0% 50%' }}
        animate={open ? { x: '-100%', rotateY: 24 } : { x: 0, rotateY: 0 }} transition={{ delay: 0.5, duration: 1.8, ease: [0.65, 0, 0.25, 1] }}>
        <span className="absolute inset-y-0 right-0 w-[5cqw]" style={{ background: zari }} />
      </motion.div>
      <motion.div className="absolute inset-y-0 right-0 w-1/2" style={{ ...silk('r'), transformOrigin: '100% 50%' }}
        animate={open ? { x: '100%', rotateY: -24 } : { x: 0, rotateY: 0 }} transition={{ delay: 0.5, duration: 1.8, ease: [0.65, 0, 0.25, 1] }}>
        <span className="absolute inset-y-0 left-0 w-[5cqw]" style={{ background: zari }} />
      </motion.div>
      {/* A jasmine strand down the seam, a brass seal and the name on a plate; they lift away first. */}
      <motion.div className="pointer-events-none absolute inset-0 flex flex-col items-center" animate={open ? { opacity: 0, y: -30 } : { opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
        <svg viewBox="0 0 20 400" preserveAspectRatio="xMidYMin slice" className="absolute left-1/2 top-0 h-full w-[5cqw] -translate-x-1/2" aria-hidden="true">
          {Array.from({ length: 40 }, (_, i) => <circle key={i} cx={10 + (i % 2 ? 2 : -2)} cy={i * 10 + 5} r={i % 6 === 3 ? 4.4 : 3.6} fill={i % 6 === 3 ? '#f29a1f' : '#fffdf4'} />)}
        </svg>
        <div className="relative mt-[24cqh] flex h-[30cqw] w-[30cqw] items-center justify-center rounded-full"
          style={{ background: `radial-gradient(circle at 35% 30%, ${shade(th.trim, 0.5)}, ${th.trim} 50%, ${shade(th.trim, -0.35)})`, boxShadow: '0 8px 24px rgba(0,0,0,0.45)' }}>
          <Kalash color={shade(th.trim, -0.62)} size="16cqw" />
        </div>
        <div className="relative mt-[3cqh] max-w-[78cqw] rounded-[0.8em] px-[1.1em] py-[0.8em] text-center" style={{ background: 'rgba(40,6,4,0.72)', border: `1px solid ${th.trim}`, color: '#fbefd9' }}>
          {ms && <p className="text-[0.72em] uppercase tracking-[0.22em]" style={{ color: th.trim, fontFamily: lang === 'ta' ? undefined : `${th.serif}, serif` }}>{ms[lang]}</p>}
          <p className="mt-[0.15em] text-[1.9em] leading-tight [overflow-wrap:anywhere]" style={{ fontFamily: `${th.script}, ${th.ta}, serif` }}>{invite[lang][0]}</p>
        </div>
      </motion.div>
    </div>
  )
}

// ─── Hero (the first screen of the story page) ──────────────────────────────

export function BirthdayHero({ th, invite, lang, play }: { th: StoryTheme; invite: Invite; lang: Lang; play: boolean }) {
  const kind = th.birthday!
  const reduce = !!useReducedMotion()
  const p = dateParts(invite.date, lang)
  const { above, below } = lines(kind, invite, lang)
  const name = invite[lang][0]
  const [lit, setLit] = useState(true)
  const [puff, setPuff] = useState(0)
  const fade = (delay: number) => (reduce ? {} : { initial: { opacity: 0, y: 12 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.9, delay, ease: EASE } })
  const when = (
    <motion.div {...fade(1.6)} className="mt-[1.2em] flex flex-col items-center gap-[0.45em]">
      <Rule color={th.accent} width="7em" />
      <p className="text-[0.92em] uppercase tracking-[0.18em]" style={{ fontFamily: lang === 'ta' ? undefined : `${th.serif}, serif`, color: th.ink }}>{p.weekday} · {p.day} {p.month} {p.year}</p>
      {invite.time && <p className="text-[0.82em]" style={{ color: th.muted }}>{fromTime(invite.time, lang)}</p>}
      <p className="text-[0.86em] font-semibold" style={{ color: th.ink }}>{invite.venue}</p>
    </motion.div>
  )
  const small = (text: string, delay: number) => (
    <motion.p {...fade(delay)} className="mb-[0.4em] text-[0.82em] font-semibold uppercase tracking-[0.24em]" style={{ color: th.muted, fontFamily: lang === 'ta' ? undefined : `${th.serif}, sans-serif` }}>{text}</motion.p>
  )
  const subline = (delay: number) => (
    <motion.p {...fade(delay)} className="mt-[0.2em] text-[1.15em] font-semibold" style={{ color: th.ink, fontFamily: lang === 'ta' ? undefined : `${th.serif}, sans-serif` }}>{below}</motion.p>
  )
  const blow = () => {
    if (!lit) {
      setLit(true)
      return
    }
    setLit(false)
    setPuff(n => n + 1)
    navigator.vibrate?.([10, 30, 10])
  }

  return (
    <section className="relative flex min-h-[100cqh] flex-col items-center justify-center overflow-hidden px-[1.4em] pb-[4.6em] pt-[4em] text-center">
      {play && kind === 'thottil' && (
        <>
          <motion.div {...fade(0.1)} className="w-[86%] max-w-[22em]"><CotMobile live={!reduce} className="w-full" /></motion.div>
          {small(above, 0.4)}
          <HonoreeName th={th} name={name} delay={reduce ? 0 : 0.6} live={!reduce} />
          {invite.age ? (
            <motion.div initial={reduce ? false : { opacity: 0, scale: 0.6, rotate: -8 }} animate={{ opacity: 1, scale: 1, rotate: -4 }} transition={{ delay: 1, type: 'spring', stiffness: 160, damping: 12 }} className="my-[0.3em]">
              <FeltNumber value={invite.age} color="#f2a9ba" size="5.6em" />
            </motion.div>
          ) : null}
          {subline(1.2)}
          {when}
        </>
      )}

      {play && kind === 'balloons' && (
        <>
          <BalloonDefs />
          <Bunting className="absolute inset-x-0 top-0 h-[10cqh] w-full" />
          <div className="pointer-events-none absolute -left-[6cqw] top-[12cqh] w-[24cqw]">
            <Balloon c={BALLOON[0]} w="100%" className="bd-drift" />
          </div>
          <div className="pointer-events-none absolute -right-[4cqw] top-[18cqh] w-[22cqw]">
            <Balloon c={BALLOON[2]} w="100%" className="bd-drift" style={{ animationDelay: '-2s' }} />
          </div>
          {small(above, 0.2)}
          <HonoreeName th={th} name={name} delay={reduce ? 0 : 0.35} live={!reduce} />
          {subline(0.8)}
          <motion.div {...fade(1)} className="relative mt-[0.8em] w-[62%] max-w-[16em]">
            <button type="button" onClick={blow} aria-label={lit ? copy.blow[lang] : copy.relight[lang]} className="block w-full cursor-pointer">
              <Cake age={invite.age} lit={lit} className="w-full" />
            </button>
            {puff > 0 && !lit && !reduce && <Burst key={puff} colors={th.fx} />}
            {!lit && !reduce && (
              <motion.span key={`s${puff}`} className="pointer-events-none absolute left-1/2 top-[8%] h-[3em] w-[0.5em] -translate-x-1/2 rounded-full" style={{ background: 'linear-gradient(0deg, rgba(160,160,170,0.5), rgba(160,160,170,0))' }}
                initial={{ opacity: 0.8, y: 0, scaleX: 1 }} animate={{ opacity: 0, y: '-2em', scaleX: 2.4 }} transition={{ duration: 1.4 }} />
            )}
          </motion.div>
          <motion.p {...fade(1.2)} className="mt-[0.3em] min-h-[1.4em] text-[0.84em] font-semibold" style={{ color: lit ? th.muted : th.accent }}>
            {lit ? copy.blow[lang] : copy.wish[lang]}
          </motion.p>
          {when}
        </>
      )}

      {play && kind === 'neon' && (
        <>
          <div className="pointer-events-none absolute left-1/2 top-0 h-[60cqh] w-[140cqw] -translate-x-1/2" aria-hidden="true"
            style={{ background: `conic-gradient(from 160deg at 50% 18%, transparent 0deg, ${th.seal}22 10deg, transparent 22deg, ${th.trim}1f 34deg, transparent 46deg)`, opacity: th.dark ? 1 : 0.5 }} />
          <motion.div {...fade(0.1)} className="w-[30%] max-w-[8em]"><DiscoBall live={!reduce} className="w-full" /></motion.div>
          {small(above, 0.4)}
          <HonoreeName th={th} name={name} delay={reduce ? 0 : 0.5} live={!reduce} />
          {invite.age ? <div className="my-[0.15em]"><NeonAge th={th} age={invite.age} play={!reduce} /></div> : null}
          {subline(1.1)}
          {when}
        </>
      )}

      {play && kind === 'manivizha' && (
        <>
          <Toran th={th} live={!reduce} className="absolute inset-x-0 top-0 h-[11cqh] w-full" />
          <motion.div {...fade(0.2)} className="mb-[0.9em] mt-[1.4em]"><Invocation tradition={invite.tradition} lang={lang} color={th.accent} muted={th.muted} serif={th.serif} /></motion.div>
          {small(above, 0.35)}
          {milestone(invite.age) && (
            <motion.p {...fade(0.5)} className="mb-[0.6em] text-[1.05em] tracking-[0.06em]" style={{ fontFamily: lang === 'ta' ? undefined : `${th.serif}, serif`, color: th.accent }}>{milestone(invite.age)![lang]}</motion.p>
          )}
          <motion.div {...fade(0.6)}><LampsAndAge th={th} age={invite.age} /></motion.div>
          <div className="mt-[0.6em]"><HonoreeName th={th} name={name} delay={reduce ? 0 : 0.9} live={!reduce} /></div>
          {subline(1.2)}
          <motion.p {...fade(1.4)} className={`mt-[0.6em] max-w-[20em] text-[0.84em] leading-snug ${lang === 'ta' ? '' : 'italic'}`} style={{ color: th.muted, fontFamily: lang === 'ta' ? undefined : 'Cormorant Garamond, serif' }}>{copy.seek[lang]}</motion.p>
          {when}
        </>
      )}

      {play && (
        <motion.div className="absolute bottom-[1.4em] flex flex-col items-center gap-1 text-[0.66em] uppercase tracking-[0.3em]" style={{ color: th.muted }}
          initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 2.2 }}>
          {copy.scroll[lang]}
          <span className="st-bob"><Icon name="chevronDown" size={18} /></span>
        </motion.div>
      )}
    </section>
  )
}

/** A short note from the family (the builder's "story") and who is inviting. Nothing to show, no section. */
export function BirthdayNote({ th, invite, lang }: { th: StoryTheme; invite: Invite; lang: Lang }) {
  const hosts = invite.parents?.[lang]
  if (!invite.story && !hosts) return null
  const elder = th.birthday === 'manivizha'
  const paper: CSSProperties = { background: th.paper, border: `1px solid ${th.line}` }
  return (
    <section className="relative px-[1.6em] py-[3em] text-center">
      <Reveal className="mx-auto max-w-[22em] rounded-[1.4em] px-[1.3em] py-[1.8em]" style={paper}>
        {invite.story && (
          <>
            <p className="text-[0.74em] uppercase tracking-[0.28em]" style={{ color: th.accent }}>{copy.note[lang]}</p>
            <p className="mt-[0.7em] text-[1.02em] leading-relaxed" style={{ color: th.ink, fontFamily: elder && lang !== 'ta' ? 'Cormorant Garamond, serif' : undefined, fontStyle: elder && lang !== 'ta' ? 'italic' : undefined }}>“{invite.story}”</p>
          </>
        )}
        {hosts && (
          <div className={invite.story ? 'mt-[1.2em]' : ''}>
            <p className="text-[0.8em]" style={{ color: th.muted }}>{elder ? copy.invitedBy[lang] : copy.withLove[lang]}</p>
            <p className="mt-[0.2em] text-[1.5em] leading-tight" style={{ fontFamily: `${th.script}, ${th.ta}, sans-serif`, color: th.accent }}>{hosts}</p>
          </div>
        )}
      </Reveal>
    </section>
  )
}

/** Something drawn for the venue section in place of the wedding mandapam. */
export function birthdayVenueArt(th: StoryTheme): ReactNode | undefined {
  switch (th.birthday) {
    case 'thottil':
      return <div className="mx-auto w-[70%]"><CotMobile live={false} className="w-full" /></div>
    case 'balloons':
      return (
        <div className="mx-auto flex w-[60%] items-end justify-center">
          <BalloonDefs />
          {[0, 1, 2, 4].map((c, i) => <Balloon key={c} c={BALLOON[c]} w="28%" className="bd-drift" style={{ marginInline: '-3%', marginBottom: `${(i % 2) * 1.2}em`, animationDelay: `${-i}s` }} />)}
        </div>
      )
    case 'neon':
      return <div className="mx-auto w-[34%]"><DiscoBall live className="w-full" /></div>
    default:
      return undefined
  }
}

// ─── The single card (and the PNG) ──────────────────────────────────────────

export function BirthdayCard({ th, invite, lang, still }: { th: StoryTheme; invite: Invite; lang: Lang; still: boolean }) {
  const kind = th.birthday!
  const live = !still
  const p = dateParts(invite.date, lang)
  const { above, below } = lines(kind, invite, lang)
  const hosts = invite.parents?.[lang]
  const ms = kind === 'manivizha' ? milestone(invite.age) : null
  const enter = (delay: number) => (live ? { initial: { opacity: 0, y: 10 }, animate: { opacity: 1, y: 0 }, transition: { delay, duration: 0.9 } } : {})
  const serif = lang === 'ta' ? undefined : `${th.serif}, serif`
  const top = { thottil: '24cqh', balloons: '12cqh', neon: '22cqh', manivizha: '12cqh' }[kind]
  return (
    <div className="relative h-[100cqh] w-full overflow-hidden" style={{ fontSize: 'min(3.7cqw, 2.1cqh)', background: th.bg }}>
      {kind === 'thottil' && <CotMobile live={live} className="absolute left-1/2 top-[2cqh] w-[76cqw] -translate-x-1/2" />}
      {kind === 'balloons' && (
        <>
          <BalloonDefs />
          <Bunting className="absolute inset-x-0 top-0 h-[8cqh] w-full" />
          <div className="absolute -left-[5cqw] bottom-[16cqh] flex w-[30cqw] items-end">
            <Balloon c={BALLOON[0]} w="60%" className={live ? 'bd-drift' : undefined} />
            <Balloon c={BALLOON[1]} w="52%" className={live ? 'bd-drift' : undefined} style={{ marginLeft: '-22%', marginBottom: '2em', animationDelay: '-1.5s' }} />
          </div>
          <div className="absolute -right-[4cqw] top-[10cqh] w-[18cqw]"><Balloon c={BALLOON[2]} w="100%" className={live ? 'bd-drift' : undefined} style={{ animationDelay: '-3s' }} /></div>
        </>
      )}
      {kind === 'neon' && (
        <>
          <div className="pointer-events-none absolute inset-[4cqw_4cqw_13cqh] rounded-[1.6em]" style={{ border: `2px solid ${th.trim}`, boxShadow: th.dark ? `0 0 12px ${th.trim}, inset 0 0 12px ${th.trim}66` : undefined }} />
          <DiscoBall live={live} className="absolute left-1/2 top-[6cqh] w-[20cqw] -translate-x-1/2" />
        </>
      )}
      {kind === 'manivizha' && (
        <>
          <div className="pointer-events-none absolute inset-[3cqw_3cqw_12cqh]" style={{ border: `1.5px solid ${th.trim}`, boxShadow: `inset 0 0 0 4px transparent, inset 0 0 0 5px ${th.trim}88` }} />
          <Toran th={th} live={live} className="absolute inset-x-[3cqw] top-[3cqw] h-[8cqh]" />
        </>
      )}

      <div className="absolute inset-x-[8cqw] bottom-[15cqh] flex flex-col items-center justify-center text-center" style={{ top, color: th.ink }}>
        {kind === 'manivizha' && <motion.div {...enter(0.15)} className="mb-[0.5em]"><Invocation tradition={invite.tradition} lang={lang} color={th.accent} muted={th.muted} serif={th.serif} /></motion.div>}
        <motion.p {...enter(0.25)} className="mb-[0.3em] text-[0.8em] font-semibold uppercase tracking-[0.22em]" style={{ color: th.muted, fontFamily: serif }}>{above}</motion.p>
        {ms && <motion.p {...enter(0.3)} className="mb-[0.3em] text-[0.95em]" style={{ color: th.accent, fontFamily: serif }}>{ms[lang]}</motion.p>}
        {kind === 'manivizha' && <motion.div {...enter(0.35)} className="mb-[0.3em]"><LampsAndAge th={th} age={invite.age} size="6.4em" /></motion.div>}
        <HonoreeName th={th} name={invite[lang][0]} delay={0.45} live={live} scale={0.92} />
        {kind === 'thottil' && invite.age ? <motion.div {...enter(0.6)}><FeltNumber value={invite.age} color="#f2a9ba" size="4.2em" /></motion.div> : null}
        {kind === 'neon' && invite.age ? <NeonAge th={th} age={invite.age} play={live} size="4.4em" /> : null}
        <motion.p {...enter(0.7)} className="text-[1.05em] font-semibold" style={{ fontFamily: serif }}>{below}</motion.p>
        {kind === 'balloons' && <motion.div {...enter(0.8)} className="mt-[0.3em] w-[42%]"><Cake age={invite.age} lit className="w-full" /></motion.div>}
        <motion.div {...enter(0.9)} className="mt-[0.7em] flex flex-col items-center gap-[0.3em]">
          <Rule color={th.accent} width="6.5em" />
          <p className="text-[0.92em] uppercase tracking-[0.16em]" style={{ fontFamily: serif, color: th.accent }}>{p.weekday} · {p.day} {p.month} {p.year}</p>
          {invite.time && <p className="text-[0.8em]">{fromTime(invite.time, lang)}</p>}
          <p className="mt-[0.2em] text-[0.92em] font-semibold">{invite.venue}</p>
          {invite.address && <p className="max-w-[20em] text-[0.74em] leading-snug" style={{ color: th.muted }}>{invite.address}</p>}
          {hosts && <p className="mt-[0.4em] text-[0.82em]" style={{ color: th.muted }}>{kind === 'manivizha' ? `${copy.invitedBy[lang]}: ` : `${copy.withLove[lang]} `}<span style={{ color: th.accent, fontWeight: 600 }}>{hosts}</span></p>}
        </motion.div>
      </div>
      {still && (
        <div className="absolute inset-x-0 bottom-[2.5cqh] flex items-center justify-center gap-3">
          <Qr text={directionsUrl(invite)} size={70} color="#1c1208" background="#ffffff" label={copy.scan[lang]} className="rounded-md bg-white p-1" />
          <p className="max-w-[9em] text-[11px] leading-snug" style={{ color: th.ink }}>{copy.scan[lang]}</p>
        </div>
      )}
    </div>
  )
}

// ─── Picker thumbnail ───────────────────────────────────────────────────────

export function BirthdayThumb({ th, initials }: { th: StoryTheme; initials: string }) {
  const kind = th.birthday!
  const letter = initials.replace(/[\s&]/g, '').slice(0, 1)
  return (
    <span className="absolute inset-0 overflow-hidden" style={{ background: th.bg, containerType: 'size' }}>
      {kind === 'thottil' && (
        <>
          <CotMobile live={false} className="absolute left-1/2 top-[2%] w-[92%] -translate-x-1/2" />
          <span className="absolute inset-x-0 bottom-[12%] flex justify-center"><FeltNumber value={1} color="#f2a9ba" size="34cqw" /></span>
        </>
      )}
      {kind === 'balloons' && (
        <>
          <BalloonDefs />
          <Bunting className="absolute inset-x-0 top-0 h-[10%] w-full" count={6} />
          <span className="absolute inset-x-0 top-[18%] flex justify-center">
            {[0, 1, 2].map(i => <Balloon key={i} c={BALLOON[i * 2]} w="30cqw" style={{ marginInline: '-4cqw', marginTop: `${(i % 2) * 8}cqw` }} />)}
          </span>
          <span className="absolute inset-x-[14%] bottom-[6%]"><Cake age={3} lit className="w-full" /></span>
        </>
      )}
      {kind === 'neon' && (
        <>
          <DiscoBall live={false} className="absolute left-1/2 top-[3%] w-[40%] -translate-x-1/2" />
          <span className="absolute inset-x-0 top-[50%] text-center" style={{ fontFamily: 'Monoton, Unbounded, sans-serif', fontSize: '26cqw', color: '#f2fdff', textShadow: `0 0 4px ${th.trim}, 0 0 10px ${th.trim}` }}>18</span>
        </>
      )}
      {kind === 'manivizha' && (
        <>
          <Toran th={th} live={false} className="absolute inset-x-0 top-0 h-[12%] w-full" count={5} />
          <span className="absolute inset-x-0 top-[26%] flex justify-center"><LampsAndAge th={th} age={60} size="40cqw" /></span>
        </>
      )}
      {letter && kind === 'manivizha' && (
        <span className="absolute inset-x-0 bottom-[4%] text-center" style={{ fontFamily: `${th.script}, sans-serif`, fontSize: '15cqw', color: th.accent }}>{letter}</span>
      )}
    </span>
  )
}
