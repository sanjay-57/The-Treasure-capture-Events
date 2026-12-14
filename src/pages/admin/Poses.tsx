import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router'
import { motion } from 'motion/react'
import { Icon } from '../../components/Icon'
import { BackLink, Button, Chip, EmptyState, Modal } from '../../components/ui'
import { EASE } from '../../components/motion'
import { HowToPose, PoseImage, PosePriceTag } from '../../components/poses'
import { eventByKey } from '../../lib/data'
import { formatDate, formatINR, useLang, useT } from '../../lib/i18n'
import { FAITHS, FEATURED, POSE_EVENTS, isFeatured, poseById, poseFitsEvent, poseMinutes, posePrice, poseTimeBudget, studioPoses, type Faith, type PoseDef } from '../../lib/poses'
import { useStore } from '../../lib/store'
import { useTitle } from '../../lib/ui'
import { Panel, PageHeader, SearchInput, StatusPill, TextInput } from './kit'
import { PoseEditor } from './PoseEditor'
import { toast } from '../../lib/ui'

/*
 * Crew reference: the full pose library (with the ritual tags the client
 * never sees) and each order's shot list — the poses the client liked, with
 * the posing notes, ready to study or print before the day.
 */

const copy = {
  eyebrow: { en: 'Crew reference', ta: 'குழு வழிகாட்டி' },
  title: { en: 'Pose library', ta: 'போஸ் நூலகம்' },
  sub: { en: '{n} poses across {m} events. Each card is exactly what clients see, with the notes the crew follows.', ta: '{m} நிகழ்வுகளில் {n} போஸ்கள். வாடிக்கையாளர் பார்ப்பதும் குழு பின்பற்றும் குறிப்புகளும் இதே.' },
  locked: { en: 'Locked', ta: 'உறுதி' },
  rating: { en: 'Rating', ta: 'மதிப்பீட்டில்' },
  liked: { en: 'liked', ta: 'பிடித்தவை' },
  all: { en: 'All', ta: 'அனைத்தும்' },
  allEvents: { en: 'All events', ta: 'அனைத்து நிகழ்வுகளும்' },
  common: { en: 'Common', ta: 'பொதுவானவை' },
  search: { en: 'Search poses', ta: 'போஸ்களைத் தேடு' },
  count: { en: 'poses', ta: 'போஸ்கள்' },
  countOne: { en: 'pose', ta: 'போஸ்' },
  none: { en: 'Nothing matches these filters', ta: 'இந்த வடிகட்டிகளுக்குப் பொருந்துவது இல்லை' },
  usedIn: { en: 'Used for', ta: 'பயன்படும் நிகழ்வுகள்' },
  clientHidden: { en: 'Clients don’t see this tag', ta: 'இந்தக் குறி வாடிக்கையாளருக்குத் தெரியாது' },
  add: { en: 'Add Pose', ta: 'போஸ் சேர்' },
  mine: { en: 'Added by you', ta: 'நீங்கள் சேர்த்தவை' },
  yours: { en: 'Yours', ta: 'உங்களுடையது' },
  removed: { en: 'Removed', ta: 'நீக்கப்பட்டது' },
  edit: { en: 'Edit', ta: 'திருத்து' },
  remove: { en: 'Remove from library', ta: 'நூலகத்திலிருந்து நீக்கு' },
  restore: { en: 'Put back in library', ta: 'நூலகத்தில் மீண்டும் சேர்' },
  removedToast: { en: 'Removed from the library. Guides already sent still show it.', ta: 'நூலகத்திலிருந்து நீக்கப்பட்டது. ஏற்கனவே அனுப்பிய வழிகாட்டிகளில் தொடர்ந்து தெரியும்.' },
  restoredToast: { en: 'Back in the library', ta: 'மீண்டும் நூலகத்தில்' },
  featured: { en: 'Featured', ta: 'சிறப்புத் தேர்வு' },
  pricing: { en: 'Price and shooting time', ta: 'விலையும் படப்பிடிப்பு நேரமும்' },
  pricingSub: { en: '0 = included in every package. A price makes it a signature pose, added to the client’s bill when they send their picks. Guides already sent keep the price they were billed at.', ta: '0 = எல்லாத் தொகுப்பிலும் அடங்கும். விலை வைத்தால் சிறப்பு போஸ்; வாடிக்கையாளர் தேர்வை அனுப்பும்போது கட்டணத்தில் சேரும்.' },
  price: { en: 'Price (₹)', ta: 'விலை (₹)' },
  minutes: { en: 'Minutes', ta: 'நிமிடம்' },
  savePrice: { en: 'Save', ta: 'சேமி' },
  resetPrice: { en: 'Use default', ta: 'இயல்புநிலை' },
  defaultIs: { en: 'Default: {p} · {m} min', ta: 'இயல்பு: {p} · {m} நிமி' },
  priceSaved: { en: 'Price and time saved', ta: 'விலையும் நேரமும் சேமிக்கப்பட்டது' },
  priceReset: { en: 'Back to the default price and time', ta: 'இயல்பு விலைக்குத் திரும்பியது' },
  includedWord: { en: 'Included', ta: 'அடங்கும்' },
  mineEmpty: { en: 'You haven’t added any poses yet. Add your own shots; studios can pick them in their customers’ pose guides.', ta: 'நீங்கள் இன்னும் போஸ் சேர்க்கவில்லை. உங்கள் படங்களைச் சேர்த்தால் ஸ்டுடியோக்கள் தங்கள் வாடிக்கையாளர் வழிகாட்டியில் தேர்வு செய்யலாம்.' },
}

const fill = (s: string, vars: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''))

export default function PoseLibrary() {
  const t = useT(copy)
  const lang = useLang()
  useTitle({ en: 'Pose library', ta: 'போஸ் நூலகம்' })
  const own = useStore(s => s.cms.poses) ?? []
  const hide = useStore(s => s.hidePose)
  const [event, setEvent] = useState<string>('all')
  const [faith, setFaith] = useState<'all' | 'featured' | 'common' | 'mine' | Faith>('all')
  // Re-render when the studio edits a price.
  useStore(s => s.cms.posePricing)
  const [q, setQ] = useState('')
  const [open, setOpen] = useState<PoseDef | null>(null)
  const [editing, setEditing] = useState<PoseDef | 'new' | null>(null)

  const needle = q.trim().toLowerCase()
  // "Added by you" also lists the ones taken out, so they can be put back.
  const library = faith === 'mine' ? own.map(p => ({ ...p, custom: true })) : studioPoses()
  const list = library.filter(p =>
    (event === 'all' || poseFitsEvent(p, event as PoseDef['events'][number])) &&
    (faith === 'all' || faith === 'mine' || (faith === 'featured' ? isFeatured(p) : faith === 'common' ? !p.faith : p.faith === faith)) &&
    (!needle || p.title.en.toLowerCase().includes(needle) || p.title.ta.includes(q.trim())),
  )

  return (
    <div>
      <PageHeader
        eyebrow={t.eyebrow}
        title={t.title}
        subtitle={fill(t.sub, { n: studioPoses().length, m: POSE_EVENTS.length })}
        actions={<Button size="sm" iconLeft="plus" onClick={() => setEditing('new')}>{t.add}</Button>}
      />

      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <SearchInput value={q} onChange={setQ} placeholder={t.search} className="md:w-72" />
      </div>

      <div className="no-scrollbar -mx-4 mt-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0">
        <Chip active={event === 'all'} onClick={() => setEvent('all')}>{t.allEvents}</Chip>
        {POSE_EVENTS.map(e => (
          <Chip key={e} active={event === e} onClick={() => setEvent(e)}>
            <span className="whitespace-nowrap">{eventByKey(e)?.name[lang]}</span>
          </Chip>
        ))}
      </div>
      <div className="no-scrollbar -mx-4 mt-2 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0">
        <Chip active={faith === 'all'} onClick={() => setFaith('all')}>{t.all}</Chip>
        <Chip active={faith === 'featured'} onClick={() => setFaith('featured')}>
          <span className="whitespace-nowrap">{t.featured} · {Object.keys(FEATURED).length}</span>
        </Chip>
        <Chip active={faith === 'common'} onClick={() => setFaith('common')}>{t.common}</Chip>
        <Chip active={faith === 'mine'} onClick={() => setFaith('mine')}>
          <span className="whitespace-nowrap">{t.mine}{own.length ? ` · ${own.length}` : ''}</span>
        </Chip>
        {FAITHS.map(f => (
          <Chip key={f.key} active={faith === f.key} onClick={() => setFaith(f.key)}>
            <span className="whitespace-nowrap">{f.label[lang]}</span>
          </Chip>
        ))}
      </div>

      <p className="mt-5 text-[12.5px] text-ink/45">{list.length} {list.length === 1 ? t.countOne : t.count}</p>
      {list.length === 0 ? (
        <div className="mt-3">
          {faith === 'mine' && !own.length ? (
            <EmptyState icon="image" title={t.mineEmpty} action={<Button size="sm" iconLeft="plus" onClick={() => setEditing('new')}>{t.add}</Button>} />
          ) : (
            <EmptyState icon="search" title={t.none} />
          )}
        </div>
      ) : (
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 md:gap-4">
          {list.map((p, i) => (
            <motion.button
              key={p.id}
              type="button"
              onClick={() => setOpen(p)}
              className="group text-left cursor-pointer"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: EASE, delay: Math.min(i, 12) * 0.025 }}
            >
              <span className="relative block overflow-hidden rounded-2xl border hairline">
                <PoseImage pose={p} className="transition duration-700 group-hover:scale-[1.03]" />
                {p.faith && (
                  <span className="absolute left-2 top-2 rounded-full bg-ink/80 px-2 py-0.5 text-[10.5px] font-semibold text-white">{FAITHS.find(f => f.key === p.faith)?.label[lang]}</span>
                )}
                {p.custom && (
                  <span className={`absolute right-2 top-2 rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${p.hidden ? 'bg-white/90 text-ink/60' : 'bg-ruby text-white'}`}>{p.hidden ? t.removed : t.yours}</span>
                )}
              </span>
              <span className="mt-2 block text-[13.5px] font-medium leading-snug text-ink">{p.title[lang]}</span>
              <span className="mt-0.5 block truncate text-[11.5px] text-ink/45">{p.events.map(e => eventByKey(e)?.name[lang]).join(' · ')}</span>
              {isFeatured(p) && <PosePriceTag pose={p} className="mt-1.5" />}
            </motion.button>
          ))}
        </div>
      )}

      <Modal open={!!open} onClose={() => setOpen(null)} label={open?.title[lang] ?? ''} className="max-w-3xl">
        {open && (
          <div className="grid md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
            <PoseImage pose={open} eager className="md:h-full" />
            <div className="p-6 md:p-8">
              {open.faith && (
                <p className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-fg/[0.06] px-2.5 py-1 text-[11px] font-semibold text-ink/70">
                  <Icon name="eye" size={12} />
                  {FAITHS.find(f => f.key === open.faith)?.label[lang]} · {t.clientHidden}
                </p>
              )}
              <h3 className="t-3 pr-8">{open.title[lang]}</h3>
              <div className="mt-5">
                <HowToPose pose={open} compact />
              </div>
              <p className="t-label mt-6 text-ink/40">{t.usedIn}</p>
              <p className="mt-1.5 text-[13px] text-ink/65">{open.events.map(e => eventByKey(e)?.name[lang]).join(' · ')}</p>
              {isFeatured(open) && <PricingEditor key={open.id} pose={open} />}
              {open.custom && (
                <div className="mt-6 flex flex-wrap gap-2 border-t hairline pt-5">
                  <Button size="sm" variant="outline" iconLeft="edit" onClick={() => { setEditing(open); setOpen(null) }}>{t.edit}</Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    iconLeft={open.hidden ? 'refresh' : 'trash'}
                    onClick={() => {
                      hide(open.id, !open.hidden)
                      toast(open.hidden ? t.restoredToast : t.removedToast)
                      setOpen(null)
                    }}
                  >
                    {open.hidden ? t.restore : t.remove}
                  </Button>
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      <PoseEditor open={!!editing} pose={editing === 'new' ? undefined : editing ?? undefined} onClose={() => setEditing(null)} />
    </div>
  )
}

/** A featured pose's price and minutes, saved to cms.posePricing. */
function PricingEditor({ pose }: { pose: PoseDef }) {
  const t = useT(copy)
  const save = useStore(s => s.savePosePricing)
  const custom = useStore(s => s.cms.posePricing?.[pose.id])
  const [price, setPrice] = useState(String(posePrice(pose)))
  const [minutes, setMinutes] = useState(String(poseMinutes(pose)))
  const def = FEATURED[pose.id]
  const p = Number(price.replace(/[^\d]/g, ''))
  const m = Number(minutes.replace(/[^\d]/g, ''))
  const valid = price.trim() !== '' && minutes.trim() !== '' && Number.isFinite(p) && Number.isFinite(m) && m >= 1 && m <= 240
  const changed = p !== posePrice(pose) || m !== poseMinutes(pose)
  return (
    <div className="mt-6 border-t hairline pt-5">
      <p className="text-[13.5px] font-semibold text-ink">{t.pricing}</p>
      <p className="mt-1 text-[12px] leading-relaxed text-ink/50">{t.pricingSub}</p>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <TextInput label={t.price} value={price} onChange={setPrice} inputMode="numeric" prefix="₹" />
        <TextInput label={t.minutes} value={minutes} onChange={setMinutes} inputMode="numeric" />
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button size="sm" iconLeft="check" disabled={!valid || !changed} onClick={() => { save(pose.id, { price: p, minutes: m }); toast(t.priceSaved) }}>{t.savePrice}</Button>
        {custom && (
          <Button size="sm" variant="ghost" iconLeft="refresh" onClick={() => { save(pose.id, null); setPrice(String(def.price)); setMinutes(String(def.minutes)); toast(t.priceReset) }}>{t.resetPrice}</Button>
        )}
        <span className="text-[11.5px] text-ink/40">{fill(t.defaultIs, { p: def.price ? formatINR(def.price) : t.includedWord, m: def.minutes })}</span>
      </div>
    </div>
  )
}
