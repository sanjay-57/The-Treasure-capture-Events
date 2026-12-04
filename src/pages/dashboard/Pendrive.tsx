import { Icon } from '../../components/Icon'
import { Card } from '../../components/ui'
import { Reveal } from '../../components/motion'
import { formatDate, useLang, useT } from '../../lib/i18n'
import type { Order } from '../../lib/store'
import { TamilCorners } from './shared'

/** C5: final delivery is a pendrive (owner's decision, Dec 2026), so the customer sees its status instead of download links. */
const copy = {
  label: { en: 'Your photos & videos', ta: 'உங்கள் படங்கள் & வீடியோக்கள்' },
  waiting: { en: 'Your full photos and videos come on a pendrive. We are preparing it and will tell you when it is ready.', ta: 'முழுப் படங்களும் வீடியோக்களும் பென்டிரைவில் வரும். தயாரானதும் தெரிவிப்போம்.' },
  ready: { en: 'Pendrive ready', ta: 'பென்டிரைவ் தயார்' },
  readyBody: { en: 'Your pendrive with all your photos and videos is ready to collect.', ta: 'அனைத்துப் படங்களும் வீடியோக்களும் உள்ள பென்டிரைவ் பெற்றுக்கொள்ளத் தயார்.' },
  handed: { en: 'Pendrive handed over', ta: 'பென்டிரைவ் ஒப்படைக்கப்பட்டது' },
  handedBody: { en: 'Your photos and videos are with you. Keep a second copy somewhere safe.', ta: 'படங்களும் வீடியோக்களும் உங்களிடம் உள்ளன. இன்னொரு நகலைப் பாதுகாப்பாக வைத்திருங்கள்.' },
  since: { en: 'Ready since', ta: 'தயாரான நாள்' },
  on: { en: 'Handed over on', ta: 'ஒப்படைத்த நாள்' },
  preparing: { en: 'Pendrive being prepared', ta: 'பென்டிரைவ் தயாராகிறது' },
}

const day = (iso: string, lang: 'en' | 'ta') => formatDate(iso, lang, { day: 'numeric', month: 'long', year: 'numeric' })

/** Overview card, shown at Delivered or once the studio has set a pendrive status. */
export function PendriveCard({ order }: { order: Order }) {
  const t = useT(copy)
  const lang = useLang()
  const p = order.pendrive
  const title = !p ? t.preparing : p.state === 'handed' ? t.handed : t.ready
  const body = !p ? t.waiting : p.state === 'handed' ? t.handedBody : t.readyBody
  const when = p?.state === 'handed' && p.handedAt ? `${t.on} ${day(p.handedAt, lang)}` : p ? `${t.since} ${day(p.readyAt, lang)}` : ''

  return (
    <Reveal className="lg:col-span-12">
      <Card className="relative p-5 sm:p-6 md:p-8">
        <TamilCorners />
        <p className="t-label text-ink/50">{t.label}</p>
        <div className="mt-4 flex items-start gap-4">
          <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${p ? 'bg-ruby text-white' : 'bg-ruby-soft text-ruby'}`}>
            <Icon name={p?.state === 'handed' ? 'check' : 'pendrive'} size={22} />
          </span>
          <div className="min-w-0">
            <p className="text-[17px] font-semibold text-ink">{title}</p>
            <p className="mt-1 max-w-xl text-[14.5px] leading-relaxed text-ink/65">{body}</p>
            {when && <p className="mt-2 text-[13px] text-ink/50">{when}</p>}
            {p?.note && <p className="mt-3 max-w-xl rounded-2xl bg-fg/[0.035] px-4 py-3 text-[13.5px] leading-relaxed text-ink/70">{p.note}</p>}
          </div>
        </div>
      </Card>
    </Reveal>
  )
}

/** One line for the tracker's Delivered stage. */
export function pendriveLine(order: Order, lang: 'en' | 'ta'): string {
  const p = order.pendrive
  const c = (k: keyof typeof copy) => copy[k][lang]
  if (!p) return c('preparing')
  if (p.state === 'handed') return p.handedAt ? `${c('handed')} · ${day(p.handedAt, lang)}` : c('handed')
  return `${c('ready')} · ${day(p.readyAt, lang)}`
}
