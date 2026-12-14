import { useMemo } from 'react'
import { Icon } from '../../components/Icon'
import { MODE_LABEL, Progress, StorageBar, waHref } from '../../pages/admin/kit'
import { formatDate, formatINR, useLang, useT } from '../../lib/i18n'
import { useTitle } from '../../lib/ui'
import { EASE, PRODUCT } from '../brand/index'
import { useCurrentStudio, useStudioStore } from '../store'
import { planTotal } from '../types'
import { daysLeft, formatBytes, planOf, storageBytes, studioCapBytes } from '../usage'
import { PayToTTC, Stat, TTC_SUPPORT_WA } from './shared'
import { termsOf } from '../scope'

const copy = {
  title: { en: 'Subscription', ta: 'சந்தா' },
  lead: { en: 'Your plan,', ta: 'உங்கள் திட்டம்,' },
  leadEm: { en: 'at a glance.', ta: 'ஒரே பார்வையில்.' },
  used: { en: 'used', ta: 'பயன்பாடு' },
  cap: { en: 'plan limit', ta: 'வரம்பு' },
  free: { en: 'free', ta: 'மீதம்' },
  selected: { en: 'Next', ta: 'அடுத்தது' },
  eyebrow: { en: PRODUCT.name, ta: PRODUCT.name },
  plan: { en: 'Subscription', ta: 'சந்தா' },
  current: { en: 'Current plan', ta: 'தற்போதைய திட்டம்' },
  paidUntil: { en: 'Paid until', ta: 'செல்லுபடியாகும் நாள்' },
  daysLeft: { en: 'Days left', ta: 'மீதமுள்ள நாட்கள்' },
  daysHint: { en: 'in this term', ta: 'இந்தக் காலத்தில்' },
  storage: { en: 'Proof storage', ta: 'படச் சேமிப்பு' },
  storageHint: { en: 'previews only; RAWs stay on your disks', ta: 'முன்னோட்டங்கள் மட்டும்; RAW உங்கள் வட்டுகளில்' },
  perMonth: { en: '/ month', ta: '/ மாதம்' },
  total: { en: 'total', ta: 'மொத்தம்' },
  tiers: { en: 'Plans', ta: 'திட்டங்கள்' },
  next: { en: 'Next renewal', ta: 'அடுத்த புதுப்பிப்பு' },
  pick: { en: 'Pick the plan for your next payment. The current term is not changed.', ta: 'அடுத்த கட்டணத்திற்கான திட்டத்தைத் தேர்வு செய்யுங்கள். தற்போதைய காலம் மாறாது.' },
  history: { en: 'Payments', ta: 'கட்டணங்கள்' },
  period: { en: 'Period', ta: 'காலம்' },
  amount: { en: 'Amount', ta: 'தொகை' },
  noTerms: { en: 'No payments yet.', ta: 'இன்னும் கட்டணம் இல்லை.' },
  howPay: { en: 'Pay by UPI or bank transfer, then send us the reference on WhatsApp. Our team confirms it, usually the same day, and your term is extended from its end date.', ta: 'UPI அல்லது வங்கிப் பரிமாற்றம் மூலம் செலுத்தி, குறிப்பு எண்ணை வாட்ஸ்அப்பில் அனுப்புங்கள். பொதுவாக அதே நாளில் உறுதிசெய்வோம்; உங்கள் காலம் முடிவுத் தேதியிலிருந்து நீட்டிக்கப்படும்.' },
  renew: { en: 'Ask to renew on WhatsApp', ta: 'புதுப்பிக்க வாட்ஸ்அப்பில் கேளுங்கள்' },
}

export default function Account() {
  const t = useT(copy)
  const lang = useLang()
  useTitle(copy.title)
  const studio = useCurrentStudio()!
  const plans = useStudioStore(s => s.plans)
  const events = useStudioStore(s => s.events)
  const proofs = useStudioStore(s => s.proofs)
  const terms = useStudioStore(s => s.terms)
  const changePlan = useStudioStore(s => s.changePlan)

  const plan = planOf(plans, studio.sub.plan)
  const bytes = storageBytes(studio.id, events, proofs)
  const cap = studioCapBytes(studio, plans)
  const left = daysLeft(studio)
  const mine = useMemo(() => termsOf(terms, studio.id).sort((a, b) => b.paidAt.localeCompare(a.paidAt)), [terms, studio.id])

  const payMsg = `${studio.name} (${studio.phone}): I would like to renew ${PRODUCT.name} for ${plan.name} (${formatINR(planTotal(plan))}).`
  const card = 'rounded-[20px] border border-ink/[0.08] bg-white'
  const free = cap ? Math.max(0, cap - bytes) : undefined

  return (
    <div>
      <header className="mb-8">
        <p className="t-label text-ink/45">{t.eyebrow}</p>
        <h1 className="mt-2 font-display text-[28px] font-normal leading-[1.1] tracking-[-0.01em] text-ink md:text-[36px]">
          {t.lead} <em className="text-ruby">{t.leadEm}</em>
        </h1>
      </header>

      <div className="grid grid-cols-1 gap-6 [&>*]:min-w-0">
        <section className={`${card} grid gap-6 p-5 sm:p-6 md:grid-cols-[1fr_1fr_1.4fr]`}>
          <Stat label={t.paidUntil} value={studio.sub.endsAt ? formatDate(studio.sub.endsAt, lang) : '—'} hint={`${t.current}: ${plan.name}`} />
          <div className="min-w-0">
            <Stat label={t.daysLeft} value={<span className={left <= 7 ? 'text-amber-700 dark:text-amber-400' : ''}>{left}</span>} hint={t.daysHint} />
            <Progress value={Math.min(1, left / (plan.months * 30.4))} className="mt-2" />
          </div>
          <div className="min-w-0">
            <p className="t-label text-ink/45">{t.storage}</p>
            <div className="mt-1 grid grid-cols-3 gap-3">
              <Figure label={t.used} value={formatBytes(bytes)} />
              <Figure label={t.cap} value={cap ? formatBytes(cap) : '—'} />
              <Figure label={t.free} value={free !== undefined ? formatBytes(free) : '—'} />
            </div>
            <StorageBar used={bytes} cap={cap} className="mt-2" />
            <p className="mt-1.5 text-[12px] text-ink/45">{t.storageHint}</p>
          </div>
        </section>

        <section>
          <p className="t-label text-ink/45">{t.next}</p>
          <p className="mb-4 mt-1 text-[13px] text-ink/55">{t.pick}</p>
          <div className="grid gap-4 sm:grid-cols-3">
            {plans.map(p => {
              const on = p.key === plan.key
              return (
                <button key={p.key} type="button" aria-pressed={on} onClick={() => changePlan(studio.id, p.key)} style={{ transitionTimingFunction: EASE }} className={`flex min-h-11 cursor-pointer flex-col rounded-[20px] border bg-white p-5 text-left transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ruby ${on ? 'border-ink' : 'border-ink/[0.08] hover:border-ink/30'}`}>
                  <span className="flex items-center justify-between gap-2">
                    <span className="t-label text-ink/55">{p.name}</span>
                    {on && <span className="inline-flex items-center gap-1 rounded-full border border-ink px-2.5 py-[3px] text-[11.5px] font-medium text-ink"><Icon name="check" size={11} strokeWidth={2} />{t.selected}</span>}
                  </span>
                  <span className="mt-4 font-display text-[30px] font-normal leading-none tabular-nums text-ink">{formatINR(p.pricePerMonth)}</span>
                  <span className="mt-1 text-[12.5px] text-ink/50">{t.perMonth}</span>
                  <span className="mt-4 border-t border-ink/[0.06] pt-3 text-[13px] tabular-nums text-ink/70">{formatINR(planTotal(p))} {t.total}</span>
                </button>
              )
            })}
          </div>
        </section>

        <section className={`${card} grid gap-5 p-5 sm:p-6 md:grid-cols-[1fr_auto] md:items-center`}>
          <div className="min-w-0">
            <PayToTTC />
            <p className="mt-3 max-w-xl text-[13px] leading-relaxed text-ink/55">{t.howPay}</p>
          </div>
          <a href={waHref(TTC_SUPPORT_WA, payMsg)} target="_blank" rel="noreferrer" style={{ transitionTimingFunction: EASE }} className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-[12px] bg-ruby px-5 text-sm font-medium text-white transition-colors duration-200 hover:bg-ruby-deep">
            <Icon name="whatsapp" size={17} />{t.renew}
          </a>
        </section>

        <section className={`${card} p-5 sm:p-6`}>
          <p className="t-label mb-3 text-ink/45">{t.history}</p>
          {mine.length === 0 ? (
            <p className="text-[13.5px] text-ink/50">{t.noTerms}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[420px] text-left text-[13.5px]">
                <thead className="t-label text-ink/45">
                  <tr><th className="py-2 font-medium">{t.tiers}</th><th className="py-2 font-medium">{t.period}</th><th className="py-2 text-right font-medium">{t.amount}</th></tr>
                </thead>
                <tbody className="divide-y divide-ink/[0.06]">
                  {mine.map(x => (
                    <tr key={x.id}>
                      <td className="py-2.5 text-ink">{planOf(plans, x.plan).name} <span className="text-ink/45">· {MODE_LABEL[x.mode][lang]}</span></td>
                      <td className="py-2.5 text-ink/70">{formatDate(x.from, lang)} → {formatDate(x.to, lang)}</td>
                      <td className={`py-2.5 text-right font-medium tabular-nums ${x.voidedAt ? 'text-ink/40 line-through' : 'text-ink'}`}>{formatINR(x.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

      </div>
    </div>
  )
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <p className="truncate font-display text-[20px] font-normal tabular-nums leading-tight text-ink">{value}</p>
      <p className="mt-0.5 text-[11.5px] text-ink/45">{label}</p>
    </div>
  )
}
