import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { Icon } from '../../components/Icon'
import { Button, EmptyState } from '../../components/ui'
import { MiniSelect, SearchInput, relTime } from '../../pages/admin/kit'
import { formatDate, useLang, useT } from '../../lib/i18n'
import { useCurrentStudio, useStudioStore } from '../store'
import type { EventStatus, Proof } from '../types'
import { daysLeft as termDaysLeft, formatBytes, monthKey, planOf } from '../usage'
import { STATUS_LABEL, daysLeft } from './shared'
import { eventsOf } from '../scope'
import { useProofSrc } from '../blobs'
import { EASE, StatusPill } from '../brand/index'

const copy = {
  // Same name as the studio nav item.
  title: { en: 'Select', ta: 'தேர்வு' },
  eyebrow: { en: 'Photo selection', ta: 'படத் தேர்வு' },
  lead: { en: 'Every gallery,', ta: 'ஒவ்வொரு காட்சியகமும்,' },
  leadEm: { en: 'one look.', ta: 'ஒரே பார்வையில்.' },
  new: { en: 'New event', ta: 'புதிய நிகழ்வு' },
  search: { en: 'Search couple, title, phone…', ta: 'தம்பதி, தலைப்பு, தொலைபேசி தேடு…' },
  status: { en: 'Status', ta: 'நிலை' },
  all: { en: 'All', ta: 'அனைத்தும்' },
  usage: { en: 'galleries opened this month', ta: 'இந்த மாதம் திறந்த காட்சியகங்கள்' },
  daysLeft: { en: 'days left in your plan', ta: 'திட்டத்தில் மீதமுள்ள நாட்கள்' },
  noProofs: { en: 'No proofs yet', ta: 'இன்னும் படங்கள் இல்லை' },
  plan: { en: 'plan', ta: 'திட்டம்' },
  proofs: { en: 'proofs', ta: 'படங்கள்' },
  chosen: { en: 'chosen', ta: 'தேர்வு' },
  left: { en: 'days left', ta: 'நாட்கள் மீதம்' },
  overdue: { en: 'Past deadline', ta: 'காலக்கெடு முடிந்தது' },
  last: { en: 'Last activity', ta: 'கடைசி செயல்பாடு' },
  none: { en: 'No events yet', ta: 'இன்னும் நிகழ்வுகள் இல்லை' },
  noneB: { en: 'Create an event, drop the card folder in, and send the link to your couple.', ta: 'ஒரு நிகழ்வை உருவாக்கி, கார்டு கோப்புறையை இட்டு, இணைப்பைத் தம்பதியருக்கு அனுப்புங்கள்.' },
  noMatch: { en: 'Nothing matches', ta: 'பொருந்துவது இல்லை' },
}

const FILTERS: (EventStatus | 'all')[] = ['all', 'draft', 'uploading', 'open', 'submitted', 'closed', 'archived']

export default function Events() {
  const t = useT(copy)
  const lang = useLang()
  const studio = useCurrentStudio()!
  const allEvents = useStudioStore(s => s.events)
  const proofs = useStudioStore(s => s.proofs)
  const picks = useStudioStore(s => s.picks)
  const activity = useStudioStore(s => s.activity)
  const plans = useStudioStore(s => s.plans)
  const [q, setQ] = useState('')
  const [status, setStatus] = useState<EventStatus | 'all'>('all')

  const events = useMemo(() => eventsOf(allEvents, studio.id), [allEvents, studio.id])
  const stats = useMemo(() => {
    const m = new Map<string, { count: number; bytes: number }>()
    for (const p of proofs) {
      const x = m.get(p.eventId) ?? { count: 0, bytes: 0 }
      x.count++
      x.bytes += p.bytes
      m.set(p.eventId, x)
    }
    const last = new Map<string, string>()
    for (const a of activity) if ((last.get(a.eventId) ?? '') < a.at) last.set(a.eventId, a.at)
    return { m, last }
  }, [proofs, activity])
  const covers = useMemo(() => {
    const c = new Map<string, Proof[]>()
    for (const p of proofs) {
      const list = c.get(p.eventId) ?? []
      if (list.length < 3) c.set(p.eventId, [...list, p])
    }
    return c
  }, [proofs])

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return events
      .filter(e => status === 'all' || e.status === status)
      .filter(e => !needle || [e.title, e.clientNames, e.clientPhone, e.code].some(v => v.toLowerCase().includes(needle)))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  }, [events, q, status])

  const plan = planOf(plans, studio.sub.plan)
  const month = monthKey(new Date())
  const used = events.filter(e => e.openedAt && monthKey(e.openedAt) === month).length
  const left = termDaysLeft(studio)

  return (
    <div>
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="t-label text-ink/45">{t.eyebrow}</p>
          <h1 className="mt-2 font-display text-[28px] font-normal leading-[1.1] tracking-[-0.01em] text-ink md:text-[36px]">
            {t.lead} <em className="text-ruby">{t.leadEm}</em>
          </h1>
        </div>
        <Button to="/studio/galleries/new" variant="ink" iconLeft="plus">{t.new}</Button>
      </header>

      <p className="mb-6 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-ink/55">
        <span><b className="font-display text-[17px] font-normal tabular-nums text-ink">{used}</b> {t.usage}</span>
        <span aria-hidden className="text-ink/25">·</span>
        <span className={left <= 7 ? 'text-amber-700 dark:text-amber-400' : ''}><b className={`font-display text-[17px] font-normal tabular-nums ${left <= 7 ? '' : 'text-ink'}`}>{left}</b> {t.daysLeft}</span>
        <span aria-hidden className="text-ink/25">·</span>
        <Link to="/studio/account" className="inline-flex min-h-11 items-center font-medium text-ink/55 underline-offset-4 hover:text-ink hover:underline">{plan.name} {t.plan}</Link>
      </p>

      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center">
        <SearchInput value={q} onChange={setQ} placeholder={t.search} className="sm:max-w-sm sm:flex-1" />
        <MiniSelect label={t.status} icon="filter" value={status} onChange={setStatus} options={FILTERS.map(f => ({ value: f, label: f === 'all' ? t.all : STATUS_LABEL[f][lang] }))} />
      </div>

      {events.length === 0 ? (
        <EmptyState icon="image" title={t.none} body={t.noneB} action={<Button to="/studio/galleries/new" variant="ink" iconLeft="plus">{t.new}</Button>} />
      ) : shown.length === 0 ? (
        <EmptyState icon="search" title={t.noMatch} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map(e => {
            const s = stats.m.get(e.id) ?? { count: 0, bytes: 0 }
            const chosen = (picks[e.id] ?? []).length
            const dl = daysLeft(e.deadline)
            const live = e.status === 'open'
            return (
              <Link key={e.id} to={`/studio/galleries/${e.id}`} style={{ transitionTimingFunction: EASE }} className="group flex flex-col overflow-hidden rounded-[20px] border border-ink/[0.08] bg-white transition-colors duration-200 hover:border-ink/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ruby">
                <CoverStrip proofs={covers.get(e.id) ?? []} empty={t.noProofs} />
                <div className="flex flex-1 flex-col p-4 sm:p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-display text-[19px] leading-tight text-ink">{e.title}</p>
                      <p className="mt-1 truncate text-[12.5px] text-ink/50">{formatDate(e.date, lang)} · {s.count} {t.proofs} · {formatBytes(s.bytes)}</p>
                    </div>
                    <StatusPill status={e.status} className="shrink-0" />
                  </div>
                  <div className="mt-4 flex items-baseline justify-between gap-2 text-[12px] text-ink/50">
                    <span className="t-label text-ink/45">{t.chosen}</span>
                    <span className="tabular-nums"><b className="font-display text-[17px] font-normal text-ink">{chosen}</b> / {e.quota}</span>
                  </div>
                  <QuotaBar value={chosen / Math.max(1, e.quota)} />
                  <div className="mt-4 flex items-center justify-between gap-2 border-t border-ink/[0.06] pt-3 text-[12px] text-ink/50">
                    <span className="flex min-w-0 items-center gap-1.5"><Icon name="clock" size={13} className="shrink-0" /><span className="truncate">{t.last}: {relTime(stats.last.get(e.id), lang)}</span></span>
                    {live && <span className={`shrink-0 tabular-nums ${dl < 0 ? 'font-medium text-ruby' : dl <= 2 ? 'text-amber-700 dark:text-amber-400' : 'text-ink/70'}`}>{dl < 0 ? t.overdue : `${dl} ${t.left}`}</span>}
                  </div>
                </div>
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}

/** The first three proofs as a cover strip; empty frames until the upload starts. */
function CoverStrip({ proofs, empty }: { proofs: Proof[]; empty: string }) {
  return (
    <div className="relative grid aspect-[3/1] grid-cols-3 gap-px bg-ink/[0.06]">
      {[0, 1, 2].map(i => <Cover key={i} proof={proofs[i]} />)}
      {proofs.length === 0 && <span className="absolute inset-0 flex items-center justify-center text-[12px] text-ink/40">{empty}</span>}
    </div>
  )
}

function Cover({ proof }: { proof?: Proof }) {
  const src = useProofSrc(proof, 'thumb')
  return (
    <div className="overflow-hidden bg-fg/[0.04]">
      {src && <img src={src} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" style={{ transitionTimingFunction: EASE }} />}
    </div>
  )
}

/** Chosen against quota: crimson while choosing, ink once the quota is met. */
function QuotaBar({ value }: { value: number }) {
  const v = Math.max(0, Math.min(1, value))
  return (
    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-fg/[0.07]">
      <div className={`h-full rounded-full transition-[width] duration-700 ${v >= 1 ? 'bg-ink' : 'bg-ruby'}`} style={{ width: `${v * 100}%`, transitionTimingFunction: EASE }} />
    </div>
  )
}
