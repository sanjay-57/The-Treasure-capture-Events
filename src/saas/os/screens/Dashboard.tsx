import { useMemo } from 'react'
import { Link } from 'react-router'
import { Icon, type IconName } from '../../../components/Icon'
import { Button, EmptyState } from '../../../components/ui'
import { formatDate, pick, useLang, useT } from '../../../lib/i18n'
import { useTitle } from '../../../lib/ui'
import { StorageBar } from '../../../pages/admin/kit'
import { useCurrentStudio, useStudioStore } from '../../store'
import { formatBytes, storageBytes, studioCapBytes } from '../../usage'
import { StatusBadge } from '../../studio/shared'
import { WORK_STAGES, type WorkStage } from '../types'
import { STAGE_LABEL } from '../WorkStepper'
import { Kpi, Pill, useProjects } from './parts'

const copy = {
  title: { en: 'Home', ta: 'முகப்பு' },
  hello: { en: 'Today at', ta: 'இன்று' },
  needs: { en: 'Needs you', ta: 'உங்கள் கவனம் தேவை' },
  allClear: { en: 'Nothing waiting on you. New selections and requests show up here.', ta: 'உங்களுக்காக எதுவும் காத்திருக்கவில்லை. புதிய தேர்வுகளும் கோரிக்கைகளும் இங்கே தெரியும்.' },
  gotSel: { en: '{name} sent their selection', ta: '{name} தேர்வை அனுப்பினர்' },
  gotSelGo: { en: 'Get the chosen photos', ta: 'தேர்ந்த படங்களைப் பெறு' },
  reopen: { en: '{name} asked to change their selection', ta: '{name} தேர்வை மாற்றக் கேட்டனர்' },
  reopenGo: { en: 'Reopen or reply', ta: 'மீண்டும் திற அல்லது பதில்' },
  late: { en: '{name}: choosing time ended {date}', ta: '{name}: தேர்வுக் காலம் {date} அன்று முடிந்தது' },
  lateGo: { en: 'Extend or remind', ta: 'நீட்டி அல்லது நினைவூட்டு' },
  poses: { en: '{name} has not chosen poses yet', ta: '{name} இன்னும் போஸ் தேர்வு செய்யவில்லை' },
  posesGo: { en: 'Open pose list', ta: 'போஸ் பட்டியலைத் திற' },
  active: { en: 'Active events', ta: 'செயலில் உள்ள நிகழ்வுகள்' },
  awaitingSel: { en: 'Galleries awaiting selection', ta: 'தேர்வுக்குக் காத்திருக்கும் காட்சியகங்கள்' },
  received: { en: 'Selections received', ta: 'பெறப்பட்ட தேர்வுகள்' },
  awaitingPoses: { en: 'Poses awaiting choice', ta: 'தேர்வுக்குக் காத்திருக்கும் போஸ்கள்' },
  recent: { en: 'Recent events', ta: 'சமீபத்திய நிகழ்வுகள்' },
  all: { en: 'All events', ta: 'அனைத்தும்' },
  noGallery: { en: 'No gallery', ta: 'காட்சியகம் இல்லை' },
  posesSent: { en: 'Poses sent', ta: 'போஸ்கள் அனுப்பப்பட்டன' },
  posesDone: { en: 'Poses chosen', ta: 'போஸ்கள் தேர்வானது' },
  newProject: { en: 'New event', ta: 'புதிய நிகழ்வு' },
  noProjects: { en: 'Start with your first event', ta: 'உங்கள் முதல் நிகழ்வுடன் தொடங்குங்கள்' },
  storage: { en: 'Proof storage', ta: 'சேமிப்பு' },
  storageAllowed: { en: 'Allowed', ta: 'அனுமதி' },
  storageUsed: { en: 'Used', ta: 'பயன்பாட்டில்' },
  storageLeft: { en: 'Left', ta: 'மீதம்' },
  storageNone: { en: 'No limit', ta: 'வரம்பு இல்லை' },
  storageHint: { en: 'Gallery previews only. RAWs stay on your disks.', ta: 'காட்சியக முன்னோட்டங்கள் மட்டும். RAW உங்கள் வட்டுகளில்.' },
  storageNear: { en: 'Almost full. Archive finished galleries to free space.', ta: 'கிட்டத்தட்ட நிரம்பியது. முடிந்த காட்சியகங்களைக் காப்பகப்படுத்தி இடம் விடுவிக்கவும்.' },
  storageFull: { en: 'Full. New uploads are paused: archive finished galleries or ask TTC for more space.', ta: 'நிரம்பியது. புதிய பதிவேற்றம் நின்றது: முடிந்த காட்சியகங்களைக் காப்பகப்படுத்தவும் அல்லது TTC-யிடம் கூடுதல் இடம் கேட்கவும்.' },
  storageMore: { en: 'Plan & storage', ta: 'திட்டம் & சேமிப்பு' },
  noProjectsB: { en: 'Add an event for each client. It comes with a Select gallery for photo choosing and a pose list.', ta: 'ஒவ்வொரு வாடிக்கையாளருக்கும் ஒரு நிகழ்வு சேர்க்கவும். அதில் ஆல்பத் தேர்வுக் காட்சியகமும் போஸ் தேர்வும் இருக்கும்.' },
}

const CLOSED = new Set(['delivered', 'completed', 'cancelled'])
const fill = (s: string, v: Record<string, string>) => s.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '')

interface Need { key: string; icon: IconName; text: string; action: string; to: string; urgent?: boolean }

/** The eight work stages as dots, crimson up to the current one. */
function StageDots({ stage = 'booked', label }: { stage?: WorkStage; label: string }) {
  const at = Math.max(0, WORK_STAGES.indexOf(stage))
  return (
    <span className="flex items-center gap-2" title={label}>
      <span aria-hidden className="flex items-center gap-[3px]">
        {WORK_STAGES.map((s, i) => (
          <span key={s} className={`h-1.5 w-1.5 rounded-full ${i <= at ? 'bg-ruby' : 'bg-fg/15'} ${i === at ? 'ring-2 ring-ruby/25' : ''}`} />
        ))}
      </span>
      <span className="truncate text-[12px] text-ink/55">{label}</span>
    </span>
  )
}

export default function Dashboard() {
  const t = useT(copy)
  const lang = useLang()
  useTitle(copy.title)
  const studio = useCurrentStudio()!
  const projects = useProjects()
  const galleries = useStudioStore(s => s.events)
  const proofs = useStudioStore(s => s.proofs)
  const plans = useStudioStore(s => s.plans)
  const used = useMemo(() => storageBytes(studio.id, galleries, proofs), [studio.id, galleries, proofs])
  const cap = studioCapBytes(studio, plans)
  const share = cap ? used / cap : 0

  const data = useMemo(() => {
    const linked = new Set(projects.map(p => p.galleryEventId).filter(Boolean))
    const mine = galleries.filter(e => e.studioId === studio.id && linked.has(e.id))
    const own = galleries.filter(e => e.studioId === studio.id)
    const now = Date.now()
    const needs: Need[] = []
    for (const g of own) {
      const name = g.clientNames || g.title
      if (g.reopenAskedAt) needs.push({ key: `r${g.id}`, icon: 'refresh', text: fill(t.reopen, { name }), action: t.reopenGo, to: `/studio/galleries/${g.id}`, urgent: true })
      else if (g.status === 'submitted') needs.push({ key: `s${g.id}`, icon: 'heart', text: fill(t.gotSel, { name }), action: t.gotSelGo, to: `/studio/galleries/${g.id}`, urgent: true })
      else if (g.status === 'open' && g.deadline && new Date(g.deadline).getTime() < now) needs.push({ key: `d${g.id}`, icon: 'clock', text: fill(t.late, { name, date: formatDate(g.deadline, lang) }), action: t.lateGo, to: `/studio/galleries/${g.id}` })
    }
    for (const p of projects) {
      if (p.poses?.sentAt && !p.poses.submittedAt && p.features?.poses !== false && !CLOSED.has(p.status)) {
        needs.push({ key: `p${p.id}`, icon: 'camera', text: fill(t.poses, { name: p.clientNames || p.name }), action: t.posesGo, to: `/studio/events/${p.id}?tab=poses` })
      }
    }
    return {
      needs,
      active: projects.filter(p => !CLOSED.has(p.status)).length,
      awaitingSel: mine.filter(e => e.status === 'open').length,
      received: mine.filter(e => e.status === 'submitted').length,
      awaitingPoses: projects.filter(p => p.poses?.sentAt && !p.poses.submittedAt && p.features?.poses !== false).length,
      recent: [...projects].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 8),
    }
  }, [projects, galleries, studio.id, t, lang])

  return (
    <div>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="t-label text-ink/45">{formatDate(new Date().toISOString(), lang, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
          <h1 className="mt-2 font-display text-[28px] font-normal leading-[1.1] tracking-[-0.01em] text-ink md:text-[36px]">
            {t.hello} <em className="text-ruby">{studio.name}.</em>
          </h1>
        </div>
        <Button to="/studio/events?new=1" variant="ink" iconLeft="plus">{t.newProject}</Button>
      </header>

      <section className="mt-8" aria-labelledby="needs-h">
        <h2 id="needs-h" className="t-label flex items-center gap-2 text-ink/45">
          {t.needs}
          {data.needs.length > 0 && <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-ruby px-1.5 text-[11px] font-medium tabular-nums tracking-normal text-white">{data.needs.length}</span>}
        </h2>
        {data.needs.length === 0 ? (
          <p className="mt-3 flex items-center gap-2.5 rounded-[20px] border border-ink/[0.08] bg-white px-4 py-3.5 text-[14px] text-ink/55">
            <Icon name="check" size={16} className="shrink-0 text-ink/40" />{t.allClear}
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-ink/[0.06] overflow-hidden rounded-[20px] border border-ink/[0.08] bg-white">
            {data.needs.map(n => (
              <li key={n.key}>
                <Link to={n.to} className="group flex min-h-14 items-center gap-3 px-4 py-3 transition-colors duration-200 hover:bg-fg/[0.03]">
                  <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${n.urgent ? 'bg-ruby text-white' : 'bg-fg/[0.06] text-ink/70'}`}><Icon name={n.icon} size={16} /></span>
                  <span className="min-w-0 flex-1 text-[14px] leading-snug text-ink">{n.text}</span>
                  <span className="hidden shrink-0 items-center gap-1 text-[13px] font-medium text-ink/60 group-hover:text-ink sm:inline-flex">{n.action}<Icon name="arrowRight" size={14} /></span>
                  <Icon name="chevronRight" size={16} className="shrink-0 text-ink/35 sm:hidden" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="mt-6 grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Kpi label={t.active} value={data.active} to="/studio/events" />
        <Kpi label={t.awaitingSel} value={data.awaitingSel} to="/studio/galleries" />
        <Kpi label={t.received} value={data.received} to="/studio/galleries" tone={data.received > 0 ? 'red' : 'default'} />
        <Kpi label={t.awaitingPoses} value={data.awaitingPoses} to="/studio/events" />
      </div>

      <div className="mt-3 rounded-[20px] border border-ink/[0.08] bg-white px-4 py-4">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <p className="t-label text-ink/45">{t.storage}</p>
          <Link to="/studio/account" className="text-[12.5px] font-medium text-ink/55 hover:text-ink">{t.storageMore}</Link>
        </div>
        <dl className="mt-2 grid grid-cols-3 gap-3">
          {[
            { k: t.storageAllowed, v: cap ? formatBytes(cap) : t.storageNone },
            { k: t.storageUsed, v: cap ? `${formatBytes(used)} · ${Math.round(share * 100)}%` : formatBytes(used) },
            { k: t.storageLeft, v: cap ? formatBytes(Math.max(0, cap - used)) : t.storageNone, tone: share >= 1 ? 'text-ruby' : share >= 0.8 ? 'text-amber-700 dark:text-amber-400' : 'text-ink' },
          ].map(x => (
            <div key={x.k} className="min-w-0">
              <dt className="text-[12px] text-ink/45">{x.k}</dt>
              <dd className={`mt-0.5 truncate font-display text-[17px] tabular-nums tracking-tight sm:text-[22px] ${x.tone ?? 'text-ink'}`}>{x.v}</dd>
            </div>
          ))}
        </dl>
        <StorageBar used={used} cap={cap} className="mt-3" />
        <p className={`mt-1.5 text-[12px] ${share >= 1 ? 'text-ruby' : share >= 0.8 ? 'text-amber-700 dark:text-amber-400' : 'text-ink/45'}`}>{share >= 1 ? t.storageFull : share >= 0.8 ? t.storageNear : t.storageHint}</p>
      </div>

      {projects.length === 0 ? (
        <div className="mt-8"><EmptyState icon="book" title={t.noProjects} body={t.noProjectsB} action={<Button to="/studio/events?new=1" variant="ink" iconLeft="plus">{t.newProject}</Button>} /></div>
      ) : (
        <section className="mt-8" aria-labelledby="recent-h">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="recent-h" className="t-label text-ink/45">{t.recent}</h2>
            <Link to="/studio/events" className="text-[13px] font-medium text-ink/55 hover:text-ink">{t.all}</Link>
          </div>
          <ul className="mt-3 divide-y divide-ink/[0.06] overflow-hidden rounded-[20px] border border-ink/[0.08] bg-white">
            {data.recent.map(p => {
              const g = p.galleryEventId ? galleries.find(e => e.id === p.galleryEventId) : undefined
              const stage = p.stage ?? 'booked'
              return (
                <li key={p.id}>
                  <Link to={`/studio/events/${p.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 transition-colors duration-200 hover:bg-fg/[0.03]">
                    <span className="min-w-0 flex-1 basis-48">
                      <span className="block truncate text-[14.5px] font-medium text-ink">{p.name}</span>
                      <span className="block truncate text-[12.5px] text-ink/50">{p.clientNames}</span>
                    </span>
                    <span className="min-w-0 basis-40"><StageDots stage={stage} label={pick(lang, STAGE_LABEL[stage])} /></span>
                    <span className="flex shrink-0 items-center gap-1.5">
                      {g ? <StatusBadge status={g.status} /> : <Pill>{t.noGallery}</Pill>}
                      {p.poses?.submittedAt ? <Pill tone="green">{t.posesDone}</Pill> : p.poses?.sentAt ? <Pill tone="blue">{t.posesSent}</Pill> : null}
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </section>
      )}
    </div>
  )
}
