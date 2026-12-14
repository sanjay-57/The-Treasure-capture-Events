import { useEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { motion } from 'motion/react'
import { Icon, LogoMark } from './Icon'
import { Badge } from './ui'
import { EASE } from './motion'
import { COMMON, formatDate, formatINR, useLang, useT } from '../lib/i18n'
import { districtName, eventByKey } from '../lib/data'
import { balanceDue, creditDue, invoiceState, livePayments, milestones, paidTotal, receiptNo, useStore, type MilestoneKey, type Order, type Payment } from '../lib/store'
import { cartHours } from '../lib/catalogue'
import { gstSplit } from '../lib/pricing'

/*
 * The invoice as a document — the studio's own, no third-party billing.
 * Rendered on the client dashboard, in the admin billing screen and, with
 * `print`, as the static copy that goes to the printer / PDF.
 */

const copy = {
  invoice: { en: 'Invoice', ta: 'விலைப்பட்டியல்' },
  quote: { en: 'Quotation', ta: 'மதிப்பீடு' },
  draft: { en: 'Draft', ta: 'வரைவு' },
  sent: { en: 'Sent', ta: 'அனுப்பப்பட்டது' },
  partial: { en: 'Partially paid', ta: 'பகுதி செலுத்தப்பட்டது' },
  paid: { en: 'Paid', ta: 'செலுத்தப்பட்டது' },
  issued: { en: 'Issued', ta: 'வழங்கிய தேதி' },
  revised: { en: 'Revised', ta: 'திருத்தியது' },
  orderRef: { en: 'Order', ta: 'ஆர்டர்' },
  customer: { en: 'Customer ID', ta: 'வாடிக்கையாளர் எண்' },
  billTo: { en: 'Billed to', ta: 'பெறுநர்' },
  event: { en: 'Event', ta: 'நிகழ்வு' },
  description: { en: 'Description', ta: 'விவரம்' },
  amount: { en: 'Amount', ta: 'தொகை' },
  sessions: { en: 'sessions', ta: 'அமர்வுகள்' },
  hours: { en: 'h', ta: 'மணி நேரம்' },
  session: { en: 'session', ta: 'அமர்வு' },
  included: { en: 'Included', ta: 'அடங்கும்' },
  subtotal: { en: 'Subtotal', ta: 'கூட்டுத்தொகை' },
  total: { en: 'Total', ta: 'மொத்தம்' },
  received: { en: 'Received', ta: 'பெறப்பட்டது' },
  balance: { en: 'Balance due', ta: 'நிலுவைத் தொகை' },
  schedule: { en: 'Payment schedule', ta: 'கட்டண அட்டவணை' },
  advance: { en: 'Advance to confirm the date', ta: 'தேதியை உறுதி செய்ய முன்பணம்' },
  eventDue: { en: 'Balance, on or before the event date', ta: 'மீதித் தொகை, நிகழ்வு தேதிக்கு முன்போ அன்றோ' },
  deliveryDue: { en: 'Before album delivery', ta: 'ஆல்பம் ஒப்படைப்புக்கு முன்' },
  done: { en: 'Received', ta: 'பெறப்பட்டது' },
  payments: { en: 'Payments received', ta: 'பெறப்பட்ட கட்டணங்கள்' },
  noPayments: { en: 'No payments recorded yet.', ta: 'இன்னும் கட்டணம் எதுவும் பதிவாகவில்லை.' },
  upi: { en: 'UPI', ta: 'UPI' },
  bank: { en: 'Bank transfer', ta: 'வங்கிப் பரிமாற்றம்' },
  cash: { en: 'Cash at studio', ta: 'ஸ்டுடியோவில் ரொக்கம்' },
  payTo: { en: 'Pay to', ta: 'செலுத்த வேண்டிய கணக்கு' },
  synced: { en: 'Issued by the studio', ta: 'ஸ்டுடியோவால் வழங்கப்பட்டது' },
  thanks: { en: 'Thank you for trusting us with your memories.', ta: 'உங்கள் நினைவுகளை எங்களிடம் ஒப்படைத்தமைக்கு நன்றி.' },
  credit: { en: 'Credit / refund due', ta: 'திருப்பித் தர வேண்டியது' },
  creditNote: { en: 'Paid more than the bill. The studio refunds it or keeps it as credit, as you prefer.', ta: 'விலைப்பட்டியல் தொகையை விட அதிகமாகச் செலுத்தப்பட்டது. உங்கள் விருப்பப்படி ஸ்டுடியோ திருப்பித் தரும் அல்லது வரவாக வைக்கும்.' },
  refund: { en: 'Refund', ta: 'திருப்பிச் செலுத்தியது' },
  voided: { en: 'Voided', ta: 'ரத்து' },
  receipt: { en: 'Receipt', ta: 'ரசீது' },
  receiptFor: { en: 'Payment receipt', ta: 'கட்டண ரசீது' },
  refundVoucher: { en: 'Refund voucher', ta: 'திருப்பிச் செலுத்தும் சீட்டு' },
  receivedFrom: { en: 'Received from', ta: 'செலுத்தியவர்' },
  paidTo: { en: 'Paid to', ta: 'பெற்றவர்' },
  towards: { en: 'Towards', ta: 'எதற்காக' },
  date: { en: 'Date', ta: 'தேதி' },
  mode: { en: 'Mode', ta: 'முறை' },
  receiptNo: { en: 'Receipt no.', ta: 'ரசீது எண்' },
  billTotal: { en: 'Bill total', ta: 'மொத்தக் கட்டணம்' },
  paidSoFar: { en: 'Paid so far', ta: 'இதுவரை செலுத்தியது' },
  recordedBy: { en: 'Recorded by', ta: 'பதிவு செய்தவர்' },
  gstin: { en: 'GSTIN', ta: 'GSTIN' },
  sac: { en: 'SAC', ta: 'SAC' },
  gstNote: { en: 'Amounts in Indian rupees. Travel is estimated from the venue address and confirmed before the event.', ta: 'தொகைகள் இந்திய ரூபாயில். பயணச் செலவு மண்டப முகவரியை வைத்து மதிப்பிடப்பட்டு நிகழ்வுக்கு முன் உறுதி செய்யப்படும்.' },
}

const MILESTONE_LABEL: Record<MilestoneKey, keyof typeof copy> = { advance: 'advance', event: 'eventDue', delivery: 'deliveryDue' }

export function InvoiceDoc({ order, print = false, showPayments = true }: { order: Order; print?: boolean; showPayments?: boolean }) {
  const t = useT(copy)
  const c = useT(COMMON)
  const lang = useLang()
  const studio = useStore(s => s.cms.studio)
  const bank = useStore(s => s.cms.bank)
  const state = invoiceState(order)
  const paid = paidTotal(order)
  const due = balanceDue(order)
  const credit = creditDue(order)
  const cat = useStore(s => s.cms.catalogue)
  const split = gstSplit(order.quote.tax, order.invoice.gstPct)
  const ev = eventByKey(order.eventType)
  const q = order.quote
  const itemSections = q.sections.filter(s => !['adjustment', 'tax'].includes(s.key))
  const adjustments = q.sections.find(s => s.key === 'adjustment')
  const isQuote = state === 'draft' || state === 'sent'
  const plan = milestones(order)
  let row = 0

  return (
    <div>
      <div className="h-1.5 bg-gradient-to-r from-ruby-deep via-ruby to-ruby-bright" aria-hidden="true" />
      <div className="p-5 sm:p-6 md:p-10">
        {/* Header */}
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
          <div className="flex min-w-0 items-start gap-3">
            <LogoMark size={40} />
            <div className="min-w-0">
              <p className={`leading-tight ${lang === 'ta' ? 'font-accent text-[18px] font-semibold' : 'font-display text-[22px] font-semibold'}`}>{c.brand}</p>
              <p className="mt-1 max-w-[260px] text-[12.5px] leading-relaxed text-ink/50">{lang === 'ta' ? studio.addressTa : studio.addressEn}</p>
              <p className="text-[12.5px] text-ink/50 [overflow-wrap:anywhere]">
                {studio.phone} · {studio.email}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-2xl border hairline px-4 py-3 sm:block sm:rounded-none sm:border-0 sm:p-0 sm:text-right">
            <div>
              <p className="t-label text-ink/45">{isQuote ? t.quote : t.invoice}</p>
              <p className="mt-1 font-mono text-[19px] font-semibold tracking-tight sm:text-[22px]">{order.invoiceId}</p>
            </div>
            <Badge tone={state === 'paid' ? 'ruby' : state === 'partial' || state === 'sent' ? 'ink' : 'outline'} className="sm:mt-2">
              {state === 'paid' && <Icon name="check" size={12} strokeWidth={2.6} />}
              {t[state]}
            </Badge>
          </div>
        </div>

        {/* Meta */}
        <dl className="mt-6 grid grid-cols-2 gap-x-4 gap-y-4 rounded-2xl bg-fg/[0.025] p-4 text-[13px] sm:mt-8 sm:gap-x-6 sm:p-5 md:grid-cols-4">
          <Meta label={t.issued} value={formatDate(order.invoice.issuedAt, lang)} />
          <Meta label={order.invoice.revisedAt ? t.revised : t.orderRef} value={order.invoice.revisedAt ? formatDate(order.invoice.revisedAt, lang) : <span className="font-mono">{order.id}</span>} />
          <Meta label={t.customer} value={<span className="font-mono">{order.customerId}</span>} />
          {credit > 0 ? <Meta label={t.credit} value={<span className="text-ruby">{formatINR(credit)}</span>} /> : <Meta label={t.balance} value={<span className={due > 0 ? 'text-ruby' : ''}>{formatINR(due)}</span>} />}
        </dl>

        {/* Parties */}
        <div className="mt-6 grid gap-5 sm:mt-8 sm:grid-cols-2 sm:gap-6">
          <div>
            <p className="t-label text-ink/45">{t.billTo}</p>
            <p className="mt-2 text-[16px] font-semibold">{order.client.name}</p>
            <p className="text-[13.5px] text-ink/55">{order.client.contact}</p>
            {order.client.email && <p className="text-[13.5px] text-ink/55 [overflow-wrap:anywhere]">{order.client.email}</p>}
          </div>
          <div>
            <p className="t-label text-ink/45">{t.event}</p>
            <p className="mt-2 text-[16px] font-semibold">
              {ev?.name[lang]} · {formatDate(order.date, lang)}
            </p>
            <p className="text-[13.5px] text-ink/55">{[order.venueName, order.venueAddress].filter(Boolean).join(', ')}</p>
            <p className="text-[13.5px] text-ink/55">{districtName(order.district, lang)}</p>
          </div>
        </div>

        {/* Lines by section */}
        <div className="mt-8 sm:mt-9">
          <div className="flex justify-between border-b border-ink/10 pb-2.5 text-[11.5px] font-semibold uppercase tracking-[0.14em] text-ink/40">
            <span>{t.description}</span>
            <span>{t.amount}</span>
          </div>
          {itemSections.map(sec => (
            <div key={sec.key} className="border-b border-ink/[0.06] py-3">
              <div className="flex items-baseline justify-between gap-3">
                <p className="min-w-0 text-[12px] font-semibold uppercase tracking-[0.1em] text-ruby">
                  {sec.name[lang]}
                  {sec.key === 'crew' && <span className="ml-1.5 normal-case tracking-normal text-ink/45">· {cartHours(order.cart)} {t.hours}</span>}
                </p>
                <p className="shrink-0 text-[13px] font-semibold tabular-nums">{formatINR(sec.amount)}</p>
              </div>
              <ul className="mt-1.5">
                {sec.lines.map(l => (
                  <motion.li
                    key={`${sec.key}-${l.id ?? `${l.label.en}|${l.detail?.en ?? ''}`}`}
                    className="flex items-start justify-between gap-3 py-1.5 sm:gap-4"
                    initial={print ? false : { opacity: 0, x: -8 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.5, ease: EASE, delay: row++ * 0.03 }}
                  >
                    <span className="min-w-0">
                      <span className="block text-[14px] leading-snug sm:text-[14.5px]">{l.label[lang]}</span>
                      {l.detail && <span className="mt-0.5 block text-[12px] leading-snug text-ink/45">{l.detail[lang]}</span>}
                    </span>
                    <span className={`shrink-0 text-[14px] tabular-nums sm:text-[14.5px] ${l.kind === 'saving' ? 'font-semibold text-ruby' : l.amount === 0 ? 'text-ink/40' : 'text-ink/80'}`}>{l.amount === 0 ? t.included : formatINR(l.amount)}</span>
                  </motion.li>
                ))}
              </ul>
            </div>
          ))}

          <dl className="ml-auto mt-5 max-w-sm space-y-2.5 text-[14px] sm:text-[14.5px]">
            {(q.adjustments !== 0 || q.tax > 0) && (
              <div className="flex justify-between gap-4 text-ink/60">
                <dt>{t.subtotal}</dt>
                <dd className="tabular-nums">{formatINR(q.subtotal)}</dd>
              </div>
            )}
            {adjustments?.lines.map((l, i) => (
              <div key={i} className="flex justify-between gap-4 text-ink/70">
                <dt className="min-w-0">{l.label[lang]}</dt>
                <dd className={`shrink-0 tabular-nums ${l.amount < 0 ? 'text-ruby' : ''}`}>{l.amount < 0 ? '−' : '+'}{formatINR(Math.abs(l.amount))}</dd>
              </div>
            ))}
            {q.tax > 0 && (
              <>
                <div className="flex justify-between gap-4 text-ink/70">
                  <dt>CGST {split.half}%</dt>
                  <dd className="tabular-nums">{formatINR(split.cgst)}</dd>
                </div>
                <div className="flex justify-between gap-4 text-ink/70">
                  <dt>SGST {split.half}%</dt>
                  <dd className="tabular-nums">{formatINR(split.sgst)}</dd>
                </div>
              </>
            )}
            <div className="flex justify-between gap-4 border-t border-ink/10 pt-3">
              <dt className="font-semibold">{t.total}</dt>
              <dd className="font-semibold tabular-nums">{formatINR(q.total)}</dd>
            </div>
            <div className="flex justify-between gap-4 text-ink/60">
              <dt>{t.received}</dt>
              <dd className="tabular-nums">− {formatINR(paid)}</dd>
            </div>
            <div className="flex items-baseline justify-between gap-4 border-t border-ink/10 pt-3">
              <dt className="min-w-0 font-semibold">{credit > 0 ? t.credit : t.balance}</dt>
              <dd className={`shrink-0 font-display text-[24px] font-semibold tabular-nums sm:text-[28px] ${due > 0 || credit > 0 ? 'text-ruby' : 'text-ink'}`}>{formatINR(credit > 0 ? credit : due)}</dd>
            </div>
            {credit > 0 && <p className="text-[12.5px] leading-relaxed text-ink/55">{t.creditNote}</p>}
          </dl>
        </div>

        {/* Schedule */}
        <div className="mt-8 sm:mt-10">
          <p className="t-label text-ink/45">{t.schedule}</p>
          <ol className="mt-3 grid gap-2 sm:grid-cols-3">
            {plan.map((m, i) => (
              <li key={m.key} className={`rounded-2xl border p-3.5 ${m.done ? 'border-ruby/30 bg-ruby-soft/50' : 'hairline'}`}>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink/40">{i + 1} · {m.pct}%</span>
                  {m.done && <Icon name="check" size={14} strokeWidth={2.6} className="text-ruby" />}
                </div>
                <p className="mt-1.5 text-[15px] font-semibold tabular-nums">{formatINR(m.amount)}</p>
                <p className="mt-0.5 text-[12px] leading-snug text-ink/55">{t[MILESTONE_LABEL[m.key]]}</p>
                {!m.done && m.paid > 0 && <p className="mt-1 text-[11.5px] text-ruby">{formatINR(m.paid)} {t.done.toLowerCase()}</p>}
              </li>
            ))}
          </ol>
        </div>

        {/* Payments */}
        {showPayments && (
          <div className="mt-8 sm:mt-10">
            <p className="t-label text-ink/45">{t.payments}</p>
            {livePayments(order).length === 0 ? (
              <p className="mt-3 rounded-2xl border border-dashed border-ink/15 p-4 text-[13.5px] text-ink/50">{t.noPayments}</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {/* Voided entries stay in the admin ledger; the invoice shows what counts. */}
                {livePayments(order).map(p => (
                  <PaymentRow key={p.id} p={p} action={!print ? <ReceiptButton order={order} p={p} /> : undefined} />
                ))}
              </ul>
            )}
          </div>
        )}

        {/* Pay to + notes */}
        <div className="mt-8 grid gap-4 rounded-2xl bg-fg/[0.025] p-4 text-[12.5px] text-ink/60 sm:grid-cols-2 sm:p-5">
          <div>
            <p className="t-label text-ink/45">{t.payTo}</p>
            <p className="mt-1.5 font-medium text-ink/80">{bank.name}</p>
            <p>UPI · <span className="font-mono">{bank.upi}</span></p>
            <p>A/c <span className="font-mono">{bank.acc}</span> · IFSC <span className="font-mono">{bank.ifsc}</span></p>
          </div>
          <div>
            {order.invoice.note && <p className="mb-2 whitespace-pre-line text-ink/75">{order.invoice.note}</p>}
            {q.tax > 0 && (cat.gstin || cat.sac) && (
              <p className="mb-2 text-ink/75">
                {cat.gstin && <>{t.gstin} <span className="font-mono">{cat.gstin}</span></>}
                {cat.gstin && cat.sac && ' · '}
                {cat.sac && <>{t.sac} <span className="font-mono">{cat.sac}</span></>}
              </p>
            )}
            <p className="leading-relaxed">{t.gstNote}</p>
          </div>
        </div>

        {/* Footer */}
        <div className="mt-8 flex flex-col gap-3 border-t border-ink/[0.07] pt-5 text-[12.5px] text-ink/45 sm:mt-10 sm:flex-row sm:items-center sm:justify-between sm:pt-6">
          <span className="inline-flex items-center gap-1.5">
            <Icon name="receipt" size={13} />
            {t.synced} · {order.invoiceId}
          </span>
          <span className="italic-accent text-[15px] text-ink/60">{t.thanks}</span>
        </div>
      </div>
    </div>
  )
}

function Meta({ label, value }: { label: string; value: ReactNode }) {
  const lang = useLang()
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink/40">{label}</dt>
      <dd className={`mt-1 break-words font-medium text-ink/85 ${lang === 'ta' ? '' : 'md:truncate'}`}>{value}</dd>
    </div>
  )
}

export function PaymentRow({ p, action }: { p: Payment; action?: ReactNode }) {
  const t = useT(copy)
  const lang = useLang()
  const mode = p.mode === 'upi' ? t.upi : p.mode === 'bank' ? t.bank : t.cash
  const icon = p.kind === 'refund' ? 'refresh' : p.mode === 'cash' ? 'home' : p.mode === 'bank' ? 'building' : 'phone'
  const refund = p.kind === 'refund'
  return (
    <li className={`flex items-center gap-3 rounded-2xl border hairline p-3 sm:gap-3.5 sm:p-3.5 ${p.voided ? 'bg-fg/[0.02]' : ''}`}>
      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${p.voided ? 'bg-fg/[0.05] text-ink/35' : refund ? 'bg-fg/[0.06] text-ink/70' : 'bg-ruby-soft text-ruby'}`}>
        <Icon name={icon} size={17} />
      </span>
      <span className="min-w-0 flex-1">
        <span className={`block text-[14px] font-medium ${p.voided ? 'text-ink/45' : ''}`}>
          {refund ? `${t.refund} · ${mode}` : mode}
          {p.voided && <span className="ml-2 rounded-full bg-fg/[0.07] px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-ink/55">{t.voided}</span>}
        </span>
        <span className="block truncate text-[12.5px] text-ink/50">
          {formatDate(p.at, lang)}
          {p.note ? ` · ${p.note}` : ''}
          {p.voided ? ` · ${p.voided.reason}` : ''}
        </span>
      </span>
      <span className={`shrink-0 text-[15px] font-semibold tabular-nums ${p.voided ? 'text-ink/35 line-through' : ''}`}>{refund ? '−' : ''}{formatINR(p.amount)}</span>
      {action}
    </li>
  )
}

/** Prints one payment's receipt (or a refund's voucher) on its own, leaving the invoice out. */
export function ReceiptButton({ order, p, className = '' }: { order: Order; p: Payment; className?: string }) {
  const t = useT(copy)
  const [open, setOpen] = useState(false)
  useEffect(() => {
    if (!open) return
    document.body.classList.add('ttc-receipt')
    const done = () => {
      document.body.classList.remove('ttc-receipt')
      setOpen(false)
    }
    window.addEventListener('afterprint', done, { once: true })
    const id = requestAnimationFrame(() => window.print())
    return () => {
      cancelAnimationFrame(id)
      window.removeEventListener('afterprint', done)
      document.body.classList.remove('ttc-receipt')
    }
  }, [open])
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label={`${t.receipt} ${receiptNo(order, p)}`} title={t.receipt} className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-ink/40 transition hover:bg-fg/[0.06] hover:text-ink md:h-8 md:w-8 cursor-pointer ${className}`}>
        <Icon name="receipt" size={15} />
      </button>
      {open && createPortal(
        <div id="ttc-print" className="theme-light ttc-receipt">
          <style>{PRINT_CSS}</style>
          <PaymentReceipt order={order} p={p} />
        </div>,
        document.body,
      )}
    </>
  )
}

/** One payment as a plain black-on-white document. */
export function PaymentReceipt({ order, p }: { order: Order; p: Payment }) {
  const t = useT(copy)
  const c = useT(COMMON)
  const lang = useLang()
  const studio = useStore(s => s.cms.studio)
  const ev = eventByKey(order.eventType)
  const refund = p.kind === 'refund'
  const mode = p.mode === 'upi' ? t.upi : p.mode === 'bank' ? t.bank : t.cash
  const row = (label: string, value: ReactNode) => (
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, padding: '6px 0', borderBottom: '1px solid #eee' }}>
      <span style={{ color: '#666' }}>{label}</span>
      <span style={{ fontWeight: 500, textAlign: 'right' }}>{value}</span>
    </div>
  )
  return (
    <div style={{ fontFamily: 'system-ui, sans-serif', color: '#0a0a0b', fontSize: 13, maxWidth: 640, margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, borderBottom: '2px solid #0a0a0b', paddingBottom: 12 }}>
        <div>
          <p style={{ fontSize: 18, fontWeight: 600 }}>{c.brand}</p>
          <p style={{ color: '#666' }}>{lang === 'ta' ? studio.addressTa : studio.addressEn}</p>
          <p style={{ color: '#666' }}>{studio.phone} · {studio.email}</p>
        </div>
        <div style={{ textAlign: 'right' }}>
          <p style={{ fontSize: 11, letterSpacing: '0.12em', textTransform: 'uppercase', color: '#666' }}>{refund ? t.refundVoucher : t.receiptFor}</p>
          <p style={{ fontFamily: 'ui-monospace, monospace', fontSize: 16, fontWeight: 600 }}>{receiptNo(order, p)}</p>
        </div>
      </div>
      <p style={{ marginTop: 20, fontSize: 28, fontWeight: 600 }}>{refund ? '−' : ''}{formatINR(p.amount)}</p>
      <div style={{ marginTop: 12 }}>
        {row(refund ? t.paidTo : t.receivedFrom, `${order.client.name} · ${order.client.contact}`)}
        {row(t.towards, `${ev?.name[lang] ?? order.eventType}${order.date ? ` · ${formatDate(order.date, lang)}` : ''} · ${order.invoiceId} · ${order.id}`)}
        {row(t.date, formatDate(p.at, lang))}
        {row(t.mode, mode)}
        {p.note && row(refund ? t.refund : t.description, p.note)}
        {row(t.billTotal, formatINR(order.quote.total))}
        {row(t.paidSoFar, formatINR(paidTotal(order)))}
        {creditDue(order) > 0 ? row(t.credit, formatINR(creditDue(order))) : row(t.balance, formatINR(balanceDue(order)))}
        {p.by && row(t.recordedBy, p.by)}
      </div>
      <p style={{ marginTop: 24, color: '#666' }}>{t.thanks}</p>
    </div>
  )
}

/* Printing shows only a static copy of the invoice mounted directly under <body>. */
export const PRINT_CSS = `
#ttc-print { display: none; }
@media print {
  @page { margin: 12mm; }
  html, body { background: #fff !important; }
  body > *:not(#ttc-print) { display: none !important; }
  #ttc-print { display: block !important; }
  #ttc-print * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body.ttc-receipt #ttc-print:not(.ttc-receipt) { display: none !important; }
}`
