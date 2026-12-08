import { useEffect, useLayoutEffect, useState } from 'react'
import { motion } from 'motion/react'
import { useLenis } from 'lenis/react'
import { LogoMark } from '../Icon'
import { Kolam } from '../tamil'
import { EASE } from '../motion'
import { useScrollLock } from '../ui'
import { useUi } from '../../lib/ui'
import { useLang } from '../../lib/i18n'

/** Same colour as the boot cover in index.html, so the hand-over is invisible. */
const INTRO_BG = '#3d0213'
const GOLD = '#d9b26a'
const NAME = 'Treasure Captures'
/** Holds on the finished name this long (after the fonts are in) before the doors open. */
const HOLD = 2.35
const DOOR_EASE = [0.76, 0, 0.24, 1] as const

const tagline = {
  en: 'Weddings · Family ceremonies · Madurai',
  ta: 'திருமணங்கள் · குடும்ப விழாக்கள் · மதுரை',
}

type Phase = 'off' | 'in' | 'open'

/**
 * The opening of the site, once per visit, on public pages: the gem settles, the name
 * "The Treasure Captures Events" rises letter by letter in the middle of the screen, a
 * gold seam draws down the centre and the two halves part like temple doors onto the page.
 *
 * index.html decides whether to play (first page of the session, public route, motion
 * allowed) and paints a plain cover before the app loads; this takes over from that cover
 * and removes it. Tap, click or any key skips straight to the doors opening. The enquiry
 * pop-up waits for `useUi().intro` to clear.
 */
export function BrandIntro() {
  const [phase, setPhase] = useState<Phase>('off')
  const [ready, setReady] = useState(false)
  const lang = useLang()
  const lenis = useLenis()
  const playing = phase !== 'off'
  useScrollLock(playing)

  // Before paint, so the boot cover is never uncovered for a frame.
  useLayoutEffect(() => {
    if (!document.documentElement.hasAttribute('data-intro')) return
    try {
      sessionStorage.setItem('ttc-intro', '1')
    } catch {
      /* private mode: it may play again next page load, which is harmless */
    }
    useUi.setState({ intro: true })
    setPhase('in')
  }, [])

  useEffect(() => {
    if (phase !== 'in') return
    // Our own cover is painted now; drop the boot one underneath it.
    const raf = requestAnimationFrame(() => document.documentElement.removeAttribute('data-intro'))
    return () => cancelAnimationFrame(raf)
  }, [phase])

  useEffect(() => {
    if (!playing) return
    lenis?.stop()
    return () => lenis?.start()
  }, [playing, lenis])

  // Wait for the display serif so the name never animates in a fallback face, but never long.
  useEffect(() => {
    if (phase !== 'in' || ready) return
    let alive = true
    const start = performance.now()
    const done = () => alive && setReady(true)
    const check = () => {
      if (!alive) return
      const elapsed = performance.now() - start
      const fonts = document.fonts
      if (elapsed > 1100 || !fonts) return done()
      fonts.load("600 64px 'Cormorant Garamond'").then(
        list => (list.length && elapsed > 350 ? done() : setTimeout(check, 120)),
        () => done(),
      )
    }
    check()
    return () => {
      alive = false
    }
  }, [phase, ready])

  useEffect(() => {
    if (phase !== 'in' || !ready) return
    const t = setTimeout(() => setPhase('open'), HOLD * 1000)
    return () => clearTimeout(t)
  }, [phase, ready])

  useEffect(() => {
    if (phase !== 'in') return
    const skip = () => setPhase('open')
    window.addEventListener('keydown', skip)
    return () => window.removeEventListener('keydown', skip)
  }, [phase])

  const finish = () => {
    document.documentElement.removeAttribute('data-intro')
    useUi.setState({ intro: false })
    setPhase('off')
  }

  if (!playing) return null
  const opening = phase === 'open'
  const show = ready && !opening

  return (
    <div aria-hidden="true" className="fixed inset-0 z-[120] cursor-pointer touch-none select-none overflow-hidden" onClick={() => phase === 'in' && setPhase('open')}>
      {/* The two doors */}
      {(['left', 'right'] as const).map(side => (
        <motion.div
          key={side}
          className={`absolute inset-y-0 ${side === 'left' ? 'left-0' : 'right-0'} w-[calc(50%+1px)] overflow-hidden`}
          style={{ background: INTRO_BG }}
          initial={{ x: 0 }}
          animate={{ x: opening ? (side === 'left' ? '-101%' : '101%') : 0 }}
          transition={{ duration: 1.1, delay: opening ? 0.18 : 0, ease: DOOR_EASE }}
          onAnimationComplete={() => opening && side === 'left' && finish()}
        >
          {/* Each door carries its half of the glow, so the light splits with them. */}
          <motion.div
            className="absolute inset-y-0 w-[200%]"
            style={{
              [side === 'left' ? 'left' : 'right']: 0,
              background: 'radial-gradient(60% 55% at 50% 46%, rgba(244,24,79,0.30), rgba(244,24,79,0.06) 55%, transparent 75%)',
            }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 1.2, ease: 'easeOut' }}
          />
          <div className="absolute inset-y-0 w-10" style={{ [side === 'left' ? 'right' : 'left']: 0, background: `linear-gradient(${side === 'left' ? 'to left' : 'to right'}, rgba(0,0,0,0.28), transparent)`, opacity: opening ? 1 : 0, transition: 'opacity .3s' }} />
        </motion.div>
      ))}

      {/* The seam the doors open along */}
      <motion.span
        className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 origin-center"
        style={{ background: `linear-gradient(to bottom, transparent, ${GOLD} 30%, ${GOLD} 70%, transparent)` }}
        initial={{ scaleY: 0, opacity: 0 }}
        animate={opening ? { scaleY: 1, opacity: 0 } : ready ? { scaleY: 1, opacity: 0.55 } : { scaleY: 0, opacity: 0 }}
        transition={opening ? { duration: 0.5 } : { duration: 0.9, delay: HOLD - 0.75, ease: EASE }}
      />

      {/* The name */}
      <motion.div
        className="absolute inset-0 flex flex-col items-center justify-center px-4 text-center"
        style={{ color: '#fff' }}
        animate={opening ? { opacity: 0, scale: 1.05, filter: 'blur(6px)' } : { opacity: 1, scale: 1, filter: 'blur(0px)' }}
        transition={{ duration: 0.55, ease: [0.4, 0, 1, 1] }}
      >
        <div className="relative flex items-center justify-center">
          <motion.div
            className="pointer-events-none absolute"
            style={{ color: GOLD }}
            initial={{ opacity: 0, rotate: -20 }}
            animate={{ opacity: 0.22, rotate: 0 }}
            transition={{ duration: 2.4, ease: EASE }}
          >
            <Kolam size={150} strokeWidth={1} className="h-[120px] w-[120px] sm:h-[150px] sm:w-[150px]" />
          </motion.div>
          <motion.span
            className="relative flex h-[68px] w-[68px] items-center justify-center rounded-full sm:h-20 sm:w-20"
            style={{ background: 'rgba(255,255,255,0.96)', boxShadow: `0 0 0 1px ${GOLD}55, 0 18px 50px -12px rgba(0,0,0,0.6), 0 0 60px -6px rgba(244,24,79,0.55)` }}
            initial={{ opacity: 0, scale: 0.5, rotate: -25 }}
            animate={{ opacity: 1, scale: 1, rotate: 0 }}
            transition={{ duration: 0.9, delay: 0.1, ease: EASE }}
          >
            <LogoMark size={40} className="sm:h-11 sm:w-11" />
          </motion.span>
        </div>

        <motion.p
          className="mt-7 italic sm:mt-9"
          style={{ fontFamily: "'Cormorant Garamond', serif", fontWeight: 500, color: GOLD, fontSize: 'clamp(1.25rem, 3.6vw, 2.4rem)', lineHeight: 1 }}
          initial={{ opacity: 0, y: 12 }}
          animate={show || opening ? { opacity: 1, y: 0 } : { opacity: 0, y: 12 }}
          transition={{ duration: 0.6, ease: EASE }}
        >
          The
        </motion.p>

        <p
          className="mt-1 overflow-hidden whitespace-nowrap pb-[0.14em] font-semibold tracking-tight"
          style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: 'clamp(2.4rem, 10vw, 6.75rem)', lineHeight: 1.02 }}
        >
          {NAME.split('').map((ch, i) => (
            <motion.span
              key={i}
              className="inline-block"
              initial={{ y: '110%', opacity: 0 }}
              animate={show || opening ? { y: 0, opacity: 1 } : { y: '110%', opacity: 0 }}
              transition={{ duration: 0.75, delay: show ? 0.12 + i * 0.035 : 0, ease: EASE }}
            >
              {ch === ' ' ? ' ' : ch}
            </motion.span>
          ))}
        </p>

        <div className="mt-2 flex w-[min(100%,22rem)] items-center gap-3 sm:mt-3 sm:w-[26rem] sm:gap-4">
          {[0, 1].map(k => (
            <motion.span
              key={k}
              className={`h-px flex-1 ${k ? 'origin-left' : 'origin-right'}`}
              style={{ background: GOLD, opacity: 0.6, order: k ? 2 : 0 }}
              initial={{ scaleX: 0 }}
              animate={{ scaleX: show || opening ? 1 : 0 }}
              transition={{ duration: 0.8, delay: show ? 0.85 : 0, ease: EASE }}
            />
          ))}
          <motion.span
            className="order-1 font-semibold uppercase"
            style={{ color: GOLD, fontFamily: "'Inter', sans-serif", fontSize: 'clamp(0.8rem, 1.9vw, 1.05rem)' }}
            initial={{ opacity: 0, letterSpacing: '0.1em' }}
            animate={show || opening ? { opacity: 1, letterSpacing: '0.5em' } : { opacity: 0, letterSpacing: '0.1em' }}
            transition={{ duration: 0.9, delay: show ? 0.85 : 0, ease: EASE }}
          >
            <span className="[margin-right:-0.5em]">Events</span>
          </motion.span>
        </div>

        <motion.p
          className="mt-6 text-[11px] font-medium uppercase sm:mt-8 sm:text-[12px]"
          style={{ color: 'rgba(255,255,255,0.5)', letterSpacing: lang === 'ta' ? '0.06em' : '0.24em', fontFamily: lang === 'ta' ? "'Arima', serif" : "'Inter', sans-serif" }}
          initial={{ opacity: 0, y: 8 }}
          animate={show || opening ? { opacity: 1, y: 0 } : { opacity: 0, y: 8 }}
          transition={{ duration: 0.7, delay: show ? 1.25 : 0, ease: EASE }}
        >
          {tagline[lang]}
        </motion.p>
      </motion.div>
    </div>
  )
}
