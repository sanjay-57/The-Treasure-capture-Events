import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { AnimatePresence, motion, useMotionValueEvent, useReducedMotion, useScroll, useTransform } from 'motion/react'
import { Icon } from '../../../components/Icon'
import { Qr } from '../../../components/Qr'
import { LangToggle } from '../../../components/layout/Nav'
import type { Lang } from '../../../lib/i18n'
import { dateParts, directionsUrl, rsvpUrl, timeLabel, type Invite } from '../../../lib/invite'
import { FortuneCookie, MapSheet, Sheet, labels } from '../Invite'
import { ensureFonts, textureUrl } from '../themes'
import { Cluster, Invocation, RoseWindow, Rule, StarRosette } from './motifs'
import { Opener } from './openers'
import { Ambient, Couple, Events, Finale, Hero, People, Rsvp, SaveTheDate, ScrollRoot, Venue, Welcome, Wishes } from './sections'
import { BLUE, BLUSH, Flower, NoFlowers, PEACH, Posy } from './bloom'
import { Scene } from './scenes'
import { RagaMusic } from './music'
import { BirthdayCard, BirthdayHero, BirthdayNote, BirthdayOpener, BirthdayThumb, birthdayVenueArt } from './birthday'
import { sheetStyle, shade, storyFonts, storyTheme, type StoryTheme } from './theme'

/*
 * One invite, two layouts. `story`: the opener, then the scrolling page.
 * `card`: the single still card, paper-craft blooms round the edges, the
 * guest's actions under it; with `still` it is the PNG (directions QR in place
 * of the buttons, no motion). `size` fixes the stage (builder preview, PNG);
 * without it the stage fills the screen, phone-width on wide screens.
 */

const chrome = {
  replay: { en: 'Replay', ta: 'மீண்டும்' },
  sample: { en: 'Sample invite', ta: 'மாதிரி அழைப்பிதழ்' },
  request: { en: 'We request the pleasure of your presence at the wedding celebration of', ta: 'இருவீட்டார் ஆசியுடன் நடைபெறும் திருமண விழாவிற்கு அன்புடன் அழைக்கிறோம்' },
  muhurtham: { en: 'Muhurtham', ta: 'முகூர்த்தம்' },
  directions: { en: 'Directions', ta: 'வழி' },
  rsvp: { en: 'RSVP', ta: 'வருகை' },
  map: { en: 'Map', ta: 'வரைபடம்' },
  share: { en: 'Share', ta: 'பகிர்' },
  scan: { en: 'Scan for directions', ta: 'வழிக்கு ஸ்கேன் செய்யவும்' },
  music: { en: 'Music', ta: 'இசை' },
}

export interface StoryProps {
  invite: Invite
  lang: Lang
  sample?: boolean
  size?: { w: number; h: number }
  still?: boolean
  art?: string
  share?: ReactNode
  onReady?: () => void
}

/** The couple can turn the flowers off; every bloom, posy and lotus below reads it from context. */
export function StoryInvite(props: StoryProps) {
  return (
    <NoFlowers.Provider value={props.invite.flowers === false}>
      <StoryPage {...props} />
    </NoFlowers.Provider>
  )
}

function StoryPage({ invite, lang, sample = false, size, still = false, art, share, onReady }: StoryProps) {
  const th = storyTheme(invite.theme, invite.colourway, invite.flowers !== false)
  const reduce = !!useReducedMotion()
  const card = still || invite.layout === 'card'
  const [opened, setOpened] = useState(card || reduce)
  // The page starts playing on the tap, so the names write themselves in behind the opening doors.
  const [started, setStarted] = useState(card || reduce)
  const [round, setRound] = useState(0)
  const [sheet, setSheet] = useState<'map' | 'cookie' | 'share' | null>(null)
  const [dock, setDock] = useState(false)
  const [chapter, setChapter] = useState(0)
  const scroller = useRef<HTMLDivElement>(null)
  const { scrollY, scrollYProgress } = useScroll({ container: scroller })
  // Church and mosque designs: their emblem turns slowly behind the page as the guest scrolls.
  const spin = useTransform(scrollYProgress, [0, 1], [0, reduce ? 0 : 150])
  const photos = card ? [] : th.chapters ?? []
  useMotionValueEvent(scrollY, 'change', y => {
    const el = scroller.current
    setDock(y > (el?.clientHeight ?? 600) * 0.7)
    if (photos.length > 1 && el) setChapter(Math.min(photos.length - 1, Math.floor((y / Math.max(1, el.scrollHeight - el.clientHeight)) * photos.length)))
  })
  const t = labels(lang)
  const s = sheetStyle(th)
  // Music: a raga made in the browser. Scene designs start it on the opening tap; never in the builder's preview.
  const music = useRef<RagaMusic | null>(null)
  const [playing, setPlaying] = useState(false)
  useEffect(() => () => music.current?.dispose(), [])
  const toggleMusic = () => {
    // Birthdays play "Happy Birthday" on a music box; the elders' Manivizha keeps the raga.
    const m = (music.current ??= new RagaMusic(th.birthday && th.birthday !== 'manivizha' ? 'birthday' : 'raga'))
    if (m.playing) m.stop()
    else m.start()
    setPlaying(m.playing)
  }
  const onStart = () => {
    setStarted(true)
    if ((th.scene || th.watercolor || th.birthday) && !size && !music.current?.playing) toggleMusic()
  }

  useEffect(() => {
    let live = true
    const fonts = storyFonts(th)
    if (invite.tradition === 'muslim') fonts.push('Amiri')
    void ensureFonts(fonts).then(() => live && onReady?.())
    return () => { live = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [invite.theme, invite.tradition])

  // The builder swaps layouts and designs in place; start each one closed again.
  useEffect(() => {
    setOpened(card || reduce)
    setStarted(card || reduce)
    setChapter(0)
    scroller.current?.scrollTo({ top: 0 })
  }, [invite.theme, card, reduce])

  const replay = () => {
    scroller.current?.scrollTo({ top: 0 })
    setOpened(false)
    setStarted(false)
    setRound(r => r + 1)
  }

  const rootStyle: CSSProperties = size ? { width: size.w, height: size.h } : { width: '100%', height: '100svh' }
  const stageW = size ? '100%' : card ? 'min(100vw, 56.25svh)' : 'min(100vw, 480px)'
  const rsvp = rsvpUrl(invite, lang)

  return (
    <div className="relative isolate overflow-hidden" style={{ ...rootStyle, background: th.dark ? '#0b0806' : shade(th.shell[1], -0.55) }}>
      {!size && <div className="absolute inset-0 opacity-60" style={{ background: th.bg, filter: 'blur(40px) saturate(1.2)' }} />}
      {/* On a wide screen Watercolour Bloom's paper and washes carry on either side of the phone-width page. */}
      {!size && th.watercolor && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true" style={{ background: th.bg }}>
          <Flower wash={BLUE} seed={14} lite className="absolute -left-[8vw] top-[6vh] w-[46vw] max-w-[720px] opacity-70" />
          <Flower wash={BLUSH} seed={9} lite className="absolute -right-[10vw] bottom-[-8vh] w-[48vw] max-w-[760px] opacity-60" />
          <Posy seed={4} lite className="absolute bottom-0 left-[4vw] w-[22vw] max-w-[340px] opacity-80" />
          <div className="absolute inset-0 bg-[rgba(43,62,68,0.12)]" />
        </div>
      )}
      <div
        className="absolute inset-y-0 left-1/2 -translate-x-1/2 overflow-hidden"
        style={{ width: stageW, containerType: 'size', background: th.bg, color: th.ink, boxShadow: size ? undefined : '0 0 80px rgba(0,0,0,0.5)' }}
      >
        {/* Landmark: the photo stays put behind the scroller; darker at the top and foot where small words sit on it. */}
        {th.backdrop && (
          <>
            <img src={th.backdrop} alt="" crossOrigin="anonymous" className="absolute inset-0 h-full w-full object-cover" />
            {/* The later chapters load once the invite is open and fade in over the first. */}
            {opened && photos.slice(1).map((c, i) => (
              <img key={c.photo} src={c.photo} alt="" className="absolute inset-0 h-full w-full object-cover transition-opacity duration-1000 ease-out" style={{ opacity: chapter >= i + 1 ? 1 : 0 }} />
            ))}
            <div className="absolute inset-0" style={{ background: 'linear-gradient(180deg, rgba(12,8,5,0.72) 0%, rgba(12,8,5,0.34) 26%, rgba(12,8,5,0.34) 66%, rgba(12,8,5,0.88) 100%)' }} />
          </>
        )}
        {th.crown && opened && !card && (
          <motion.div className="pointer-events-none absolute inset-0 flex items-center justify-center" aria-hidden="true" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1.6 }}>
            <motion.div style={{ rotate: spin, opacity: th.crown === 'rose' ? 0.09 : 0.14 }}>
              {th.crown === 'rose'
                ? <RoseWindow glass={th.glass ?? [th.accent]} size="150cqw" />
                : <StarRosette color={th.accent} size="150cqw" />}
            </motion.div>
          </motion.div>
        )}
        <div
          ref={scroller}
          data-lenis-prevent
          className={`absolute inset-0 ${opened && !card ? 'overflow-y-auto overscroll-contain' : 'overflow-hidden'}`}
          style={{ fontSize: 'clamp(13px, 4cqw, 18px)', scrollbarWidth: 'none' }}
        >
          <ScrollRoot.Provider value={scroller}>
            {card ? (
              <Card th={th} invite={invite} lang={lang} still={still} />
            ) : (
              <div key={round}>
                {th.birthday ? <BirthdayHero th={th} invite={invite} lang={lang} play={started} /> : <Hero th={th} invite={invite} lang={lang} play={started} />}
                {opened && (
                  <>
                    {th.birthday ? (
                      <BirthdayNote th={th} invite={invite} lang={lang} />
                    ) : (
                      <>
                        {th.scene && <Welcome th={th} invite={invite} lang={lang} />}
                        <People th={th} invite={invite} lang={lang} art={art} />
                        <Couple th={th} invite={invite} lang={lang} art={art} />
                      </>
                    )}
                    <SaveTheDate th={th} invite={invite} lang={lang} still={still} />
                    {th.band ? (
                      <div style={{ background: th.band.bg }}>
                        <Events th={{ ...th, ...th.band, dark: true }} invite={invite} lang={lang} />
                      </div>
                    ) : (
                      <Events th={th} invite={invite} lang={lang} />
                    )}
                    <Venue th={th} invite={invite} lang={lang} onMap={() => setSheet('map')} art={birthdayVenueArt(th)} />
                    <Rsvp th={th} invite={invite} lang={lang} />
                    <Wishes th={th} invite={invite} lang={lang} />
                    <Finale th={th} invite={invite} lang={lang} onShare={share ? () => setSheet('share') : undefined} onFortune={() => setSheet('cookie')} />
                  </>
                )}
              </div>
            )}
          </ScrollRoot.Provider>
        </div>

        {!still && opened && !reduce && <Ambient th={th} />}

        {/* Card layout: the guest's actions under the card. */}
        {card && !still && (
          <div className="absolute inset-x-0 bottom-[2.2cqh] z-30 flex justify-center gap-[2cqw] px-[4cqw]">
            {[
              { k: 'directions', icon: 'mapPin' as const, href: directionsUrl(invite) },
              ...(rsvp ? [{ k: 'rsvp', icon: 'whatsapp' as const, href: rsvp }] : []),
              { k: 'map', icon: 'grid' as const, on: () => setSheet('map') },
              ...(share ? [{ k: 'share', icon: 'share' as const, on: () => setSheet('share') }] : []),
            ].map(b => {
              const body = <><Icon name={b.icon} size={15} /><span>{chrome[b.k as keyof typeof chrome][lang]}</span></>
              const cls = 'flex h-[9.5cqw] max-h-11 items-center gap-1.5 rounded-full px-[3.6cqw] text-[clamp(11px,3.2cqw,13px)] font-semibold shadow-lg backdrop-blur-md cursor-pointer'
              const st = { background: b.k === 'directions' ? th.accent : th.dark ? 'rgba(0,0,0,0.45)' : 'rgba(255,255,255,0.8)', color: b.k === 'directions' ? th.onAccent : th.ink }
              return 'href' in b
                ? <a key={b.k} href={b.href} target="_blank" rel="noreferrer" className={cls} style={st}>{body}</a>
                : <button key={b.k} type="button" onClick={b.on} className={cls} style={st}>{body}</button>
            })}
          </div>
        )}

        {!card && !still && !size && opened && (
          <button type="button" onClick={toggleMusic} aria-pressed={playing} aria-label={chrome.music[lang]}
            className="absolute bottom-[2.4cqh] left-3 z-30 flex h-10 w-10 items-center justify-center rounded-full shadow-lg backdrop-blur-md cursor-pointer"
            style={{ background: th.dark ? 'rgba(10,6,4,0.6)' : 'rgba(255,255,255,0.8)', border: `1px solid ${th.line}`, color: th.dark ? th.ink : th.accent }}>
            <Icon name="volume" size={17} />
            {!playing && <span className="absolute h-[2px] w-6 rotate-45 rounded-full" style={{ background: 'currentColor' }} />}
            {playing && <span className="st-glow absolute inset-0 rounded-full" style={{ boxShadow: `0 0 0 2px ${th.accent}55` }} />}
          </button>
        )}

        {/* Story: a slim dock once the guest scrolls past the names. */}
        {!card && !still && (
          <AnimatePresence>
            {opened && dock && (
              <motion.div
                className="absolute bottom-[2.4cqh] left-1/2 z-30 flex -translate-x-1/2 items-center gap-1 rounded-full p-1 shadow-xl backdrop-blur-md"
                style={{ background: th.dark ? 'rgba(10,6,4,0.6)' : 'rgba(255,255,255,0.78)', border: `1px solid ${th.line}` }}
                initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 20 }}
              >
                <a href={directionsUrl(invite)} target="_blank" rel="noreferrer" className="flex h-10 items-center gap-1.5 rounded-full px-4 text-[12.5px] font-semibold" style={{ background: th.accent, color: th.onAccent }}>
                  <Icon name="mapPin" size={15} />{chrome.directions[lang]}
                </a>
                {rsvp && <a href={rsvp} target="_blank" rel="noreferrer" aria-label={chrome.rsvp[lang]} className="flex h-10 w-10 items-center justify-center rounded-full" style={{ color: th.ink }}><Icon name="whatsapp" size={17} /></a>}
                {share && <button type="button" onClick={() => setSheet('share')} aria-label={chrome.share[lang]} className="flex h-10 w-10 items-center justify-center rounded-full cursor-pointer" style={{ color: th.ink }}><Icon name="share" size={17} /></button>}
              </motion.div>
            )}
          </AnimatePresence>
        )}

        {!card && (
          <AnimatePresence>
            {!opened && (th.birthday
              ? <BirthdayOpener key={round} th={th} invite={invite} lang={lang} onStart={onStart} onOpened={() => setOpened(true)} />
              : <Opener key={round} th={th} invite={invite} lang={lang} onStart={onStart} onOpened={() => setOpened(true)} />)}
          </AnimatePresence>
        )}

        {/* Chrome. */}
        {!still && (
          <header className="absolute inset-x-0 top-0 z-50 flex items-center justify-between px-3 pt-[calc(env(safe-area-inset-top)+10px)]">
            <div className="flex items-center gap-2">
              {sample && <span className="rounded-full border border-white/25 bg-black/45 px-3 py-1 text-[10.5px] uppercase tracking-[0.18em] text-white/85 backdrop-blur-md">{chrome.sample[lang]}</span>}
              {opened && photos.length > 1 && (
                <span className="rounded-full border border-white/25 bg-black/45 px-3 py-1 text-[10.5px] uppercase tracking-[0.18em] text-white/85 backdrop-blur-md">
                  <span className="tabular-nums">{chapter + 1}/{photos.length}</span> · {photos[chapter].label[lang]}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              {!card && opened && !reduce && (
                <button type="button" onClick={replay} className="flex h-8 items-center gap-1.5 rounded-full border border-white/25 bg-black/45 px-3 text-[11.5px] text-white/90 backdrop-blur-md cursor-pointer">
                  <Icon name="refresh" size={13} />{chrome.replay[lang]}
                </button>
              )}
              {/* A dark glass under the toggle so it reads over light paper and painted skies alike. */}
              {!size && <LangToggle dark className="border border-white/20 !bg-black/45 backdrop-blur-md" />}
            </div>
          </header>
        )}

        <AnimatePresence>
          {sheet === 'map' && <Sheet s={s} label={t.map} t={t} onClose={() => setSheet(null)}><MapSheet invite={invite} s={s} t={t} lang={lang} /></Sheet>}
          {sheet === 'cookie' && <Sheet s={s} label={t.cookie} t={t} onClose={() => setSheet(null)}><FortuneCookie labels={t} lang={lang} s={s} /></Sheet>}
          {sheet === 'share' && share && <Sheet s={s} label={t.share} t={t} onClose={() => setSheet(null)}>{share}</Sheet>}
        </AnimatePresence>
      </div>
    </div>
  )
}

// ─── The still card ─────────────────────────────────────────────────────────

/** The single card: paper panel, blooms bursting over its corners, the whole invitation on one face. */
function Card({ th, invite, lang, still }: { th: StoryTheme; invite: Invite; lang: Lang; still: boolean }) {
  const p = dateParts(invite.date, lang)
  const live = !still
  const names = invite[lang]
  // Dark designs get a deep panel so their light ink reads; a light design wearing a deep colourway has a pale shell, so it is taken much further down.
  const deep = /^#[0-9a-f]{6}$/i.test(th.shell[1]) && Math.max(...[1, 3, 5].map(i => parseInt(th.shell[1].slice(i, i + 2), 16))) < 110
  const paper = th.dark ? shade(th.shell[1], deep ? -0.2 : -0.78) : th.paper.startsWith('rgba') ? '#fffaf2' : th.paper
  const enter = (delay: number) => live ? { initial: { opacity: 0, y: 10 }, animate: { opacity: 1, y: 0 }, transition: { delay, duration: 0.9 } } : {}
  const name = (n: string, delay: number) => (
    <motion.p {...enter(delay)} className={live ? 'st-foil leading-[1.12]' : 'leading-[1.12]'}
      style={{
        fontFamily: `${th.script}, ${th.ta}, cursive`, fontSize: 'min(12.5cqw, 7.4cqh)', color: th.accent,
        ...(live ? { backgroundImage: `linear-gradient(100deg, ${th.accent}, ${shade(th.accent, 0.45)} 30%, ${th.accent} 50%, ${shade(th.accent, -0.2)})`, backgroundSize: '220% 100%', WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' } : {}),
      }}>
      {n}
    </motion.p>
  )
  if (th.birthday) return <BirthdayCard th={th} invite={invite} lang={lang} still={still} />
  if (th.scene) return <SceneCard th={th} invite={invite} lang={lang} still={still} />
  if (th.watercolor) return <BloomCard th={th} invite={invite} lang={lang} still={still} />
  return (
    <div className="relative h-[100cqh] w-full overflow-hidden" style={{ fontSize: 'min(3.7cqw, 2.1cqh)' }}>
      {th.art.frame && <img src={th.art.frame} alt="" className="absolute inset-0 h-full w-full object-cover" />}
      {!th.art.frame && (
        <div
          className="absolute inset-[5cqw_6cqw_13cqh] rounded-[3cqw]"
          style={{ background: `url("${textureUrl('paper')}"), ${paper}`, boxShadow: `0 24px 60px -20px rgba(0,0,0,0.55), inset 0 0 0 1.6cqw ${paper}, inset 0 0 0 calc(1.6cqw + 1.5px) ${th.trim}, inset 0 0 0 calc(2.4cqw + 1.5px) ${paper}, inset 0 0 0 calc(2.4cqw + 2.5px) ${th.trim}88` }}
        />
      )}
      {!th.art.frame && (
        <>
          <Cluster th={th} size="58cqw" corner="tl" seed={2} live={live} />
          <Cluster th={th} size="58cqw" corner="br" seed={7} live={live} delay={0.3} style={{ bottom: '9cqh' }} />
          <Cluster th={th} size="28cqw" corner="tr" seed={11} live={live} delay={0.6} />
          <Cluster th={th} size="28cqw" corner="bl" seed={4} live={live} delay={0.8} style={{ bottom: '9cqh' }} />
        </>
      )}
      <div className="absolute inset-[11cqw_14cqw_18cqh] flex flex-col items-center justify-center text-center" style={{ color: th.ink }}>
        <motion.div {...enter(0.2)} className="mb-[0.9em]">
          <Invocation tradition={invite.tradition} lang={lang} color={th.accent} muted={th.muted} serif={th.serif} />
        </motion.div>
        <motion.p {...enter(0.35)} className="mb-[0.8em] max-w-[20em] text-[0.82em] leading-snug" style={{ color: th.muted, fontFamily: lang === 'ta' ? undefined : `${th.serif}, serif` }}>
          {chrome.request[lang]}
        </motion.p>
        {name(names[0], 0.5)}
        <motion.p {...enter(0.7)} style={{ fontFamily: `${th.script}, cursive`, fontSize: '1.8em', color: th.ink }}>&amp;</motion.p>
        {name(names[1], 0.85)}
        {invite.parents?.[lang] && <motion.p {...enter(1)} className="mt-[0.6em] max-w-[20em] text-[0.78em] leading-snug" style={{ color: th.muted }}>{invite.parents[lang]}</motion.p>}
        <motion.div {...enter(1.15)} className="mt-[0.9em] flex flex-col items-center gap-[0.35em]">
          <Rule color={th.accent} width="7em" />
          <p className="text-[0.92em] uppercase tracking-[0.2em]" style={{ fontFamily: `${th.serif}, serif` }}>{p.weekday}</p>
          <p className="text-[1.05em] uppercase tracking-[0.16em]" style={{ fontFamily: `${th.serif}, serif`, color: th.accent }}>{p.day} {p.month} {p.year}</p>
          {invite.time && <p className="text-[0.8em]">{chrome.muhurtham[lang]} · {timeLabel(invite.time, lang)}</p>}
          <p className="mt-[0.3em] text-[0.92em] font-semibold" style={{ fontFamily: `${th.serif}, serif` }}>{invite.venue}</p>
          {invite.address && <p className="max-w-[20em] text-[0.74em] leading-snug" style={{ color: th.muted }}>{invite.address}</p>}
        </motion.div>
      </div>
      {still && (
        <div className="absolute inset-x-0 bottom-[2.5cqh] flex items-center justify-center gap-3">
          <Qr text={directionsUrl(invite)} size={70} color="#1c1208" background="#ffffff" label={chrome.scan[lang]} className="rounded-md bg-white p-1" />
          <p className="max-w-[9em] text-[11px] leading-snug" style={{ color: th.dark ? '#f3e6cf' : th.ink }}>{chrome.scan[lang]}</p>
        </div>
      )}
    </div>
  )
}

/** The single card of a scene design: the painting, the names in its sky, the day on a paper plaque over the water. */
function SceneCard({ th, invite, lang, still }: { th: StoryTheme; invite: Invite; lang: Lang; still: boolean }) {
  const p = dateParts(invite.date, lang)
  const live = !still
  const names = invite[lang]
  const enter = (delay: number) => live ? { initial: { opacity: 0, y: 10 }, animate: { opacity: 1, y: 0 }, transition: { delay, duration: 0.9 } } : {}
  const plaque = th.dark ? 'rgba(14,16,40,0.82)' : 'rgba(255,250,242,0.9)'
  const name = (n: string, delay: number) => (
    <motion.p {...enter(delay)} className="leading-[1.1]" style={{ fontFamily: `${th.script}, ${th.ta}, cursive`, fontSize: `min(${13 * (th.nameScale ?? 1)}cqw, ${7.6 * (th.nameScale ?? 1)}cqh)`, color: th.accent, textShadow: th.dark ? '0 2px 12px rgba(0,0,0,0.5)' : '0 1px 0 rgba(255,255,255,0.6)' }}>{n}</motion.p>
  )
  return (
    <div className="relative h-[100cqh] w-full overflow-hidden" style={{ fontSize: 'min(3.7cqw, 2.1cqh)' }}>
      <Scene kind={th.scene!} lite={still} className="absolute inset-0 h-full w-full" />
      {!th.dark && <div className="absolute inset-x-0 top-0 h-[44cqh]" style={{ background: 'radial-gradient(70% 60% at 50% 40%, rgba(255,252,244,0.7), rgba(255,252,244,0))' }} />}
      <div className="absolute inset-x-[6cqw] top-[7cqh] flex flex-col items-center text-center">
        <motion.p {...enter(0.2)} className="mb-[0.6em] text-[0.78em] font-semibold uppercase tracking-[0.3em]" style={{ fontFamily: `${th.serif}, serif`, color: th.accent }}>{p.weekday} · {p.day} {p.month} {p.year}</motion.p>
        {name(names[0], 0.4)}
        <motion.p {...enter(0.6)} className="text-[1.5em] italic" style={{ fontFamily: 'Cormorant Garamond, serif', color: th.dark ? th.trim : th.muted }}>{lang === 'ta' ? '&' : 'weds'}</motion.p>
        {name(names[1], 0.75)}
      </div>
      <motion.div {...enter(1)} className={`absolute inset-x-[9cqw] ${still ? 'bottom-[14cqh]' : 'bottom-[12cqh]'} rounded-[2.4cqw] px-[4cqw] py-[2.4cqh] text-center backdrop-blur-sm`}
        style={{ background: plaque, color: th.ink, boxShadow: `inset 0 0 0 1.5px ${th.trim}, inset 0 0 0 4px ${plaque}, inset 0 0 0 5px ${th.trim}88, 0 18px 40px -16px rgba(0,0,0,0.5)` }}>
        {invite.parents?.[lang] && <p className="mb-[0.4em] text-[0.74em] leading-snug" style={{ color: th.muted }}>{invite.parents[lang]}</p>}
        <p className="text-[0.95em] uppercase tracking-[0.16em]" style={{ fontFamily: `${th.serif}, serif`, color: th.accent }}>{chrome.muhurtham[lang]}{invite.time ? ` · ${timeLabel(invite.time, lang)}` : ''}</p>
        <p className="mt-[0.25em] text-[0.95em] font-semibold" style={{ fontFamily: `${th.serif}, serif` }}>{invite.venue}</p>
        {invite.address && <p className="text-[0.74em] leading-snug" style={{ color: th.muted }}>{invite.address}</p>}
      </motion.div>
      {still && (
        <div className="absolute inset-x-0 bottom-[2.5cqh] flex items-center justify-center gap-3">
          <Qr text={directionsUrl(invite)} size={70} color="#1c1208" background="#ffffff" label={chrome.scan[lang]} className="rounded-md bg-white p-1" />
          <p className="max-w-[9em] text-[11px] font-semibold leading-snug text-white" style={{ textShadow: '0 1px 4px rgba(0,0,0,0.7)' }}>{chrome.scan[lang]}</p>
        </div>
      )}
    </div>
  )
}

/** The single card of Watercolour Bloom: washes bleeding in from the corners, the whole invitation in the clearing. */
function BloomCard({ th, invite, lang, still }: { th: StoryTheme; invite: Invite; lang: Lang; still: boolean }) {
  const p = dateParts(invite.date, lang)
  const live = !still
  const names = invite[lang]
  const enter = (delay: number) => live ? { initial: { opacity: 0, y: 10 }, animate: { opacity: 1, y: 0 }, transition: { delay, duration: 0.9 } } : {}
  const bloom = (delay: number) => live ? { initial: { opacity: 0, scale: 0.6, rotate: -14 }, animate: { opacity: 1, scale: 1, rotate: 0 }, transition: { delay, duration: 2, ease: [0.22, 1, 0.36, 1] as const } } : {}
  const name = (n: string, delay: number) => (
    <motion.p {...enter(delay)} className="leading-[1.1]" style={{ fontFamily: `${th.script}, ${th.ta}, cursive`, fontSize: 'min(14cqw, 8cqh)', color: th.accent, textShadow: '0 1px 0 rgba(255,255,255,0.7)' }}>{n}</motion.p>
  )
  return (
    <div className="relative h-[100cqh] w-full overflow-hidden" style={{ fontSize: 'min(3.7cqw, 2.1cqh)', background: th.bg }}>
      <motion.div {...bloom(0)} className="absolute -right-[34cqw] -top-[12cqh] w-[90cqw]"><Flower wash={BLUE} seed={3} lite={still} className="w-full" /></motion.div>
      <motion.div {...bloom(0.3)} className="absolute -left-[36cqw] top-[40cqh] w-[66cqw]"><Flower wash={BLUE} seed={8} petals={6} lite={still} className="w-full" /></motion.div>
      <motion.div {...bloom(0.5)} className="absolute -right-[14cqw] bottom-[14cqh] w-[44cqw]"><Flower wash={BLUSH} seed={5} lite={still} className="w-full" /></motion.div>
      <motion.div {...bloom(0.7)} className={`absolute -left-[6cqw] w-[60cqw] ${still ? 'bottom-[9cqh]' : '-bottom-[2cqh]'}`}><Posy seed={2} lite={still} className="w-full" /></motion.div>
      <motion.div {...bloom(0.9)} className="absolute -left-[8cqw] -top-[4cqh] w-[38cqw]"><Posy seed={6} wash={BLUSH} second={PEACH} lite={still} className="w-full" style={{ transform: 'scaleY(-1)' }} /></motion.div>
      <div className="absolute inset-x-[8cqw] top-[16cqh] bottom-[24cqh] flex flex-col items-center justify-center text-center" style={{ color: th.ink }}>
        <div className="pointer-events-none absolute -inset-[4cqw]" style={{ background: 'radial-gradient(closest-side, rgba(250,246,238,0.94), rgba(250,246,238,0.6) 65%, rgba(250,246,238,0))' }} />
        <motion.div {...enter(0.3)} className="relative mb-[0.8em]"><Invocation tradition={invite.tradition} lang={lang} color={th.accent} muted={th.muted} serif={th.serif} /></motion.div>
        <motion.p {...enter(0.45)} className={`relative mb-[0.5em] max-w-[19em] text-[0.82em] leading-snug ${lang === 'ta' ? '' : 'italic'}`} style={{ fontFamily: lang === 'ta' ? undefined : 'Cormorant Garamond, serif', color: th.muted }}>{chrome.request[lang]}</motion.p>
        <div className="relative">{name(names[0], 0.6)}</div>
        <motion.p {...enter(0.75)} className="relative text-[1.5em] italic" style={{ fontFamily: 'Cormorant Garamond, serif', color: BLUE[2] }}>&amp;</motion.p>
        <div className="relative">{name(names[1], 0.9)}</div>
        {invite.parents?.[lang] && <motion.p {...enter(1)} className="relative mt-[0.5em] max-w-[20em] text-[0.76em] leading-snug" style={{ color: th.muted }}>{invite.parents[lang]}</motion.p>}
        <motion.div {...enter(1.15)} className="relative mt-[0.8em] flex flex-col items-center gap-[0.3em]">
          <Rule color={th.accent} width="7em" />
          <p className="text-[0.9em] uppercase tracking-[0.2em]" style={{ fontFamily: `${th.serif}, serif` }}>{p.weekday} · {p.day} {p.month} {p.year}</p>
          {invite.time && <p className="text-[0.8em]" style={{ color: th.muted }}>{chrome.muhurtham[lang]} · {timeLabel(invite.time, lang)}</p>}
          <p className="mt-[0.2em] text-[0.92em] font-semibold" style={{ fontFamily: `${th.serif}, serif` }}>{invite.venue}</p>
          {invite.address && <p className="max-w-[20em] text-[0.74em] leading-snug" style={{ color: th.muted }}>{invite.address}</p>}
        </motion.div>
      </div>
      {still && (
        <div className="absolute inset-x-0 bottom-[2.5cqh] flex items-center justify-center gap-3">
          <Qr text={directionsUrl(invite)} size={70} color="#1c1208" background="#ffffff" label={chrome.scan[lang]} className="rounded-md bg-white p-1" />
          <p className="max-w-[9em] text-[11px] leading-snug" style={{ color: th.ink }}>{chrome.scan[lang]}</p>
        </div>
      )}
    </div>
  )
}

/** Picker thumbnail: the opener's material, a corner of blooms, the initials. */
export function StoryThumb({ theme, initials }: { theme: Invite['theme']; initials: string }) {
  const th = storyTheme(theme)
  const [base, dark, light] = th.shell
  const face: Record<StoryTheme['opener'], CSSProperties> = {
    doors: { background: `linear-gradient(90deg, ${dark}, ${base} 12%, ${light} 48%, ${dark} 50%, ${light} 52%, ${base} 88%, ${dark})` },
    arch: { background: `linear-gradient(90deg, ${dark}, ${light} 48%, ${dark} 50%, ${light} 52%, ${dark})`, borderRadius: '50% 50% 0 0 / 30% 30% 0 0', inset: '10% 14% 0' },
    curtains: { background: `repeating-linear-gradient(90deg, ${dark} 0, ${base} 4%, ${light} 8%, ${base} 12%, ${dark} 16%)` },
    strings: { background: `radial-gradient(circle, ${th.petal[0]} 0 40%, transparent 44%) 0 0 / 22% 9%, ${shade(light, 0.4)}` },
    gates: { background: `linear-gradient(90deg, ${base}, ${light} 49%, ${th.trim} 49.5% 50.5%, ${light} 51%, ${base})` },
    envelope: { background: `linear-gradient(160deg, ${light}, ${base})` },
    chapel: { background: `linear-gradient(90deg, ${dark}, ${light} 48%, ${dark} 50%, ${light} 52%, ${dark})`, clipPath: 'polygon(16% 100%, 16% 46%, 30% 30%, 50% 22%, 70% 30%, 84% 46%, 84% 100%)' },
    jaali: { background: `radial-gradient(circle, ${th.trim} 0 24%, ${base} 28%) 0 0 / 12cqw 12cqw`, clipPath: 'polygon(14% 100%, 14% 44%, 30% 34%, 44% 24%, 50% 14%, 56% 24%, 70% 34%, 86% 44%, 86% 100%)' },
  }
  if (th.birthday) return <BirthdayThumb th={th} initials={initials} />
  if (th.watercolor) {
    return (
      <span className="absolute inset-0 overflow-hidden" style={{ background: th.bg, containerType: 'size' }}>
        <Flower wash={BLUE} seed={3} lite className="absolute -right-[30%] -top-[14%] w-[90%]" />
        <Posy seed={2} lite className="absolute -bottom-[4%] -left-[8%] w-[70%]" />
        <span className="absolute inset-x-0 top-[34%] text-center" style={{ fontFamily: `${th.script}, cursive`, fontSize: '17cqw', color: th.accent, textShadow: '0 1px 0 rgba(255,255,255,0.7)' }}>
          {initials.replace(/\s/g, '')}
        </span>
      </span>
    )
  }
  if (th.scene) {
    return (
      <span className="absolute inset-0 overflow-hidden" style={{ background: th.bg, containerType: 'size' }}>
        <Scene kind={th.scene} lite className="absolute inset-0 h-full w-full" />
        <span className="absolute inset-x-0 top-[16%] text-center" style={{ fontFamily: `${th.script}, cursive`, fontSize: '15cqw', color: th.accent, textShadow: th.dark ? '0 1px 6px rgba(0,0,0,0.6)' : '0 1px 0 rgba(255,255,255,0.7)' }}>
          {initials.replace(/\s/g, '')}
        </span>
      </span>
    )
  }
  return (
    <span className="absolute inset-0 overflow-hidden" style={{ background: th.bg, containerType: 'size' }}>
      <span className="absolute inset-0" style={face[th.opener]} />
      {th.backdrop && (
        <>
          <img src={th.backdrop.replace('w=1080', 'w=240')} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
          <span className="absolute inset-0 bg-black/30" />
        </>
      )}
      {th.opener === 'envelope' && <span className="absolute inset-x-0 top-0 h-[55%]" style={{ background: `linear-gradient(180deg, ${light}, ${base})`, clipPath: 'polygon(0 0, 100% 0, 50% 100%)', filter: 'brightness(1.08)' }} />}
      <Cluster th={th} size="62cqw" corner="tl" seed={2} live={false} />
      <span className="absolute left-1/2 top-1/2 flex h-[34cqw] w-[34cqw] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full"
        style={{ background: `radial-gradient(circle at 35% 30%, ${shade(th.trim, 0.45)}, ${th.trim} 50%, ${shade(th.trim, -0.35)})`, boxShadow: '0 3px 8px rgba(0,0,0,0.4)', fontFamily: `${th.script}, cursive`, fontSize: '13cqw', color: shade(th.trim, -0.6) }}>
        {initials.replace(/\s/g, '')}
      </span>
    </span>
  )
}
