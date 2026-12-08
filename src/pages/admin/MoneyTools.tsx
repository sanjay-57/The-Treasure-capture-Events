import { useState } from 'react'
import { Link } from 'react-router'
import { Icon } from '../../components/Icon'
import { Button, Modal, Segmented } from '../../components/ui'
import { PaymentRow, ReceiptButton } from '../../components/InvoiceDoc'
import { formatINR, useLang, useT } from '../../lib/i18n'
import { toast } from '../../lib/ui'
import { balanceDue, creditDue, gstOn, paidTotal, useStore, type Order, type Payment } from '../../lib/store'
import type { Adjustment } from '../../lib/pricing'
import { AC, ConfirmModal, MODE_LABEL, TextInput } from './kit'

/*
 * Money controls shared by the Billing screen and the order page: the payment
 * ledger (receipts, void with a reason), recording a payment or a refund, a
 * confirmed adjustment removal and the per-order GST control.
 * Nothing is ever deleted: a mistake is voided and stays on record.
 */

const copy = {
  receipt: { en: 'Receipt', ta: 'ரசீது' },
  void: { en: 'Void', ta: 'ரத்து செய்' },
  voidTitle: { en: 'Void this payment?', ta: 'இந்தக் கட்டணத்தை ரத்து செய்யவா?' },
  voidBody: { en: 'Use this for an entry made by mistake. It stays on the invoice, struck through, and stops counting towards the total. For money actually given back, record a refund instead.', ta: 'தவறாகப் பதிவு செய்ததற்கு மட்டும். ரசீதில் அடித்தபடி இருக்கும், மொத்தத்தில் சேராது. உண்மையில் திருப்பித் தந்த பணத்துக்கு ‘திருப்பிச் செலுத்துதல்’ பதிவு செய்யுங்கள்.' },
  reason: { en: 'Reason (kept on record)', ta: 'காரணம் (பதிவில் இருக்கும்)' },
  voidPh: { en: 'e.g. Entered twice', ta: 'எ.கா. இருமுறை பதிவானது' },
  voided: { en: 'Payment voided', ta: 'கட்டணம் ரத்து செய்யப்பட்டது' },
  needReason: { en: 'Add a reason', ta: 'காரணம் சேர்க்கவும்' },
  payment: { en: 'Payment received', ta: 'பெற்ற கட்டணம்' },
  refund: { en: 'Refund given', ta: 'திருப்பிச் செலுத்தியது' },
  amount: { en: 'Amount', ta: 'தொகை' },
  mode: { en: 'Mode', ta: 'முறை' },
  note: { en: 'Note (optional)', ta: 'குறிப்பு (விருப்பம்)' },
  notePh: { en: 'UTR / reference', ta: 'UTR / குறிப்பு எண்' },
  refundReason: { en: 'Reason for the refund', ta: 'திருப்பிச் செலுத்தும் காரணம்' },
  refundPh: { en: 'e.g. Paid twice, date cancelled', ta: 'எ.கா. இருமுறை செலுத்தியது, தேதி ரத்து' },
  fullBal: { en: 'Full balance', ta: 'முழு நிலுவை' },
  half: { en: 'Half', ta: 'பாதி' },
  creditFill: { en: 'Credit due', ta: 'திருப்பித் தர வேண்டியது' },
  record: { en: 'Record payment', ta: 'கட்டணம் பதிவு செய்' },
  recordRefund: { en: 'Record refund', ta: 'திருப்பிச் செலுத்துதலைப் பதிவு செய்' },
  recorded: { en: 'Payment recorded · WhatsApp receipt queued', ta: 'கட்டணம் பதிவானது · WhatsApp ரசீது வரிசையில்' },
  refunded: { en: 'Refund recorded · WhatsApp message queued', ta: 'திருப்பிச் செலுத்துதல் பதிவானது · WhatsApp செய்தி வரிசையில்' },
  invalidAmt: { en: 'Enter an amount above zero', ta: 'பூஜ்ஜியத்திற்கு மேல் தொகை உள்ளிடவும்' },
  overTitle: { en: 'More than the balance', ta: 'நிலுவையை விட அதிகம்' },
  overBody: { en: '{amount} is {extra} more than what is due ({due}). The extra will show as credit / refund due on the invoice.', ta: '{amount} நிலுவையை ({due}) விட {extra} அதிகம். கூடுதல் தொகை ரசீதில் திருப்பித் தர வேண்டியதாகக் காட்டப்படும்.' },
  recordAnyway: { en: 'Record anyway', ta: 'இருந்தாலும் பதிவு செய்' },
  refundOver: { en: 'A refund can’t be more than what was paid', ta: 'செலுத்தியதை விட அதிகமாகத் திருப்பித் தர முடியாது' },
  credit: { en: 'Credit / refund due', ta: 'திருப்பித் தர வேண்டியது' },
  removeAdj: { en: 'Remove this line?', ta: 'இந்த வரியை நீக்கவா?' },
  removeAdjBody: { en: 'The total changes and the change is kept in the revisions.', ta: 'மொத்தம் மாறும்; மாற்றம் திருத்தங்களில் பதிவாகும்.' },
  remove: { en: 'Remove', ta: 'நீக்கு' },
  removedAdj: { en: 'Line removed', ta: 'வரி நீக்கப்பட்டது' },
  gst: { en: 'GST', ta: 'GST' },
  noGst: { en: 'Not charged', ta: 'வசூலிக்கப்படவில்லை' },
  gstOff: { en: 'GST is switched off', ta: 'GST அணைக்கப்பட்டுள்ளது' },
  gstSettings: { en: 'Settings', ta: 'அமைப்புகள்' },
}

const fill = (s: string, v: Record<string, string>) => s.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '')

/** Every payment, refund and voided entry, newest last. */
export function PaymentLedger({ o, newestFirst = false }: { o: Order; newestFirst?: boolean }) {
  const t = useT(copy)
  const lang = useLang()
  const voidPayment = useStore(s => s.voidPayment)
  const [voiding, setVoiding] = useState<Payment | null>(null)
  const [reason, setReason] = useState('')
  const list = newestFirst ? [...o.payments].reverse() : o.payments
  const confirm = () => {
    if (!voiding) return
    if (!reason.trim()) return toast(t.needReason, 'ruby')
    voidPayment(o.id, voiding.id, reason.trim())
    toast(t.voided)
    setVoiding(null)
    setReason('')
  }
  return (
    <>
      <ul className="space-y-2">
        {list.map(p => (
          <PaymentRow
            key={p.id}
            p={p}
            action={!p.voided && (
              <span className="flex shrink-0 items-center">
                <ReceiptButton order={o} p={p} />
                <button type="button" onClick={() => { setVoiding(p); setReason('') }} aria-label={t.void} title={t.void} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-ink/35 transition hover:bg-ruby-soft hover:text-ruby md:pointer-fine:h-8 md:pointer-fine:w-8 cursor-pointer">
                  <Icon name="x" size={15} />
                </button>
              </span>
            )}
          />
        ))}
      </ul>
      <Modal open={!!voiding} onClose={() => setVoiding(null)} label={t.voidTitle}>
        <div className="p-6 pt-7 md:p-8">
          <h2 className="pr-10 text-[20px] font-semibold tracking-tight text-ink">{t.voidTitle}</h2>
          {voiding && <p className="mt-1 text-[15px] font-semibold tabular-nums text-ink">{voiding.kind === 'refund' ? '−' : ''}{formatINR(voiding.amount)}</p>}
          <p className="mt-2 text-[14px] leading-relaxed text-ink/60">{t.voidBody}</p>
          <TextInput label={t.reason} value={reason} onChange={setReason} placeholder={t.voidPh} autoFocus className="mt-5" />
          <div className="mt-7 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="ghost" onClick={() => setVoiding(null)}>{AC.cancel[lang]}</Button>
            <Button variant="ruby" onClick={confirm} disabled={!reason.trim()}>{t.void}</Button>
          </div>
        </div>
      </Modal>
    </>
  )
}

/** Record a payment, or a refund, against the order. Warns before taking more than the balance. */
export function RecordMoney({ o }: { o: Order }) {
  const t = useT(copy)
  const lang = useLang()
  const logPayment = useStore(s => s.logPayment)
  const refundPayment = useStore(s => s.refundPayment)
  const due = balanceDue(o)
  const credit = creditDue(o)
  const [kind, setKind] = useState<'payment' | 'refund'>('payment')
  const [amount, setAmount] = useState('')
  const [mode, setMode] = useState<Payment['mode']>('upi')
  const [note, setNote] = useState('')
  const [err, setErr] = useState('')
  const [over, setOver] = useState(false)
  const paidIn = paidTotal(o)

  const reset = () => {
    setAmount('')
    setNote('')
    setErr('')
  }
  const savePayment = (n: number) => {
    logPayment(o.id, { amount: n, mode, note: note.trim() || undefined })
    reset()
    toast(t.recorded)
  }
  const submit = () => {
    const n = Math.round(Number(amount))
    if (!n || n <= 0) return setErr(t.invalidAmt)
    if (kind === 'refund') {
      if (!note.trim()) return setErr(t.needReason)
      if (n > paidIn) return setErr(t.refundOver)
      refundPayment(o.id, { amount: n, mode, reason: note.trim() })
      reset()
      toast(t.refunded)
      return
    }
    if (n > due) return setOver(true)
    savePayment(n)
  }
  const n = Math.round(Number(amount)) || 0

  return (
    <div className="space-y-3">
      <Segmented<'payment' | 'refund'> value={kind} onChange={v => { setKind(v); setErr('') }} size="sm" className="w-full [&>button]:flex-1" options={[{ value: 'payment', label: t.payment }, { value: 'refund', label: t.refund }]} />
      <TextInput label={t.amount} value={amount} onChange={v => { setAmount(v.replace(/[^\d]/g, '')); setErr('') }} inputMode="numeric" prefix="₹" placeholder="0" />
      {kind === 'payment' && due > 0 && (
        <div className="-mt-1 flex flex-wrap gap-1.5">
          <QuickFill label={`${t.fullBal} · ${formatINR(due)}`} onClick={() => setAmount(String(due))} />
          {due >= 2000 && <QuickFill label={`${t.half} · ${formatINR(Math.round(due / 2))}`} onClick={() => setAmount(String(Math.round(due / 2)))} />}
        </div>
      )}
      {kind === 'refund' && credit > 0 && (
        <div className="-mt-1 flex flex-wrap gap-1.5">
          <QuickFill label={`${t.creditFill} · ${formatINR(credit)}`} onClick={() => setAmount(String(credit))} />
        </div>
      )}
      <div>
        <p className="t-label mb-1.5 text-ink/50">{t.mode}</p>
        <Segmented<Payment['mode']> size="sm" value={mode} onChange={setMode} className="w-full [&>button]:flex-1" options={(['upi', 'cash', 'bank'] as const).map(m => ({ value: m, label: MODE_LABEL[m][lang] }))} />
      </div>
      <TextInput label={kind === 'refund' ? t.refundReason : t.note} value={note} onChange={v => { setNote(v); setErr('') }} placeholder={kind === 'refund' ? t.refundPh : t.notePh} />
      {err && <p className="text-[12.5px] text-ruby">{err}</p>}
      <Button variant="ink" full size="md" iconLeft={kind === 'refund' ? 'refresh' : 'plus'} onClick={submit}>{kind === 'refund' ? t.recordRefund : t.record}</Button>
      <ConfirmModal
        open={over}
        onClose={() => setOver(false)}
        onConfirm={() => savePayment(n)}
        title={t.overTitle}
        body={fill(t.overBody, { amount: formatINR(n), extra: formatINR(n - due), due: formatINR(due) })}
        confirmLabel={t.recordAnyway}
        tone="ink"
        icon="info"
      />
    </div>
  )
}

export function QuickFill({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="rounded-full border border-ink/10 bg-white px-3 py-2 text-[12px] md:px-2.5 md:py-1 md:text-[11.5px] font-medium text-ink/60 transition hover:border-ruby/40 hover:text-ruby cursor-pointer">
      {label}
    </button>
  )
}

/** The ✕ on a discount or extra line, with a confirm. */
export function RemoveAdjustment({ o, a, className = '' }: { o: Order; a: Adjustment; className?: string }) {
  const t = useT(copy)
  const removeAdjustment = useStore(s => s.removeAdjustment)
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label={t.remove} className={`flex h-8 w-8 items-center justify-center rounded-full text-ink/35 transition hover:bg-fg/[0.06] hover:text-ruby cursor-pointer ${className}`}>
        <Icon name="x" size={14} />
      </button>
      <ConfirmModal
        open={open}
        onClose={() => setOpen(false)}
        onConfirm={() => { removeAdjustment(o.id, a.id); toast(t.removedAdj) }}
        title={t.removeAdj}
        body={`${a.label} · ${a.amount < 0 ? '−' : '+'}${formatINR(Math.abs(a.amount))}. ${t.removeAdjBody}`}
        confirmLabel={t.remove}
        icon="trash"
      />
    </>
  )
}

/** Per-order GST. Hidden behind the switch in Settings unless the order already carries GST. */
export function GstControl({ o, small = false }: { o: Order; small?: boolean }) {
  const t = useT(copy)
  const cat = useStore(s => s.cms.catalogue)
  const setInvoiceMeta = useStore(s => s.setInvoiceMeta)
  if (!gstOn(cat) && o.invoice.gstPct === 0) {
    return (
      <span className={`text-ink/45 ${small ? 'text-[12px]' : 'text-[13px]'}`}>
        {t.gstOff} · <Link to="/admin/cms?tab=catalogue" className="underline underline-offset-2 hover:text-ink">{t.gstSettings}</Link>
      </span>
    )
  }
  const rates = [...new Set([0, 5, 12, 18, cat.gstPct, o.invoice.gstPct].filter(n => n >= 0))].sort((a, b) => a - b)
  return (
    <select
      value={o.invoice.gstPct}
      onChange={e => setInvoiceMeta(o.id, { gstPct: Number(e.target.value) })}
      aria-label={t.gst}
      className={`rounded-full border border-ink/10 bg-white text-ink/80 outline-none focus:border-ruby cursor-pointer ${small ? 'h-7 px-2 text-[12px]' : 'h-9 px-3 text-[13px]'}`}
    >
      {rates.map(r => <option key={r} value={r}>{r === 0 ? t.noGst : `${r}%`}</option>)}
    </select>
  )
}

/** "Credit / refund due ₹X" when the customer paid more than the bill. */
export function CreditNote({ o, className = '' }: { o: Order; className?: string }) {
  const t = useT(copy)
  const credit = creditDue(o)
  if (credit <= 0) return null
  return <p className={`text-[12.5px] font-medium text-ruby ${className}`}>{t.credit} · {formatINR(credit)}</p>
}
