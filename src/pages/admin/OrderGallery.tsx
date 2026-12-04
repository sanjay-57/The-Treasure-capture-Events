import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Icon } from '../../components/Icon'
import { Button } from '../../components/ui'
import { STATUS_ORDER } from '../../lib/data'
import { useT } from '../../lib/i18n'
import { defaultPhotoQuota } from '../../lib/orderGallery'
import { useStore, type Order } from '../../lib/store'
import { toast } from '../../lib/ui'
import { saved } from '../../api/saved'
import { HOUSE_STUDIO_ID } from '../../saas/house'
import { galleryLink } from '../../saas/links'
import { useStudioStore } from '../../saas/store'
import { StatusBadge, endOfDayIso, isoDate } from '../../saas/studio/shared'
import { ProgressTab } from '../../saas/studio/tabs/ProgressTab'
import { SelectionTab } from '../../saas/studio/tabs/SelectionTab'
import { ShareTab } from '../../saas/studio/tabs/ShareTab'
import { UploadTab } from '../../saas/studio/tabs/UploadTab'
import { StudioTheme } from '../../saas/theme'
import type { StudioEvent } from '../../saas/types'
import { FormSelect, Panel, Tabs, TextInput } from './kit'

/**
 * S4, "TTC as tenant one": the order's photo gallery, run with the photographers' own tabs.
 * Upload (2048 px previews, watermark, retry queue), Share (link + PIN + QR + WhatsApp for
 * family members, who choose with their names), Selection (chosen photos with names and
 * notes, Lightroom list, reopen), Progress, and the quota and deadline.
 */

const copy = {
  title: { en: 'Photo gallery', ta: 'படக் காட்சியகம்' },
  sub: { en: 'Real proofs for this customer, on the same pipeline as the photographers’ galleries.', ta: 'இந்த வாடிக்கையாளருக்கான உண்மையான படங்கள், புகைப்படக் கலைஞர்களின் காட்சியகம் போலவே.' },
  none: { en: 'No gallery yet: the customer sees sample photos on their Photos page until you set one up and upload.', ta: 'இன்னும் காட்சியகம் இல்லை: அமைத்துப் பதிவேற்றும் வரை வாடிக்கையாளர் மாதிரிப் படங்களைப் பார்ப்பார்.' },
  create: { en: 'Set up the gallery', ta: 'காட்சியகத்தை அமை' },
  created: { en: 'Gallery ready. Upload the proofs next.', ta: 'காட்சியகம் தயார். அடுத்து படங்களைப் பதிவேற்றுங்கள்.' },
  notOpen: { en: 'The order is at “Select photos” but the gallery is not open, so the customer sees “being prepared”. Open it under Share.', ta: 'ஆர்டர் “படத் தேர்வு” நிலையில் உள்ளது, ஆனால் காட்சியகம் திறக்கப்படவில்லை; வாடிக்கையாளர் “தயாராகிறது” என்று பார்ப்பார். பகிர் பகுதியில் திறங்கள்.' },
  upload: { en: 'Upload', ta: 'பதிவேற்றம்' },
  share: { en: 'Share', ta: 'பகிர்' },
  progress: { en: 'Progress', ta: 'முன்னேற்றம்' },
  selection: { en: 'Selection', ta: 'தேர்வு' },
  settings: { en: 'Quota & deadline', ta: 'எண்ணிக்கை & காலக்கெடு' },
  quota: { en: 'Photos to choose', ta: 'தேர்வு செய்ய வேண்டிய படங்கள்' },
  quotaHint: {
    en: 'To confirm with the client: the photo count per package is not decided yet. Until then it is one photo per album sheet ({n} for this order). Admin only; the customer never sees this note.',
    ta: 'வாடிக்கையாளருடன் உறுதிசெய்ய வேண்டும்: தொகுப்புக்கான பட எண்ணிக்கை இன்னும் முடிவாகவில்லை. அதுவரை ஒரு ஆல்பத் தாளுக்கு ஒரு படம் (இந்த ஆர்டருக்கு {n}). நிர்வாகத்துக்கு மட்டும்.',
  },
  quotaSet: { en: 'Set for this order. Clear the box to go back to {n}.', ta: 'இந்த ஆர்டருக்கு அமைக்கப்பட்டது. {n}-க்குத் திரும்ப பெட்டியைக் காலியாக்குங்கள்.' },
  deadline: { en: 'Choose by', ta: 'தேர்வுக்கான கடைசி நாள்' },
  lang: { en: 'Language of the link and message', ta: 'இணைப்பு, செய்தியின் மொழி' },
  save: { en: 'Save', ta: 'சேமி' },
  saved: { en: 'Saved', ta: 'சேமிக்கப்பட்டது' },
  badQuota: { en: 'Enter a number from 1 to 5000, or leave it empty', ta: '1 முதல் 5000 வரை எண், அல்லது காலியாக விடுங்கள்' },
  reopenH: { en: 'Selection submitted', ta: 'தேர்வு சமர்ப்பிக்கப்பட்டது' },
  reopenB: { en: 'The customer asked for a change? Reopen it: their Photos page opens for choosing again. No message is sent.', ta: 'வாடிக்கையாளர் மாற்றம் கேட்டாரா? மீண்டும் திறங்கள்: அவர்களின் படப் பக்கம் மீண்டும் தேர்வுக்குத் திறக்கும். செய்தி அனுப்பப்படாது.' },
  reopen: { en: 'Reopen selection', ta: 'தேர்வை மீண்டும் திற' },
  reopened: { en: 'Selection reopened', ta: 'தேர்வு மீண்டும் திறக்கப்பட்டது' },
  drives: { en: 'TTC’s own drives', ta: 'TTC-யின் சொந்த டிரைவ்கள்' },
  drivesB: {
    en: 'Scan our hard drives once in the storage manager; the Selection tab then shows which drive and folder hold the chosen originals, and can copy them out.',
    ta: 'சேமிப்பு மேலாளரில் எங்கள் ஹார்டு டிரைவ்களை ஒருமுறை ஸ்கேன் செய்யுங்கள்; தேர்ந்த மூலக் கோப்புகள் எந்த டிரைவ், எந்தக் கோப்புறையில் உள்ளன என்று தேர்வுப் பகுதி காட்டும், நகலெடுக்கவும் முடியும்.',
  },
  openDrives: { en: 'Open the storage manager', ta: 'சேமிப்பு மேலாளரைத் திற' },
  tooLate: { en: 'The album is already in production, so the selection stays as it is.', ta: 'ஆல்பம் தயாரிப்பில் உள்ளது; தேர்வு மாறாது.' },
}

const fill = (s: string, n: number) => s.replace('{n}', String(n))

export function OrderGalleryPanel({ o }: { o: Order }) {
  const t = useT(copy)
  const event = useStudioStore(s => (o.galleryEventId ? s.events.find(e => e.id === o.galleryEventId) : undefined))
  const studio = useStudioStore(s => (event ? s.studios.find(x => x.id === event.studioId) : undefined))
  const proofCount = useStudioStore(s => (o.galleryEventId ? s.proofs.reduce((n, p) => (p.eventId === o.galleryEventId ? n + 1 : n), 0) : 0))
  const pickCount = useStudioStore(s => (o.galleryEventId ? (s.picks[o.galleryEventId] ?? []).length : 0))
  const [tab, setTab] = useState<'upload' | 'share' | 'progress' | 'selection' | 'settings' | null>(null)
  const [busy, setBusy] = useState(false)

  const create = async () => {
    if (busy) return
    setBusy(true)
    const id = await useStore.getState().ensureOrderGallery(o.id)
    setBusy(false)
    if (id) {
      toast(t.created)
      setTab('upload')
    }
  }

  if (!event || !studio)
    return (
      <Panel title={t.title} subtitle={t.sub} icon="image">
        <p className="text-[14px] text-ink/65">{t.none}</p>
        <div className="mt-4">
          <Button variant="ink" iconLeft="plus" onClick={create} disabled={busy}>
            {t.create}
          </Button>
        </div>
        <div className="mt-6 grid gap-5">
          <ReopenBox o={o} />
          <QuotaBox o={o} />
        </div>
      </Panel>
    )

  const link = galleryLink(event.code)
  const current = tab ?? (proofCount ? (event.status === 'submitted' || event.status === 'closed' ? 'selection' : 'share') : 'upload')
  const waiting = o.status === 'SELECT_PHOTOS' && (event.status === 'draft' || event.status === 'uploading')

  return (
    <Panel title={t.title} subtitle={t.sub} icon="image" action={<StatusBadge status={event.status} />}>
      {/* The studio tabs read the accent from the studio theme (hearts, note chips). */}
      <StudioTheme studio={studio}>
        {waiting && (
          <p className="mb-4 flex items-start gap-2 rounded-2xl bg-amber-50 px-4 py-3 text-[13.5px] text-amber-950">
            <Icon name="info" size={15} className="mt-0.5 shrink-0" />
            {t.notOpen}
          </p>
        )}
        <Tabs
          className="mb-5"
          value={current}
          onChange={setTab}
          options={[
            { value: 'upload', label: t.upload, icon: 'image', count: proofCount },
            { value: 'share', label: t.share, icon: 'share' },
            { value: 'selection', label: t.selection, icon: 'heart', count: pickCount },
            { value: 'progress', label: t.progress, icon: 'clock' },
            { value: 'settings', label: t.settings, icon: 'settings' },
          ]}
        />
        {current === 'upload' && <UploadTab event={event} />}
        {current === 'share' && <ShareTab event={event} studio={studio} link={link} />}
        {current === 'selection' && (
          <div className="grid gap-5">
            {/* Submitted on the stock proofs before the gallery existed: reopen from the order. */}
            {event.status !== 'submitted' && event.status !== 'closed' && <ReopenBox o={o} />}
            <SelectionTab event={event} />
            <DrivesBox />
          </div>
        )}
        {current === 'progress' && <ProgressTab event={event} />}
        {current === 'settings' && (
          <div className="grid gap-5">
            <QuotaBox o={o} event={event} />
          </div>
        )}
      </StudioTheme>
    </Panel>
  )
}

/** Stretch of S4: the storage manager, run as TTC's own house studio (admin "view as"). */
function DrivesBox() {
  const t = useT(copy)
  const navigate = useNavigate()
  const open = () => {
    useStudioStore.getState().viewAsStudio(HOUSE_STUDIO_ID)
    navigate('/studio/drives')
  }
  return (
    <div className="rounded-2xl border border-ink/[0.08] p-4">
      <p className="text-[14px] font-semibold text-ink">{t.drives}</p>
      <p className="mt-1 text-[13px] text-ink/55">{t.drivesB}</p>
      <div className="mt-3">
        <Button variant="outline" size="sm" iconLeft="inbox" onClick={open}>
          {t.openDrives}
        </Button>
      </div>
    </div>
  )
}

/** C4 for an order without a gallery (or one submitted outside it). The gallery's own Reopen is in Selection. */
function ReopenBox({ o }: { o: Order }) {
  const t = useT(copy)
  const [busy, setBusy] = useState(false)
  if (!o.selectionSubmittedAt) return null
  const late = STATUS_ORDER.indexOf(o.status) > STATUS_ORDER.indexOf('ALBUM_CUSTOMIZATION')
  const reopen = async () => {
    if (busy) return
    setBusy(true)
    const ok = await saved(useStore.getState().reopenSelection(o.id, 7))
    setBusy(false)
    if (ok) toast(t.reopened)
  }
  return (
    <div className="rounded-2xl border border-ink/[0.08] p-4">
      <p className="text-[14px] font-semibold text-ink">{t.reopenH}</p>
      <p className="mt-1 text-[13px] text-ink/55">{late ? t.tooLate : t.reopenB}</p>
      {!late && (
        <div className="mt-3">
          <Button variant="outline" size="sm" iconLeft="refresh" onClick={reopen} disabled={busy}>
            {t.reopen}
          </Button>
        </div>
      )}
    </div>
  )
}

/** C7: the quota is the order's own number; unset = one per album sheet, to confirm with the client. */
function QuotaBox({ o, event }: { o: Order; event?: StudioEvent }) {
  const t = useT(copy)
  const def = defaultPhotoQuota(o)
  const [f, setF] = useState(() => ({
    quota: o.photoQuota !== undefined ? String(o.photoQuota) : '',
    deadline: event ? isoDate(new Date(event.deadline)) : '',
    lang: event?.lang ?? 'en',
  }))
  const [busy, setBusy] = useState(false)

  const save = async () => {
    const n = f.quota.trim() ? Number(f.quota) : null
    if (n !== null && !(Number.isInteger(n) && n >= 1 && n <= 5000)) return toast(t.badQuota, 'ruby')
    if (busy) return
    setBusy(true)
    let ok = true
    if (n !== (o.photoQuota ?? null)) ok = await saved(useStore.getState().setPhotoQuota(o.id, n))
    if (ok && event) {
      const deadline = f.deadline && f.deadline !== isoDate(new Date(event.deadline)) ? endOfDayIso(f.deadline) : event.deadline
      if (deadline !== event.deadline || f.lang !== event.lang) ok = await saved(useStudioStore.getState().updateEvent(event.id, { deadline, lang: f.lang }))
    }
    setBusy(false)
    if (ok) toast(t.saved)
  }

  return (
    <form
      className="grid gap-4 rounded-2xl border border-ink/[0.08] p-4 sm:grid-cols-2"
      onSubmit={e => {
        e.preventDefault()
        void save()
      }}
    >
      <div className="sm:col-span-2">
        <TextInput label={t.quota} inputMode="numeric" value={f.quota} placeholder={String(def)} onChange={v => setF(x => ({ ...x, quota: v.replace(/\D/g, '').slice(0, 4) }))} />
        {o.photoQuota !== undefined && <p className="mt-1.5 text-[12px] text-ink/50">{fill(t.quotaSet, def)}</p>}
        <p className="mt-2 flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2 text-[12.5px] leading-relaxed text-amber-950">
          <Icon name="info" size={14} className="mt-0.5 shrink-0" />
          {fill(t.quotaHint, def)}
        </p>
      </div>
      {event && <TextInput label={t.deadline} type="date" value={f.deadline} onChange={v => setF(x => ({ ...x, deadline: v }))} />}
      {event && (
        <FormSelect<'en' | 'ta'>
          label={t.lang}
          value={f.lang}
          onChange={v => setF(x => ({ ...x, lang: v }))}
          options={[
            { value: 'en', label: 'English' },
            { value: 'ta', label: 'தமிழ்' },
          ]}
        />
      )}
      <div className="flex items-end justify-end sm:col-span-2">
        <Button type="submit" size="sm" disabled={busy}>
          {t.save}
        </Button>
      </div>
    </form>
  )
}
