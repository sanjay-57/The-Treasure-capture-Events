import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { Icon, type IconName } from './Icon'
import { EASE } from './motion'
import { useLang, useT, type Bi, type Lang } from '../lib/i18n'
import { useStore } from '../lib/store'
import { say, stopSpeaking, useListener, usePlayer } from '../lib/speech'
import { WA_HELLO, waLink } from '../lib/phone'

/*
 * Minnal, the studio's voice assistant, on every public page (the booking flow has its
 * own Minnal, which can fill the form: see book/VoiceGuide). Here it listens or reads a
 * typed line, answers aloud and takes the visitor where they asked: packages, gallery,
 * dates, booking, a call or WhatsApp. Everything is matched on the device, so it works
 * without an AI key and never sends what was said anywhere.
 */

const copy = {
  fab: { en: 'Ask Minnal', ta: 'மின்னலிடம் கேளுங்கள்' },
  title: { en: 'Minnal', ta: 'மின்னல்' },
  sub: { en: 'Your voice assistant', ta: 'உங்கள் குரல் உதவியாளர்' },
  hello: {
    en: 'Vanakkam! I am Minnal. Ask me about packages, dates or our work, or tap a shortcut.',
    ta: 'வணக்கம்! நான் மின்னல். தொகுப்புகள், தேதிகள், எங்கள் படங்கள் பற்றிக் கேளுங்கள், அல்லது கீழே தொடுங்கள்.',
  },
  speak: { en: 'Tap and speak', ta: 'தொட்டுப் பேசுங்கள்' },
  listening: { en: 'Listening…', ta: 'கேட்கிறேன்…' },
  typePh: { en: 'Or type: “wedding packages”', ta: 'அல்லது எழுதுங்கள்: “திருமணத் தொகுப்பு”' },
  send: { en: 'Send', ta: 'அனுப்பு' },
  close: { en: 'Close Minnal', ta: 'மின்னலை மூடு' },
  noMic: { en: 'Voice is not available in this browser; type instead.', ta: 'இந்த உலாவியில் குரல் இல்லை; எழுதுங்கள்.' },
}

type Go = { kind: 'route'; to: string } | { kind: 'call' } | { kind: 'whatsapp' }
interface Intent { id: string; icon: IconName; chip: Bi; reply: Bi; go: Go; en: RegExp; ta: string[] }

const INTENTS: Intent[] = [
  {
    id: 'call', icon: 'phone', chip: { en: 'Call us', ta: 'அழைக்க' }, go: { kind: 'call' },
    reply: { en: 'Calling the studio now.', ta: 'ஸ்டுடியோவை அழைக்கிறேன்.' },
    en: /\b(call|phone|ring|speak to (someone|a person)|talk to)\b/, ta: ['அழை', 'போன்', 'கால்'],
  },
  {
    id: 'whatsapp', icon: 'whatsapp', chip: { en: 'WhatsApp', ta: 'வாட்ஸ்அப்' }, go: { kind: 'whatsapp' },
    reply: { en: 'Opening WhatsApp with the studio.', ta: 'வாட்ஸ்அப் திறக்கிறேன்.' },
    en: /\b(whats ?app|message|chat|text)\b/, ta: ['வாட்ஸ்', 'மெசேஜ்', 'செய்தி'],
  },
  {
    id: 'dates', icon: 'calendar', chip: { en: 'Check dates', ta: 'தேதிகள்' }, go: { kind: 'route', to: '/book' },
    reply: { en: 'Let us check your date. Pick your event and day, and we confirm within minutes.', ta: 'உங்கள் தேதியைப் பார்ப்போம். நிகழ்வையும் நாளையும் தேர்ந்தெடுங்கள்; சில நிமிடங்களில் உறுதிசெய்வோம்.' },
    en: /\b(date|dates|muhurtham|available|availability|calendar|free on)\b/, ta: ['தேதி', 'முகூர்த்த', 'நாள்', 'காலண்டர்'],
  },
  {
    id: 'packages', icon: 'gem', chip: { en: 'Packages & prices', ta: 'தொகுப்பு & விலை' }, go: { kind: 'route', to: '/services' },
    reply: { en: 'Here are our Premium, Elite and Luxury packages, with prices.', ta: 'இதோ எங்கள் பிரீமியம், எலைட், லக்சுரி தொகுப்புகள், விலையுடன்.' },
    en: /\b(package|packages|price|prices|pricing|cost|rate|how much|premium|elite|luxury|services?)\b/, ta: ['தொகுப்பு', 'விலை', 'கட்டணம்', 'எவ்வளவு', 'சேவை'],
  },
  {
    id: 'book', icon: 'sparkle', chip: { en: 'Book a shoot', ta: 'முன்பதிவு' }, go: { kind: 'route', to: '/book' },
    reply: { en: 'Opening the booking. It takes about two minutes, with no payment now.', ta: 'முன்பதிவைத் திறக்கிறேன். இரண்டு நிமிடங்கள் போதும்; இப்போது கட்டணம் இல்லை.' },
    en: /\b(book|booking|reserve|quote|estimate|cart)\b/, ta: ['பதிவு', 'புக்', 'மதிப்பீடு'],
  },
  {
    id: 'gallery', icon: 'image', chip: { en: 'Our work', ta: 'எங்கள் படங்கள்' }, go: { kind: 'route', to: '/gallery' },
    reply: { en: 'Here is our gallery: weddings, family functions and portraits.', ta: 'இதோ எங்கள் காட்சியகம்: திருமணம், குடும்ப விழாக்கள், உருவப்படங்கள்.' },
    en: /\b(gallery|photos?|pictures?|portfolio|work|samples?|album)\b/, ta: ['படம்', 'படங்கள்', 'காட்சி', 'ஆல்பம்'],
  },
  {
    id: 'about', icon: 'heart', chip: { en: 'About us', ta: 'எங்களைப் பற்றி' }, go: { kind: 'route', to: '/about' },
    reply: { en: 'This is our story and how we work.', ta: 'இது எங்கள் கதையும் நாங்கள் பணிபுரியும் விதமும்.' },
    en: /\b(about|who are you|team|story|how do you work)\b/, ta: ['பற்றி', 'குழு', 'கதை'],
  },
  {
    id: 'contact', icon: 'mail', chip: { en: 'Contact', ta: 'தொடர்பு' }, go: { kind: 'route', to: '/contact' },
    reply: { en: 'Here is how to reach us. We reply within minutes.', ta: 'எங்களைத் தொடர்புகொள்ளும் வழிகள். சில நிமிடங்களில் பதில் தருவோம்.' },
    en: /\b(contact|address|where are you|location|email|enquir)/, ta: ['தொடர்பு', 'முகவரி', 'இடம்'],
  },
]

const FALLBACK: Bi = {
  en: 'I can show packages, check dates, open the gallery, or call the studio for you. Try one of the shortcuts.',
  ta: 'தொகுப்புகள், தேதிகள், காட்சியகம், அல்லது ஸ்டுடியோ அழைப்பு — கீழே ஒன்றைத் தொடுங்கள்.',
}

function match(text: string, lang: Lang): Intent | undefined {
  const lower = text.toLowerCase()
  const byTa = () => INTENTS.find(i => i.ta.some(w => text.includes(w)))
  const byEn = () => INTENTS.find(i => i.en.test(lower))
  // Tamil speech often comes back with English words in it, so try both, own language first.
  return lang === 'ta' ? byTa() ?? byEn() : byEn() ?? byTa()
}

/** Where Minnal stays out of the way: the booking flow has its own, and tools and invitations have their own screens. */
const HIDDEN = /^\/(book|admin|dashboard|login|studio|i|p|s|e)(\/|$)/

export function MinnalAssistant() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const lang = useLang()
  const t = useT(copy)
  const reduce = useReducedMotion()
  const studio = useStore(s => s.cms.studio)
  const player = usePlayer()
  const [open, setOpen] = useState(false)
  const [reply, setReply] = useState<string>('')
  const [typed, setTyped] = useState('')
  const panel = useRef<HTMLDivElement>(null)

  const act = (i: Intent | undefined, heard?: string) => {
    const text = (i ? i.reply : FALLBACK)[lang]
    setReply(heard ? `“${heard}” · ${text}` : text)
    void say(text, lang, { owner: 'minnal' })
    if (!i) return
    const g = i.go
    window.setTimeout(() => {
      if (g.kind === 'route') { navigate(g.to); setOpen(false) }
      else if (g.kind === 'call') window.location.href = `tel:${studio.phone.replace(/\s/g, '')}`
      else window.open(waLink(studio.whatsapp, WA_HELLO[lang]), '_blank', 'noopener')
    }, g.kind === 'route' ? 900 : 300)
  }

  const listener = useListener(lang, heard => act(match(heard, lang), heard))

  useEffect(() => {
    if (!open) { listener.stop(); if (player.owner === 'minnal') stopSpeaking() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])
  useEffect(() => {
    const onOpen = () => setOpen(true)
    window.addEventListener('minnal:open', onOpen)
    return () => window.removeEventListener('minnal:open', onOpen)
  }, [])
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  if (HIDDEN.test(pathname)) return null

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const v = typed.trim()
    if (!v) return
    setTyped('')
    act(match(v, lang), v)
  }

  return (
    <div className="fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom))] left-3 z-40 md:bottom-6 md:left-6 print:hidden">
      <AnimatePresence>
        {open && (
          <motion.div
            ref={panel}
            role="dialog"
            aria-label={t.title}
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 14, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.97 }}
            transition={{ duration: 0.28, ease: EASE }}
            className="absolute bottom-[calc(100%+12px)] left-0 w-[min(340px,calc(100vw-24px))] origin-bottom-left overflow-hidden rounded-[22px] bg-paper text-ink shadow-[0_24px_60px_-20px_rgba(0,0,0,0.45)] ring-1 ring-ink/10"
          >
            <div className="flex items-center gap-3 bg-ruby px-4 py-3 text-white">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15"><Icon name="sparkle" size={17} /></span>
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-semibold leading-tight">{t.title}</p>
                <p className="text-[12px] text-white/75">{t.sub}</p>
              </div>
              <button type="button" onClick={() => setOpen(false)} aria-label={t.close} className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full hover:bg-white/15"><Icon name="x" size={17} /></button>
            </div>
            <div className="p-4">
              <p className="min-h-[3.5em] text-[14px] leading-relaxed text-ink/80" aria-live="polite">{listener.interim || reply || t.hello}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {INTENTS.slice(0, 6).map(i => (
                  <button key={i.id} type="button" onClick={() => act(i)} className="inline-flex h-9 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border border-ink/12 px-3 text-[12.5px] font-medium text-ink/80 transition-colors hover:border-ruby/40 hover:text-ruby">
                    <Icon name={i.icon} size={13} />{i.chip[lang]}
                  </button>
                ))}
              </div>
              <div className="mt-4 flex items-center gap-2">
                <button
                  type="button"
                  disabled={!listener.supported}
                  onClick={() => (listener.listening ? listener.stop() : listener.start())}
                  aria-pressed={listener.listening}
                  title={listener.supported ? t.speak : t.noMic}
                  className={`flex h-11 shrink-0 cursor-pointer items-center gap-2 rounded-full px-4 text-[13.5px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${listener.listening ? 'bg-ruby text-white' : 'bg-ruby/10 text-ruby hover:bg-ruby/15'}`}
                >
                  <Icon name="mic" size={16} />{listener.listening ? t.listening : t.speak}
                </button>
              </div>
              <form onSubmit={submit} className="mt-2 flex items-center gap-2">
                <input value={typed} onChange={e => setTyped(e.target.value)} placeholder={t.typePh} aria-label={t.typePh} className="h-11 min-w-0 flex-1 rounded-full border border-ink/12 bg-transparent px-4 text-[14px] outline-none focus:border-ruby/50" />
                <button type="submit" aria-label={t.send} className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-ink text-white hover:bg-ink/85"><Icon name="send" size={16} /></button>
              </form>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        aria-expanded={open}
        aria-label={open ? t.close : t.fab}
        className="group flex h-12 cursor-pointer items-center gap-2 rounded-full bg-ruby pl-3 pr-4 text-[14px] font-semibold text-white shadow-[0_14px_34px_-12px_rgba(159,10,48,0.7)] transition-transform duration-200 hover:-translate-y-0.5 active:translate-y-0"
      >
        <span className="relative flex h-7 w-7 items-center justify-center rounded-full bg-white/15">
          <Icon name={open ? 'x' : 'mic'} size={15} />
          {!open && !reduce && <span className="absolute inset-0 animate-ping rounded-full bg-white/20 [animation-duration:2.4s]" aria-hidden="true" />}
        </span>
        <span className="max-[359px]:sr-only">{t.fab}</span>
      </button>
    </div>
  )
}
