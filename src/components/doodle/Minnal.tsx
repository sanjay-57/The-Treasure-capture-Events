import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, useLocation, useNavigate } from 'react-router'
import { AnimatePresence, motion, useMotionValueEvent, useReducedMotion, useScroll, useTransform, useVelocity, type MotionValue } from 'motion/react'
import { useLang, type Bi } from '../../lib/i18n'
import { useStore } from '../../lib/store'
import { useTheme } from '../../lib/theme'
import { entryDelay } from '../../lib/transition'
import { EASE } from '../motion'
import { type Handed, clearHanded, handOver, peekHanded, setCarrier } from './carry'
import { MINNAL, type Quiz } from './guide'

/*
 * Minnal (மின்னல், "flash"): the studio's little doodle camera, who walks the guest
 * down every page on the tip of the gold doodle trail.
 *
 * Drawn in the trail's gold ink: a vintage camera whose lens is a big eye, a ruby
 * angavastram over one shoulder, a jasmine bud tucked on top, stick arms and legs.
 * It runs while the page scrolls (looking the way it is going), stands and blinks when
 * the page stops, waves hello on arrival, and fires its flash as it reaches each of the
 * trail's sketches, with a one-line tip about that part of the page.
 *
 * Tap it for quick actions (book, WhatsApp, hide). Hidden, it curls up asleep on the
 * line and a tap wakes it; the choice is remembered on this device.
 *
 * It also answers the page around it:
 *  - Language: in Tamil it wears a veshti with a gold border, and bows "Vanakkam" when
 *    the guest switches; back to English, it tips a top hat.
 *  - Day and night: in dark mode it carries a little diya, and the trail glows round it.
 *  - Ritual quiz (Services): at some stops it asks a two-answer question; a right answer
 *    earns a dance and a gold star drawn on the trail, and there's a score at the end.
 *  - Carrying the date: tap a muhurtham on the home page and Minnal catches the date,
 *    runs it to the booking form (see carry.ts), and arrives there still holding it.
 */

const QUIZ_KEY = 'ttc-minnal-quiz'
/** The visitor's style answers (Traditional or Candid, film length…), kept on the device for the booking call. */
export const PREF_KEY = 'ttc-style-prefs'
function savePref(question: string, choice: string) {
  try {
    const all = JSON.parse(localStorage.getItem(PREF_KEY) ?? '{}') as Record<string, string>
    localStorage.setItem(PREF_KEY, JSON.stringify({ ...all, [question]: choice }))
  } catch {
    // Private mode: nothing kept.
  }
}
type QuizLog = Record<string, boolean>
const readQuizLog = (): QuizLog => {
  try { return JSON.parse(sessionStorage.getItem(QUIZ_KEY) || '{}') as QuizLog } catch { return {} }
}
const writeQuizLog = (log: QuizLog) => {
  try { sessionStorage.setItem(QUIZ_KEY, JSON.stringify(log)) } catch { /* private mode */ }
}
/** Fills {n}-style blanks in both languages. */
const fill = (b: Bi, vars: Record<string, string | number>): Bi => {
  const f = (t: string) => t.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ''))
  return { en: f(b.en), ta: f(b.ta) }
}

const GOLD = '#b98a2f'
const RUBY = '#9f0a30'
const STORE_KEY = 'ttc-minnal-hidden'

const readHidden = () => {
  try { return localStorage.getItem(STORE_KEY) === '1' } catch { return false }
}
const writeHidden = (v: boolean) => {
  try { if (v) localStorage.setItem(STORE_KEY, '1'); else localStorage.removeItem(STORE_KEY) } catch { /* private mode: forget */ }
}

export interface MinnalMark { y: number; say?: Bi; quiz?: Quiz }
type Gesture = 'bow' | 'hat' | null

/** The character, on a 64 × 72 grid. Classes drive the CSS motions in index.css. */
function Figure({ look, flash, asleep, tamil, lamp, gesture, holding }: {
  look: number; flash: number; asleep: boolean; tamil: boolean; lamp: boolean; gesture: Gesture; holding: boolean
}) {
  return (
    <svg viewBox="0 0 64 72" className="h-full w-full overflow-visible" fill="none" stroke={GOLD} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      {/* Legs, behind the body. */}
      <path className="leg leg-l" d="M27 52 l-2 11 l-4.5 1.5" />
      <path className="leg leg-r" d="M37 52 l2 11 l4.5 1.5" />
      {/* In Tamil: a white veshti with a gold kasavu border. */}
      {tamil && (
        <g>
          <path d="M18.5 48 h27 l3 12.5 h-33 z" fill="#fffdf6" strokeWidth={1.6} />
          <path d="M16.4 58.2 h31.2" stroke="#d9a63a" strokeWidth={2.4} />
          <path d="M33 49 l-1.6 11" strokeWidth={1} />
        </g>
      )}
      <g className="body">
        {/* Arms: the right one waves, tips the hat, or holds up a date. */}
        {gesture !== 'bow' && <path d="M9 37 q-6 3 -6 9" />}
        {gesture !== 'bow' && <path className="arm-r" d={gesture === 'hat' ? 'M55 35 q6 -9 -9 -20' : holding ? 'M55 35 q5 -6 3 -15' : 'M55 35 q7 -3 8 -10'} />}
        {/* The camera. */}
        <path d="M12 24 h9 l4 -6 h14 l4 6 h9 a5 5 0 0 1 5 5 v18 a5 5 0 0 1 -5 5 H12 a5 5 0 0 1 -5 -5 V29 a5 5 0 0 1 5 -5 z" fill="var(--c-paper, #fff)" />
        {/* Flash bulb, top left, and a jasmine bud tucked in at top right. */}
        <path d="M14 24 v-4 h6 v4" fill="var(--c-paper, #fff)" />
        <g strokeWidth={1.4} fill="#fffdf6">
          <circle cx="46" cy="14" r="2.6" />
          <circle cx="50.5" cy="16.5" r="2.2" />
          <circle cx="44.5" cy="18.8" r="1.9" />
        </g>
        {/* Ruby angavastram across the shoulder, its end fluttering. */}
        <path d="M8.5 31 L55.5 43" stroke={RUBY} strokeWidth={3.2} />
        <path className="scarf" d="M55.5 43 q5 1 7.5 4.5 M55.5 43 q4 3.5 4.5 7.5" stroke={RUBY} strokeWidth={2.2} />
        {/* The lens: an eye. */}
        <circle cx="32" cy="36" r="10.5" fill="var(--c-paper, #fff)" />
        <circle cx="32" cy="36" r="7.2" strokeWidth={1.2} />
        <g style={{ transform: `translateY(${look * 2.2}px)`, transition: 'transform 0.3s ease' }}>
          <circle cx="32" cy="36" r="4.6" fill="#1b1416" stroke="none" />
          <circle cx="33.8" cy="34.2" r="1.4" fill="#fff" stroke="none" />
        </g>
        {/* Eyelid: blinks, or stays shut asleep. */}
        <ellipse className={asleep ? 'lid lid-shut' : 'lid'} cx="32" cy="36" rx="10.5" ry="10.5" fill="var(--c-paper, #fff)" />
        {asleep && <path d="M24.5 37 q7.5 4 15 0" strokeWidth={1.6} />}
        {/* A small smile under the lens, and rosy cheeks. */}
        <path d="M29 49 q3 1.8 6 0" strokeWidth={1.4} />
        <circle cx="17" cy="45" r="1.8" fill={RUBY} fillOpacity={0.35} stroke="none" />
        <circle cx="47" cy="45" r="1.8" fill={RUBY} fillOpacity={0.35} stroke="none" />
        {/* Hands together for vanakkam. */}
        {gesture === 'bow' && (
          <g>
            <path d="M8 38 q5 12 22 16.5" />
            <path d="M56 38 q-5 12 -22 16.5" />
            <path d="M29.5 56.5 l2.5 -7 l2.5 7" fill="var(--c-paper, #fff)" strokeWidth={1.6} />
          </g>
        )}
        {/* A top hat, tipped for English. */}
        {gesture === 'hat' && (
          <g className="m-hat" fill="#1b1416">
            <path d="M20 18 h24" strokeWidth={2.4} />
            <rect x="25" y="4" width="14" height="14" rx="1.5" />
            <path d="M25.5 14 h13" stroke={RUBY} strokeWidth={2.2} />
          </g>
        )}
        {/* At night: a little diya in the left hand. */}
        {lamp && gesture !== 'bow' && (
          <g>
            <path className="m-flame" d="M3 37 c2.2 2.8 2.2 5 0 7 c-2.2 -2 -2.2 -4.2 0 -7 z" fill="#ffb547" stroke="none" />
            <path d="M-3.5 45.5 q6.5 6 13 0 z" fill="#c4803a" strokeWidth={1.3} />
          </g>
        )}
      </g>
      {/* The flash going off. */}
      <AnimatePresence>
        {flash > 0 && (
          <motion.g
            key={flash}
            initial={{ opacity: 0, scale: 0.4 }}
            animate={{ opacity: [0, 1, 0], scale: [0.4, 1.15, 1.3] }}
            transition={{ duration: 0.55, ease: 'easeOut' }}
            style={{ transformOrigin: '17px 18px' }}
            strokeWidth={1.8}
            stroke="#e8c374"
          >
            <path d="M17 13 v-6 M11 15 l-4 -4 M23 15 l4 -4 M9 20 h-5" />
            <circle cx="17" cy="19" r="5" fill="#fff6d8" stroke="none" opacity={0.9} />
          </motion.g>
        )}
      </AnimatePresence>
      {asleep && (
        <g stroke="none" fill={GOLD} fontFamily="Cormorant Garamond, serif" fontStyle="italic">
          <text x="50" y="8" fontSize="10" className="zz">z</text>
          <text x="57" y="0" fontSize="8" className="zz zz-2">z</text>
        </g>
      )}
    </svg>
  )
}

export function Minnal({ pageY, start, end, xAt, marks, intro, wide }: {
  /** The pen tip in page coordinates, unclamped. */
  pageY: MotionValue<number>
  start: number
  end: number
  xAt: (y: number) => number
  marks: MinnalMark[]
  intro?: Bi
  wide: boolean
}) {
  const lang = useLang()
  const reduce = !!useReducedMotion()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const { dark } = useTheme()
  const wa = useStore(s => s.cms.studio.whatsapp).replace(/\D/g, '')
  const btn = useRef<HTMLButtonElement>(null)
  const [asleep, setAsleep] = useState(readHidden)
  const asleepRef = useRef(asleep)
  useEffect(() => { asleepRef.current = asleep }, [asleep])
  const [gesture, setGesture] = useState<Gesture>(null)
  const [dance, setDance] = useState(false)
  const [quiz, setQuiz] = useState<{ quiz: Quiz; y: number } | null>(null)
  const [quizLog, setQuizLog] = useState<QuizLog>(readQuizLog)
  const [held, setHeld] = useState<Handed | null>(() => (pathname.startsWith('/book') ? peekHanded() : null))
  const [flying, setFlying] = useState<{ label: string; from: DOMRect; to: { x: number; y: number } } | null>(null)
  const [say, setSay] = useState<{ text: Bi; n: number } | null>(null)
  const [menu, setMenu] = useState(false)
  const [flash, setFlash] = useState(0)
  const [wave, setWave] = useState(false)
  const [run, setRun] = useState(false)
  const [look, setLook] = useState(0)
  const sayTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const runTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const reached = useRef(-1)
  const count = useRef(0)

  const size = wide ? 56 : 40
  // Waits at the trailhead (just under the hero) until the guest scrolls down to it.
  const y = useTransform(pageY, v => Math.min(end, Math.max(start - 4, v)))
  const left = useTransform(y, v => Math.max(4, xAt(Math.min(end, Math.max(start, v))) - size / 2))
  const top = useTransform(y, v => v - size * 0.55)

  const speak = (text: Bi, ms = 5200) => {
    count.current += 1
    setSay({ text, n: count.current })
    clearTimeout(sayTimer.current)
    sayTimer.current = setTimeout(() => setSay(null), ms)
  }

  // Hello, once the page transition has opened and Minnal is on screen.
  const greeted = useRef(false)
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const id = setTimeout(() => setReady(true), entryDelay() * 1000 + 900)
    return () => clearTimeout(id)
  }, [])
  const [inView, setInView] = useState(false)
  const inViewNow = () => {
    const main = document.querySelector('main')
    if (!main) return false
    const at = main.getBoundingClientRect().top + y.get()
    return at > 60 && at < window.innerHeight - 60
  }
  useMotionValueEvent(pageY, 'change', () => { if (!inView && inViewNow()) setInView(true) })
  useEffect(() => { if (inViewNow()) setInView(true) }) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!intro || !ready || !inView || greeted.current || readHidden()) return
    greeted.current = true
    // Arriving at the booking form with a date in hand: say so, then hand it over.
    if (held) {
      clearHanded()
      speak(fill(MINNAL.here, { d: held.label }), 5200)
      const id = setTimeout(() => { setHeld(null); if (!reduce) setFlash(f => f + 1) }, 2600)
      return () => clearTimeout(id)
    }
    speak(intro, 6000)
    setWave(true)
    const id = setTimeout(() => setWave(false), 2100)
    return () => clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, inView])
  useEffect(() => () => { clearTimeout(sayTimer.current); clearTimeout(runTimer.current) }, [])

  // Running while the page scrolls, looking the way it goes.
  const { scrollY } = useScroll()
  const velocity = useVelocity(scrollY)
  useMotionValueEvent(velocity, 'change', v => {
    if (reduce || Math.abs(v) < 40) return
    setRun(true)
    setLook(v > 0 ? 1 : -1)
    clearTimeout(runTimer.current)
    runTimer.current = setTimeout(() => { setRun(false); setLook(0) }, 220)
  })

  // A flash and a tip at each sketch, the first time the guest gets there.
  useMotionValueEvent(y, 'change', v => {
    let i = reached.current
    while (i + 1 < marks.length && v >= marks[i + 1].y - 30) i++
    if (i === reached.current) return
    reached.current = i
    const m = marks[i]
    if (asleep) return
    if (!reduce) setFlash(f => f + 1)
    // A question instead of a tip, the first time this guest reaches it.
    if (m.quiz && !(m.quiz.q.en in quizLog)) {
      clearTimeout(sayTimer.current)
      setSay(null)
      setMenu(false)
      setQuiz({ quiz: m.quiz, y: m.y })
      return
    }
    setQuiz(null)
    if (m.say) speak(m.say)
  })

  const answer = (choice: 0 | 1) => {
    if (!quiz) return
    const q = quiz.quiz
    // A preference has no wrong answer: it is noted, and Minnal answers the choice made.
    const ok = q.pref ? true : choice === q.answer
    const log = { ...quizLog, [q.q.en]: ok }
    if (q.pref) savePref(q.q.en, q.options[choice].en)
    writeQuizLog(log)
    setQuizLog(log)
    setQuiz(null)
    speak(q.pref ? (choice === 0 ? q.right : q.wrong) : ok ? q.right : q.wrong, 4200)
    if (ok && !reduce) {
      setFlash(f => f + 1)
      setDance(true)
      setTimeout(() => setDance(false), 1350)
    }
    // Once every question on the page is answered, the score.
    const asked = marks.filter(m => m.quiz).map(m => m.quiz!.q.en)
    if (asked.length && asked.every(k => k in log)) {
      const n = asked.filter(k => log[k]).length
      const prefs = marks.some(m => m.quiz?.pref)
      setTimeout(() => speak(prefs ? MINNAL.prefDone : fill(n === asked.length ? MINNAL.quizAll : MINNAL.quizSome, { n, t: asked.length }), 5200), 4300)
    }
  }
  const stars = marks.filter(m => m.quiz && quizLog[m.quiz.q.en]).map(m => m.y)

  // Language: a bow for Tamil, a tipped hat for English.
  const prevLang = useRef(lang)
  useEffect(() => {
    if (prevLang.current === lang) return
    prevLang.current = lang
    if (asleep) return
    setGesture(lang === 'ta' ? 'bow' : 'hat')
    speak(lang === 'ta' ? MINNAL.vanakkam : MINNAL.hello, 3000)
    const id = setTimeout(() => setGesture(null), 1500)
    return () => clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang])

  // Day and night: the lamp comes out when the lights go off.
  const prevDark = useRef(dark)
  useEffect(() => {
    if (prevDark.current === dark) return
    prevDark.current = dark
    if (!asleep) speak(dark ? MINNAL.lampOn : MINNAL.lampOff, 3000)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dark])

  // Carrying a muhurtham date from the home page to the booking form.
  useEffect(() => setCarrier(c => {
    if (asleepRef.current || reduce) return false
    const r = btn.current?.getBoundingClientRect()
    if (!r || r.bottom < 0 || r.top > window.innerHeight) return false
    setMenu(false)
    setQuiz(null)
    setFlying({ label: c.label, from: c.from, to: { x: r.left + r.width * 0.8, y: r.top - r.height * 0.25 } })
    setTimeout(() => {
      setFlying(null)
      setHeld({ date: c.date, label: c.label })
      setFlash(f => f + 1)
      speak(fill(MINNAL.got, { d: c.label }), 2600)
    }, 620)
    setTimeout(() => {
      handOver({ date: c.date, label: c.label })
      navigate(`/book?date=${c.date}`)
    }, 1900)
    return true
  }), [reduce, navigate]) // eslint-disable-line react-hooks/exhaustive-deps

  const toggleSleep = () => {
    const next = !asleep
    setAsleep(next)
    writeHidden(next)
    setMenu(false)
    speak(next ? MINNAL.hidden : MINNAL.back, 3200)
  }

  const bubble = 'bg-[#1a1a1d]/95 backdrop-blur-md rounded-2xl border border-[#b98a2f]/40 text-white shadow-[0_18px_40px_-18px_rgba(0,0,0,0.7)]'
  const glow = size * 2.6
  return (
    <>
    {/* Gold stars drawn on the trail for right answers in the quiz. */}
    {stars.map(sy => (
      <svg key={sy} aria-hidden="true" viewBox="0 0 24 24" className="pointer-events-none absolute z-[5] print:hidden" style={{ left: xAt(sy) + (wide ? 76 : 50), top: sy - 30, width: wide ? 26 : 20, height: wide ? 26 : 20 }}>
        <motion.path
          d="M12 2.5 l2.6 6.2 l6.6 .6 l-5 4.4 l1.5 6.5 L12 16.8 l-5.7 3.4 l1.5 -6.5 l-5 -4.4 l6.6 -.6 z"
          fill="none" stroke={GOLD} strokeWidth={1.6} strokeLinejoin="round"
          initial={reduce ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.9, ease: 'easeInOut' }}
        />
      </svg>
    ))}
    {/* The date in flight, from its card to Minnal's hand (outside the moving layer). */}
    {flying && createPortal(
      <motion.span
        aria-hidden="true"
        className="minnal-ticket pointer-events-none fixed left-0 top-0 z-[60]"
        initial={{ x: flying.from.left + flying.from.width / 2 - 30, y: flying.from.top + flying.from.height / 2 - 14, scale: 1.5, rotate: 0 }}
        animate={{ x: flying.to.x - 30, y: flying.to.y - 14, scale: 1, rotate: -8 }}
        transition={{ duration: 0.6, ease: EASE }}
      >
        {flying.label}
      </motion.span>,
      document.body,
    )}
    <motion.div className="pointer-events-none absolute left-0 top-0 z-[6] print:hidden" style={{ x: left, y: top }}>
      {dark && !asleep && (
        <span aria-hidden="true" className="minnal-glow pointer-events-none absolute rounded-full" style={{ left: size * 0.05 - glow / 2, top: size * 0.68 - glow / 2, width: glow, height: glow }} />
      )}
      <AnimatePresence>
        {held && (
          <motion.span
            key="ticket"
            aria-hidden="true"
            className="minnal-ticket pointer-events-none absolute z-[1]"
            style={{ left: size * 0.62, top: -size * 0.42 }}
            initial={{ opacity: 0, scale: 0.7 }}
            animate={{ opacity: 1, scale: 1, rotate: -8 }}
            exit={{ opacity: 0, y: 14, scale: 0.7 }}
            transition={{ duration: 0.3 }}
          >
            {held.label}
          </motion.span>
        )}
      </AnimatePresence>
      <button
        ref={btn}
        type="button"
        onClick={() => (asleep ? toggleSleep() : setMenu(m => !m))}
        aria-label={asleep ? MINNAL.wake[lang] : MINNAL.open[lang]}
        aria-expanded={asleep ? undefined : menu}
        className={`minnal pointer-events-auto relative block cursor-pointer rounded-full outline-offset-4 ${run ? 'run' : ''} ${wave ? 'wave' : ''} ${asleep ? 'asleep' : ''} ${gesture ?? ''} ${dance ? 'dance' : ''}`}
        style={{ width: size, height: size * 1.125, transform: asleep ? 'scale(0.72) rotate(-8deg)' : undefined, transition: 'transform 0.4s ease' }}
      >
        <Figure look={look} flash={flash} asleep={asleep} tamil={lang === 'ta'} lamp={dark} gesture={asleep ? null : gesture} holding={!!held} />
      </button>

      <AnimatePresence mode="wait">
        {menu && !asleep ? (
          <motion.div
            key="menu"
            initial={{ opacity: 0, x: -6, scale: 0.96 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: -6, scale: 0.96 }}
            transition={{ duration: 0.25, ease: EASE }}
            className={`pointer-events-auto absolute top-0 w-max max-w-[min(15rem,calc(100vw-5rem))] p-1.5 ${bubble}`}
            style={{ left: size + 6 }}
          >
            <p className="px-2.5 pb-1 pt-1.5 font-display text-[15px] italic text-[#e8c374]">{MINNAL.name[lang]}</p>
            <Link to="/book" onClick={() => setMenu(false)} className="block rounded-xl px-2.5 py-2 text-[13.5px] font-medium hover:bg-white/10">{MINNAL.book[lang]}</Link>
            <a href={`https://wa.me/${wa}`} target="_blank" rel="noopener" onClick={() => setMenu(false)} className="block rounded-xl px-2.5 py-2 text-[13.5px] font-medium hover:bg-white/10">{MINNAL.whatsapp[lang]}</a>
            <button type="button" onClick={toggleSleep} className="block w-full cursor-pointer rounded-xl px-2.5 py-2 text-left text-[13px] text-white/60 hover:bg-white/10">{MINNAL.hide[lang]}</button>
          </motion.div>
        ) : quiz && !asleep ? (
          <motion.div
            key="quiz"
            role="group"
            aria-label={quiz.quiz.q[lang]}
            initial={{ opacity: 0, x: -6, scale: 0.96 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.97 }}
            transition={{ duration: 0.3, ease: EASE }}
            className={`pointer-events-auto absolute top-0 w-max max-w-[min(16.5rem,calc(100vw-5rem))] px-3.5 pb-3 pt-2.5 ${bubble}`}
            style={{ left: size + 6 }}
          >
            <span aria-hidden="true" className="absolute -left-[5px] top-3.5 h-2.5 w-2.5 rotate-45 border-b border-l border-[#b98a2f]/40 bg-[#1a1a1d]" />
            <div className="flex items-start gap-2">
              <p className="text-[13px] leading-snug md:text-[13.5px]">{quiz.quiz.q[lang]}</p>
              <button type="button" onClick={() => setQuiz(null)} aria-label={MINNAL.close[lang]} className="-mr-1.5 -mt-0.5 cursor-pointer rounded-full px-1.5 text-[16px] leading-none text-white/45 hover:text-white">×</button>
            </div>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {quiz.quiz.options.map((o, i) => (
                <button key={o.en} type="button" onClick={() => answer(i as 0 | 1)} className="cursor-pointer rounded-full border border-[#b98a2f]/55 px-3 py-1.5 text-[12.5px] font-medium text-[#e8c374] transition hover:bg-white/10 active:scale-[0.97]">
                  {o[lang]}
                </button>
              ))}
            </div>
          </motion.div>
        ) : say ? (
          <motion.p
            key={say.n}
            role="status"
            initial={{ opacity: 0, x: -6, scale: 0.96 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.97 }}
            transition={{ duration: 0.3, ease: EASE }}
            onClick={() => setSay(null)}
            className={`pointer-events-auto absolute top-1 w-max max-w-[min(15.5rem,calc(100vw-5rem))] px-3.5 py-2.5 text-[13px] leading-snug md:text-[13.5px] ${bubble}`}
            style={{ left: size + 6 }}
          >
            {/* The bubble's tail, pointing back at Minnal. */}
            <span aria-hidden="true" className="absolute -left-[5px] top-3.5 h-2.5 w-2.5 rotate-45 border-b border-l border-[#b98a2f]/40 bg-[#1a1a1d]" />
            {say.text[lang]}
          </motion.p>
        ) : null}
      </AnimatePresence>
    </motion.div>
    </>
  )
}
