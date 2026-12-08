import { Icon, type IconName } from './Icon'
import { formatINR, useLang, useT, type Bi } from '../lib/i18n'
import { usePrices, useStore } from '../lib/store'
import { computeQuote } from '../lib/pricing'
import type { Cart, CatalogueId } from '../lib/catalogue'
import type { EventKey } from '../lib/data'

/*
 * Quick Booking (client review, Dec 2026): for a short function (2–4 hours, about 100
 * guests) three ready carts, one tap each, priced live from the rate card. The cart
 * below stays editable afterwards, like any package.
 */

const HOURS = 3

const copy = {
  title: { en: 'Quick Booking', ta: 'விரைவுப் பதிவு' },
  lead: { en: 'A short function, 2–4 hours and about 100 guests? Pick one and you are done.', ta: '2–4 மணி நேரம், சுமார் 100 விருந்தினர் கொண்ட சிறிய விழாவா? ஒன்றைத் தேர்ந்தெடுங்கள், போதும்.' },
  facts: { en: '2–4 h · ~100 guests · one photographer', ta: '2–4 மணி · ~100 விருந்தினர் · ஒரு புகைப்படக் கலைஞர்' },
  pick: { en: 'Pick this', ta: 'இதைத் தேர்வு' },
  picked: { en: 'In your cart', ta: 'கூடையில் உள்ளது' },
  from: { en: 'about', ta: 'சுமார்' },
}

interface Option { key: string; icon: IconName; name: Bi; note: Bi; items: Partial<Record<CatalogueId, number>> }

const SOFT: Partial<Record<CatalogueId, number>> = { trad_photo: 1, soft_all: 1, soft_edited: 1 }

const OPTIONS: Option[] = [
  { key: 'soft', icon: 'grid', name: { en: 'Soft Copies Only', ta: 'சாஃப்ட் காப்பி மட்டும்' }, note: { en: 'Every photo plus the edited set, on a link', ta: 'அனைத்துப் படங்களும் எடிட் செய்தவையும், இணைப்பில்' }, items: SOFT },
  { key: 'album', icon: 'book', name: { en: 'With Album', ta: 'ஆல்பத்துடன்' }, note: { en: 'Soft copies and a 25-sheet album', ta: 'சாஃப்ட் காப்பியும் 25 தாள் ஆல்பமும்' }, items: { ...SOFT, album_25: 1 } },
  { key: 'video', icon: 'film', name: { en: 'With Edited Video', ta: 'எடிட் செய்த வீடியோவுடன்' }, note: { en: 'Soft copies and a 10–15 min edited film', ta: 'சாஃப்ட் காப்பியும் 10–15 நிமிட எடிட் வீடியோவும்' }, items: { ...SOFT, trad_video: 1, semi_candid_video: 1 } },
]

const cartFor = (o: Option): Cart => ({ tier: 'custom', sessions: 1, hours: HOURS, items: { ...o.items } })
const same = (a: Cart, o: Option) => {
  const keys = new Set([...Object.keys(a.items), ...Object.keys(o.items)]) as Set<CatalogueId>
  return a.tier === 'custom' && [...keys].every(k => (a.items[k] ?? 0) === (o.items[k] ?? 0))
}

export function QuickBooking({ eventType }: { eventType: EventKey }) {
  const t = useT(copy)
  const lang = useLang()
  const prices = usePrices()
  const cart = useStore(s => s.draft.cart)
  const updateDraft = useStore(s => s.updateDraft)
  return (
    <section aria-labelledby="quick-booking" className="mb-10 rounded-[26px] border border-ruby/15 bg-ruby/[0.03] p-5 md:p-7">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 id="quick-booking" className="flex items-center gap-2 text-[18px] font-semibold text-ink"><Icon name="clock" size={18} className="text-ruby" />{t.title}</h3>
        <p className="text-[12.5px] font-medium text-ink/50">{t.facts}</p>
      </div>
      <p className="mt-1.5 text-[14px] text-ink/60">{t.lead}</p>
      <div className="mt-5 grid gap-3 md:grid-cols-3">
        {OPTIONS.map(o => {
          const on = same(cart, o)
          const total = computeQuote({ eventType, cart: cartFor(o), distanceKm: 0 }, prices).total
          return (
            <button
              key={o.key}
              type="button"
              aria-pressed={on}
              onClick={() => updateDraft({ durationHours: HOURS, crowd: 'medium', cart: cartFor(o) })}
              className={`flex cursor-pointer flex-col rounded-2xl border p-4 text-left transition-[border-color,background-color,transform] duration-200 hover:-translate-y-0.5 ${on ? 'border-ruby bg-white shadow-[0_10px_30px_-16px_rgba(159,10,48,0.5)]' : 'border-ink/10 bg-white/70 hover:border-ruby/40'}`}
            >
              <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${on ? 'bg-ruby text-white' : 'bg-ruby/10 text-ruby'}`}><Icon name={o.icon} size={18} /></span>
              <span className="mt-3 text-[16px] font-semibold text-ink">{o.name[lang]}</span>
              <span className="mt-1 text-[13px] leading-snug text-ink/55">{o.note[lang]}</span>
              <span className="mt-3 text-[13px] text-ink/50">{t.from} <span className="font-display text-xl text-ink">{formatINR(total)}</span></span>
              <span className={`mt-3 inline-flex items-center gap-1.5 text-[13px] font-semibold ${on ? 'text-ruby' : 'text-ink/70'}`}>
                <Icon name={on ? 'check' : 'plus'} size={14} />{on ? t.picked : t.pick}
              </span>
            </button>
          )
        })}
      </div>
    </section>
  )
}
