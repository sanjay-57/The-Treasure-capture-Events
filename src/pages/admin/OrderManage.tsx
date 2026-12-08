import { useState } from 'react'
import { Icon } from '../../components/Icon'
import { Button, Modal, Segmented } from '../../components/ui'
import { CROWDS, DISTRICTS, STATUS_ORDER, VENUES, statusName, type OrderStatus } from '../../lib/data'
import { formatDate, formatDateTime, useLang, useT } from '../../lib/i18n'
import { toast } from '../../lib/ui'
import { saved } from '../../api/saved'
import { normalizePhone, statusMessage, useStore, type Order, type OrderDetailsPatch, type OrderLogEntry, type PendriveStatus } from '../../lib/store'
import { AC, FormSelect, Panel, TextInput, WaBubble, WaFrame, stageIndex } from './kit'

/*
 * A1 and C5 on the admin order page: edit client and event details, cancel, mark lost,
 * reopen, move a stage back with or without messaging, and the pendrive status.
 * All of these are admin-only on the LAN server (not listed in server/src/policy/actions.ts).
 */

const copy = {
  manage: { en: 'Manage order', ta: 'ஆர்டரை நிர்வகி' },
  manageSub: { en: 'Every change here keeps its reason in the order history below.', ta: 'இங்கு செய்யும் ஒவ்வொரு மாற்றமும் காரணத்துடன் கீழே பதிவாகும்.' },
  edit: { en: 'Edit details', ta: 'விவரங்களைத் திருத்து' },
  cancelOrder: { en: 'Cancel order', ta: 'ஆர்டரை ரத்து செய்' },
  markLost: { en: 'Mark as lost', ta: 'இழந்ததாகக் குறி' },
  reopen: { en: 'Reopen order', ta: 'ஆர்டரை மீண்டும் திற' },
  history: { en: 'Order history', ta: 'ஆர்டர் வரலாறு' },
  noHistory: { en: 'No changes recorded yet.', ta: 'இன்னும் மாற்றங்கள் எதுவும் இல்லை.' },
  kind_edited: { en: 'Details edited', ta: 'விவரங்கள் திருத்தப்பட்டன' },
  kind_cancelled: { en: 'Cancelled', ta: 'ரத்து செய்யப்பட்டது' },
  kind_lost: { en: 'Lost', ta: 'இழந்தது' },
  kind_reopened: { en: 'Reopened', ta: 'மீண்டும் திறக்கப்பட்டது' },
  kind_moved_back: { en: 'Moved back', ta: 'பின் நகர்த்தப்பட்டது' },
  by: { en: 'by', ta: '·' },

  closedCancelled: { en: 'This order is cancelled', ta: 'இந்த ஆர்டர் ரத்து செய்யப்பட்டது' },
  closedLost: { en: 'This order is marked lost', ta: 'இந்த ஆர்டர் இழந்ததாகக் குறிக்கப்பட்டது' },
  closedBody: { en: 'It is out of the active lists and totals. Find it under “Cancelled & lost” on the Orders page.', ta: 'செயலில் உள்ள பட்டியல்கள், மொத்தங்களில் இல்லை. ஆர்டர்கள் பக்கத்தில் “ரத்து & இழந்தவை” கீழ் காணலாம்.' },
  reason: { en: 'Reason', ta: 'காரணம்' },

  cancelTitle: { en: 'Cancel this order?', ta: 'இந்த ஆர்டரை ரத்து செய்யவா?' },
  cancelBody: { en: 'The customer is not messaged and no money moves. Refunds, if any, are recorded separately under Payments.', ta: 'வாடிக்கையாளருக்குச் செய்தி அனுப்பப்படாது, பணம் எதுவும் மாறாது. திருப்பித் தருவதை கட்டணங்களில் தனியாகப் பதிவு செய்யுங்கள்.' },
  lostTitle: { en: 'Mark this order as lost?', ta: 'இந்த ஆர்டரை இழந்ததாகக் குறிக்கவா?' },
  lostBody: { en: 'For an enquiry that went elsewhere or went quiet. The customer is not messaged.', ta: 'வேறு இடம் சென்ற அல்லது பதில் இல்லாத விசாரணைக்கு. வாடிக்கையாளருக்குச் செய்தி அனுப்பப்படாது.' },
  reopenTitle: { en: 'Reopen this order?', ta: 'இந்த ஆர்டரை மீண்டும் திறக்கவா?' },
  reopenBody: { en: 'It goes back into the active lists at the stage it was in.', ta: 'முன்பிருந்த நிலையிலேயே செயலில் உள்ள பட்டியலுக்குத் திரும்பும்.' },
  reasonPh: { en: 'Why? Kept in the order history', ta: 'ஏன்? ஆர்டர் வரலாற்றில் பதிவாகும்' },
  needReason: { en: 'Add a reason', ta: 'காரணம் சேர்க்கவும்' },
  cancelled: { en: 'Order cancelled', ta: 'ஆர்டர் ரத்து செய்யப்பட்டது' },
  lost: { en: 'Order marked lost', ta: 'ஆர்டர் இழந்ததாகக் குறிக்கப்பட்டது' },
  reopened: { en: 'Order reopened', ta: 'ஆர்டர் மீண்டும் திறக்கப்பட்டது' },

  editTitle: { en: 'Edit client & event details', ta: 'வாடிக்கையாளர் & நிகழ்வு விவரங்களைத் திருத்து' },
  editBody: { en: 'Event type, hours and distance change the price, so change those from Billing with a re-quote.', ta: 'நிகழ்வு வகை, நேரம், தூரம் விலையை மாற்றும்; அவற்றை கட்டணப் பக்கத்தில் மறு மதிப்பீட்டுடன் மாற்றுங்கள்.' },
  name: { en: 'Client name', ta: 'வாடிக்கையாளர் பெயர்' },
  phone: { en: 'Phone', ta: 'தொலைபேசி' },
  email: { en: 'Email', ta: 'மின்னஞ்சல்' },
  date: { en: 'Event date', ta: 'நிகழ்வுத் தேதி' },
  time: { en: 'Time', ta: 'நேரம்' },
  certainty: { en: 'Date is', ta: 'தேதி' },
  exact: { en: 'Confirmed', ta: 'உறுதி' },
  tentative: { en: 'Tentative', ta: 'தற்காலிகம்' },
  district: { en: 'District', ta: 'மாவட்டம்' },
  venueType: { en: 'Venue type', ta: 'இட வகை' },
  venueName: { en: 'Venue name', ta: 'இடத்தின் பெயர்' },
  venueAddress: { en: 'Venue address', ta: 'இட முகவரி' },
  crowd: { en: 'Guests', ta: 'விருந்தினர்' },
  notes: { en: 'Client notes', ta: 'வாடிக்கையாளர் குறிப்புகள்' },
  editReason: { en: 'Reason for the change', ta: 'மாற்றத்தின் காரணம்' },
  badPhone: { en: 'Enter a 10-digit mobile number', ta: '10 இலக்க கைபேசி எண் தேவை' },
  noChange: { en: 'Nothing changed', ta: 'எதுவும் மாறவில்லை' },
  saveEdit: { en: 'Save details', ta: 'விவரங்களைச் சேமி' },
  edited: { en: 'Order details updated', ta: 'ஆர்டர் விவரங்கள் புதுப்பிக்கப்பட்டன' },
  phoneNote: { en: 'The customer signs in with the new number from now on.', ta: 'இனி புதிய எண்ணில் வாடிக்கையாளர் உள்நுழைவார்.' },

  setStage: { en: 'Move this order to', ta: 'இந்த ஆர்டரை மாற்றவா:' },
  setStageBody: { en: 'The client will receive this message on WhatsApp:', ta: 'வாடிக்கையாளருக்கு WhatsApp-ல் இந்தச் செய்தி அனுப்பப்படும்:' },
  backwards: { en: 'This moves the order back a stage. You can move it without messaging the customer.', ta: 'இது ஆர்டரை முந்தைய நிலைக்குத் திருப்புகிறது. வாடிக்கையாளருக்குச் செய்தி அனுப்பாமலும் மாற்றலாம்.' },
  backReason: { en: 'Reason (optional, kept in the order history)', ta: 'காரணம் (விருப்பம், வரலாற்றில் பதிவாகும்)' },
  moveSend: { en: 'Move & send', ta: 'மாற்றி அனுப்பு' },
  moveQuiet: { en: 'Move back without messaging', ta: 'செய்தி இல்லாமல் பின் நகர்த்து' },
  moved: { en: 'Moved, customer not messaged', ta: 'மாற்றப்பட்டது, செய்தி அனுப்பவில்லை' },

  pendrive: { en: 'Pendrive delivery', ta: 'பென்டிரைவ் ஒப்படைப்பு' },
  pendriveSub: { en: 'Final photos and videos go on a pendrive. The customer sees this status.', ta: 'இறுதிப் படங்களும் வீடியோக்களும் பென்டிரைவில். வாடிக்கையாளர் இந்த நிலையைப் பார்ப்பார்.' },
  pdNone: { en: 'Not ready', ta: 'தயாரில்லை' },
  pdReady: { en: 'Ready', ta: 'தயார்' },
  pdHanded: { en: 'Handed over', ta: 'ஒப்படைக்கப்பட்டது' },
  handedOn: { en: 'Handed over on', ta: 'ஒப்படைத்த நாள்' },
  readySince: { en: 'Ready since', ta: 'தயாரான நாள்' },
  pdNote: { en: 'Note for the customer (optional)', ta: 'வாடிக்கையாளருக்கான குறிப்பு (விருப்பம்)' },
  pdNotePh: { en: 'e.g. Collect from the studio, 10 am to 7 pm', ta: 'எ.கா. ஸ்டுடியோவில் காலை 10 – மாலை 7 பெற்றுக்கொள்ளலாம்' },
  pdSave: { en: 'Save pendrive status', ta: 'பென்டிரைவ் நிலையைச் சேமி' },
  pdSaved: { en: 'Pendrive status saved', ta: 'பென்டிரைவ் நிலை சேமிக்கப்பட்டது' },
}

const today = () => new Date().toISOString().slice(0, 10)

// ─── Closed banner ───────────────────────────────────────────────────────────

/** Top of the order page while it is cancelled or lost, with the reason and a way back. */
export function ClosedBanner({ o }: { o: Order }) {
  const t = useT(copy)
  const lang = useLang()
  const [reopen, setReopen] = useState(false)
  if (!o.closed) return null
  return (
    <div className="mt-4 flex flex-col gap-3 rounded-[22px] border border-ruby/25 bg-ruby-soft/50 p-4 sm:flex-row sm:items-center sm:justify-between md:p-5">
      <div className="flex min-w-0 items-start gap-3">
        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-ruby text-white"><Icon name="info" size={17} /></span>
        <div className="min-w-0">
          <p className="text-[14.5px] font-semibold text-ink">{o.closed.kind === 'cancelled' ? t.closedCancelled : t.closedLost}</p>
          <p className="mt-0.5 text-[13px] text-ink/65">
            {t.reason}: {o.closed.reason} · {formatDate(o.closed.at, lang)}{o.closed.by ? ` · ${o.closed.by}` : ''}
          </p>
          <p className="mt-1 text-[12.5px] text-ink/50">{t.closedBody}</p>
        </div>
      </div>
      <Button variant="outline" size="sm" iconLeft="refresh" onClick={() => setReopen(true)} className="shrink-0">{t.reopen}</Button>
      <ReasonModal o={o} kind={reopen ? 'reopen' : null} onClose={() => setReopen(false)} />
    </div>
  )
}

// ─── Manage panel ────────────────────────────────────────────────────────────

export function ManagePanel({ o }: { o: Order }) {
  const t = useT(copy)
  const lang = useLang()
  const [editing, setEditing] = useState(false)
  const [ask, setAsk] = useState<'cancel' | 'lost' | 'reopen' | null>(null)
  const log = [...(o.log ?? [])].reverse()

  return (
    <Panel title={t.manage} subtitle={t.manageSub} icon="settings">
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" iconLeft="edit" onClick={() => setEditing(true)}>{t.edit}</Button>
        {o.closed ? (
          <Button variant="outline" size="sm" iconLeft="refresh" onClick={() => setAsk('reopen')}>{t.reopen}</Button>
        ) : (
          <>
            <Button variant="outline" size="sm" iconLeft="x" onClick={() => setAsk('cancel')}>{t.cancelOrder}</Button>
            <Button variant="ghost" size="sm" iconLeft="minus" onClick={() => setAsk('lost')}>{t.markLost}</Button>
          </>
        )}
      </div>

      <p className="t-label mt-6 text-ink/45">{t.history}</p>
      {log.length ? (
        <ol className="mt-2 divide-y divide-ink/[0.06]">
          {log.map((e, i) => <LogRow key={`${e.at}-${i}`} e={e} lang={lang} />)}
        </ol>
      ) : (
        <p className="mt-2 text-[13px] text-ink/45">{t.noHistory}</p>
      )}

      {editing && <EditDetailsModal o={o} onClose={() => setEditing(false)} />}
      <ReasonModal o={o} kind={ask} onClose={() => setAsk(null)} />
    </Panel>
  )
}

function LogRow({ e, lang }: { e: OrderLogEntry; lang: 'en' | 'ta' }) {
  const t = useT(copy)
  return (
    <li className="py-2.5">
      <p className="flex flex-wrap items-baseline gap-x-2 text-[13px]">
        <span className="font-semibold text-ink">{t[`kind_${e.kind}`]}</span>
        <span className="text-[12px] text-ink/40">{formatDateTime(e.at, lang)}{e.by ? ` ${t.by} ${e.by}` : ''}</span>
      </p>
      <p className="mt-0.5 break-words text-[13px] leading-relaxed text-ink/65">{e.note}</p>
    </li>
  )
}

// ─── Cancel / lost / reopen ──────────────────────────────────────────────────

function ReasonModal({ o, kind, onClose }: { o: Order; kind: 'cancel' | 'lost' | 'reopen' | null; onClose: () => void }) {
  const t = useT(copy)
  const lang = useLang()
  const closeOrder = useStore(s => s.closeOrder)
  const reopenOrder = useStore(s => s.reopenOrder)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const title = kind === 'cancel' ? t.cancelTitle : kind === 'lost' ? t.lostTitle : t.reopenTitle
  const body = kind === 'cancel' ? t.cancelBody : kind === 'lost' ? t.lostBody : t.reopenBody
  const label = kind === 'cancel' ? t.cancelOrder : kind === 'lost' ? t.markLost : t.reopen

  const close = () => {
    setReason('')
    onClose()
  }
  const confirm = async () => {
    const why = reason.trim()
    if (!why) return toast(t.needReason, 'ruby')
    if (busy || !kind) return
    setBusy(true)
    const ok = await saved(kind === 'reopen' ? reopenOrder(o.id, why) : closeOrder(o.id, kind === 'cancel' ? 'cancelled' : 'lost', why))
    setBusy(false)
    if (!ok) return
    toast(kind === 'cancel' ? t.cancelled : kind === 'lost' ? t.lost : t.reopened)
    close()
  }

  return (
    <Modal open={!!kind} onClose={close} label={title}>
      <div className="p-6 pt-7 md:p-8">
        <span className="mb-5 flex h-11 w-11 items-center justify-center rounded-2xl glass-ruby-tint text-ruby">
          <Icon name={kind === 'reopen' ? 'refresh' : 'info'} size={20} />
        </span>
        <h2 className="pr-10 text-[20px] font-semibold tracking-tight text-ink">{title}</h2>
        <p className="mt-2 text-[14px] leading-relaxed text-ink/60">{body}</p>
        <TextInput className="mt-5" label={t.reason} value={reason} onChange={setReason} placeholder={t.reasonPh} rows={3} required />
        <div className="mt-7 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="ghost" onClick={close}>{AC.cancel[lang]}</Button>
          <Button variant={kind === 'reopen' ? 'ink' : 'ruby'} onClick={confirm} disabled={!reason.trim() || busy}>{label}</Button>
        </div>
      </div>
    </Modal>
  )
}

// ─── Edit details ────────────────────────────────────────────────────────────

type Form = {
  name: string; contact: string; email: string; date: string; time: string; dateCertainty: Order['dateCertainty']
  district: Order['district']; venueType: Order['venueType']; venueName: string; venueAddress: string; crowd: Order['crowd']; notes: string
}

const formOf = (o: Order): Form => ({
  name: o.client.name, contact: o.client.contact, email: o.client.email ?? '', date: o.date, time: o.time, dateCertainty: o.dateCertainty,
  district: o.district, venueType: o.venueType, venueName: o.venueName, venueAddress: o.venueAddress, crowd: o.crowd, notes: o.notes,
})

function EditDetailsModal({ o, onClose }: { o: Order; onClose: () => void }) {
  const t = useT(copy)
  const lang = useLang()
  const edit = useStore(s => s.editOrderDetails)
  const start = formOf(o)
  const [f, setF] = useState<Form>(start)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const set = <K extends keyof Form>(k: K) => (v: Form[K]) => setF(x => ({ ...x, [k]: v }))

  const phoneOk = normalizePhone(f.contact).length === 10
  const phoneChanged = normalizePhone(f.contact) !== normalizePhone(start.contact)
  const changed = (Object.keys(f) as (keyof Form)[]).some(k => k === 'contact' ? phoneChanged : f[k].trim() !== start[k].trim())

  const save = async () => {
    if (!phoneOk) return toast(t.badPhone, 'ruby')
    if (!changed) return toast(t.noChange)
    if (!reason.trim()) return toast(t.needReason, 'ruby')
    if (busy) return
    const patch: OrderDetailsPatch = {
      client: { name: f.name, contact: f.contact, email: f.email },
      date: f.date, time: f.time, dateCertainty: f.dateCertainty, district: f.district,
      venueType: f.venueType, venueName: f.venueName, venueAddress: f.venueAddress, crowd: f.crowd, notes: f.notes,
    }
    setBusy(true)
    const ok = await saved(edit(o.id, patch, reason))
    setBusy(false)
    if (!ok) return
    toast(phoneChanged ? `${t.edited} · ${t.phoneNote}` : t.edited)
    onClose()
  }

  return (
    <Modal open onClose={onClose} label={t.editTitle} className="!max-w-2xl">
      <div className="p-6 pt-7 md:p-8">
        <h2 className="pr-10 text-[20px] font-semibold tracking-tight text-ink">{t.editTitle}</h2>
        <p className="mt-2 text-[13.5px] leading-relaxed text-ink/55">{t.editBody}</p>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <TextInput label={t.name} value={f.name} onChange={set('name')} />
          <TextInput label={t.phone} value={f.contact} onChange={set('contact')} type="tel" inputMode="tel" />
          <TextInput label={t.email} value={f.email} onChange={set('email')} type="email" inputMode="email" className="sm:col-span-2" />
          <TextInput label={t.date} value={f.date} onChange={set('date')} type="date" />
          <TextInput label={t.time} value={f.time} onChange={set('time')} type="time" />
          <FormSelect label={t.certainty} value={f.dateCertainty} onChange={set('dateCertainty')} options={[{ value: 'exact', label: t.exact }, { value: 'tentative', label: t.tentative }]} />
          <FormSelect label={t.district} value={f.district} onChange={set('district')} options={DISTRICTS.map(d => ({ value: d.key, label: d.name[lang] }))} />
          <FormSelect label={t.venueType} value={f.venueType} onChange={set('venueType')} options={VENUES.map(v => ({ value: v.key, label: v.name[lang] }))} />
          <FormSelect label={t.crowd} value={f.crowd} onChange={set('crowd')} options={CROWDS.map(c => ({ value: c.key, label: `${c.name[lang]} · ${c.range}` }))} />
          <TextInput label={t.venueName} value={f.venueName} onChange={set('venueName')} className="sm:col-span-2" />
          <TextInput label={t.venueAddress} value={f.venueAddress} onChange={set('venueAddress')} className="sm:col-span-2" />
          <TextInput label={t.notes} value={f.notes} onChange={set('notes')} rows={3} className="sm:col-span-2" />
          <TextInput label={t.editReason} value={reason} onChange={setReason} placeholder={t.reasonPh} required className="sm:col-span-2" />
        </div>
        {!phoneOk && <p className="mt-2 text-[12.5px] text-ruby">{t.badPhone}</p>}
        <div className="mt-7 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="ghost" onClick={onClose}>{AC.cancel[lang]}</Button>
          <Button variant="ink" iconLeft="check" onClick={save} disabled={!changed || !reason.trim() || !phoneOk || busy}>{t.saveEdit}</Button>
        </div>
      </div>
    </Modal>
  )
}

// ─── Stage move ──────────────────────────────────────────────────────────────

/** Replaces the plain confirm: forward moves message the customer; backward moves may skip it. */
export function StageMoveModal({ o, target, onClose }: { o: Order; target: OrderStatus | null; onClose: () => void }) {
  const t = useT(copy)
  const lang = useLang()
  const setStatus = useStore(s => s.setStatus)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const back = !!target && stageIndex(target) < stageIndex(o.status)
  const title = `${t.setStage} “${target ? statusName(target, o.eventType, lang) : ''}”?`

  const close = () => {
    setReason('')
    onClose()
  }
  const move = async (quiet: boolean) => {
    if (!target || busy) return
    setBusy(true)
    const ok = await saved(setStatus(o.id, target, back ? { quiet, reason } : undefined))
    setBusy(false)
    if (!ok) return
    toast(`${statusName(target, o.eventType, lang)} · ${quiet ? t.moved : AC.waSent[lang]}`)
    close()
  }

  return (
    <Modal open={!!target} onClose={close} label={title}>
      <div className="p-6 pt-7 md:p-8">
        <span className="mb-5 flex h-11 w-11 items-center justify-center rounded-2xl glass-ruby-tint text-ruby">
          <Icon name="send" size={20} />
        </span>
        <h2 className="pr-10 text-[20px] font-semibold tracking-tight text-ink">{title}</h2>
        <div className="mt-2 text-[14px] leading-relaxed text-ink/60">
          {back && <span className="mb-1 block font-medium text-ruby">{t.backwards}</span>}
          {t.setStageBody}
        </div>
        {target && (
          <div className="mt-5">
            <WaFrame name={o.client.name} sub={o.client.contact}>
              <WaBubble body={statusMessage(o, target)} template={`status_${target.toLowerCase()}`} compact />
            </WaFrame>
          </div>
        )}
        {back && <TextInput className="mt-4" label={t.backReason} value={reason} onChange={setReason} placeholder={t.reasonPh} />}
        <div className="mt-7 flex flex-col-reverse gap-2 sm:flex-row sm:flex-wrap sm:justify-end">
          <Button variant="ghost" onClick={close}>{AC.cancel[lang]}</Button>
          {back && <Button variant="outline" onClick={() => move(true)} disabled={busy}>{t.moveQuiet}</Button>}
          <Button variant="ruby" iconLeft="send" onClick={() => move(false)} disabled={busy}>{t.moveSend}</Button>
        </div>
      </div>
    </Modal>
  )
}

// ─── Pendrive (C5) ───────────────────────────────────────────────────────────

/** Shown from the event onwards (or once set): photos exist from then on. */
export const showPendrive = (o: Order) => !!o.pendrive || STATUS_ORDER.indexOf(o.status) >= STATUS_ORDER.indexOf('EVENT_PICTURES')

export function PendrivePanel({ o }: { o: Order }) {
  const t = useT(copy)
  const lang = useLang()
  const setPendrive = useStore(s => s.setPendrive)
  const p = o.pendrive
  const [state, setState] = useState<PendriveStatus['state'] | 'none'>(p?.state ?? 'none')
  const [handedAt, setHandedAt] = useState(p?.handedAt ?? today())
  const [note, setNote] = useState(p?.note ?? '')
  const [busy, setBusy] = useState(false)
  const dirty = state !== (p?.state ?? 'none') || note.trim() !== (p?.note ?? '') || (state === 'handed' && handedAt !== (p?.handedAt ?? ''))

  const save = async () => {
    if (busy) return
    setBusy(true)
    const ok = await saved(setPendrive(o.id, state === 'none' ? null : { state, handedAt: state === 'handed' ? handedAt : undefined, note }))
    setBusy(false)
    if (ok) toast(t.pdSaved)
  }

  return (
    <Panel title={t.pendrive} subtitle={t.pendriveSub} icon="pendrive">
      <Segmented
        value={state}
        onChange={setState}
        size="sm"
        options={[
          { value: 'none', label: t.pdNone },
          { value: 'ready', label: t.pdReady },
          { value: 'handed', label: t.pdHanded },
        ]}
      />
      {p && (
        <p className="mt-3 text-[12.5px] text-ink/50">
          {t.readySince} · {formatDate(p.readyAt, lang)}
          {p.state === 'handed' && p.handedAt ? ` · ${t.handedOn} ${formatDate(p.handedAt, lang)}` : ''}
        </p>
      )}
      {state !== 'none' && (
        <div className="mt-4 space-y-3">
          {state === 'handed' && <TextInput label={t.handedOn} value={handedAt} onChange={setHandedAt} type="date" />}
          <TextInput label={t.pdNote} value={note} onChange={setNote} placeholder={t.pdNotePh} rows={2} />
        </div>
      )}
      <Button variant="ink" size="sm" full iconLeft="pendrive" className="mt-4" onClick={save} disabled={!dirty || busy}>{t.pdSave}</Button>
    </Panel>
  )
}
