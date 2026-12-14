import { useMemo } from 'react'
import { Link } from 'react-router'
import { Icon } from '../../../components/Icon'
import { Button, EmptyState } from '../../../components/ui'
import { formatDate, pick, useLang, useT } from '../../../lib/i18n'
import { useTitle } from '../../../lib/ui'
import { PageHeader, Panel, StorageBar } from '../../../pages/admin/kit'
import { useCurrentStudio, useStudioStore } from '../../store'
import { formatBytes, storageBytes, studioCapBytes } from '../../usage'
import { StatusBadge } from '../../studio/shared'
import { PROJECT_STATUS } from './copy'
import { Kpi, Pill, useProjects } from './parts'

const copy = {
  title: { en: 'Dashboard', ta: 'முகப்பு' },
  hello: { en: 'Today at', ta: 'இன்று' },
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
  storage: { en: 'Storage', ta: 'சேமிப்பு' },
  storageAllowed: { en: 'Allowed', ta: 'அனுமதி' },
  storageUsed: { en: 'Used', ta: 'பயன்பாட்டில்' },
  storageLeft: { en: 'Left', ta: 'மீதம்' },
  storageNone: { en: 'No limit', ta: 'வரம்பு இல்லை' },
  storageHint: { en: 'Gallery previews only. RAWs stay on your disks.', ta: 'காட்சியக முன்னோட்டங்கள் மட்டும். RAW உங்கள் வட்டுகளில்.' },
  storageNear: { en: 'Almost full. Archive finished galleries to free space.', ta: 'கிட்டத்தட்ட நிரம்பியது. முடிந்த காட்சியகங்களைக் காப்பகப்படுத்தி இடம் விடுவிக்கவும்.' },
  storageFull: { en: 'Full. New uploads are paused: archive finished galleries or ask TTC for more space.', ta: 'நிரம்பியது. புதிய பதிவேற்றம் நின்றது: முடிந்த காட்சியகங்களைக் காப்பகப்படுத்தவும் அல்லது TTC-யிடம் கூடுதல் இடம் கேட்கவும்.' },
  storageMore: { en: 'Plan & storage', ta: 'திட்டம் & சேமிப்பு' },
  noProjectsB: { en: 'Add an event for each client. It comes with an album selection gallery and a pose chooser.', ta: 'ஒவ்வொரு வாடிக்கையாளருக்கும் ஒரு நிகழ்வு சேர்க்கவும். அதில் ஆல்பத் தேர்வுக் காட்சியகமும் போஸ் தேர்வும் இருக்கும்.' },
}

const CLOSED = new Set(['delivered', 'completed', 'cancelled'])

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
    return {
      active: projects.filter(p => !CLOSED.has(p.status)).length,
      awaitingSel: mine.filter(e => e.status === 'open').length,
      received: mine.filter(e => e.status === 'submitted').length,
      awaitingPoses: projects.filter(p => p.poses?.sentAt && !p.poses.submittedAt && p.features?.poses !== false).length,
      recent: [...projects].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 8),
    }
  }, [projects, galleries, studio.id])

  return (
    <div>
      <PageHeader eyebrow={`${t.hello} ${studio.name}`} title={t.title} subtitle={formatDate(new Date().toISOString(), lang, { weekday: 'long', day: 'numeric', month: 'long' })} actions={<Button to="/studio/events?new=1" iconLeft="plus">{t.newProject}</Button>} />

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Kpi icon="book" label={t.active} value={data.active} to="/studio/events" />
        <Kpi icon="image" label={t.awaitingSel} value={data.awaitingSel} to="/studio/galleries" />
        <Kpi icon="heart" label={t.received} value={data.received} to="/studio/galleries" />
        <Kpi icon="users" label={t.awaitingPoses} value={data.awaitingPoses} to="/studio/events" />
      </div>

      <div className="mt-3 rounded-[20px] border border-ink/[0.08] bg-white px-4 py-3.5">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <p className="t-label flex items-center gap-1.5 text-ink/45"><Icon name="image" size={13} />{t.storage}</p>
          <Link to="/studio/account" className="text-[12.5px] font-medium text-ink/55 hover:text-ink">{t.storageMore}</Link>
        </div>
        <dl className="mt-2 grid grid-cols-3 gap-3">
          {[
            { k: t.storageAllowed, v: cap ? formatBytes(cap) : t.storageNone },
            { k: t.storageUsed, v: cap ? `${formatBytes(used)} · ${Math.round(share * 100)}%` : formatBytes(used) },
            { k: t.storageLeft, v: cap ? formatBytes(Math.max(0, cap - used)) : t.storageNone, tone: share >= 1 ? 'text-ruby' : share >= 0.8 ? 'text-amber-700' : 'text-ink' },
          ].map(x => (
            <div key={x.k}>
              <dt className="text-[12px] text-ink/45">{x.k}</dt>
              <dd className={`mt-0.5 text-[16px] font-semibold tabular-nums tracking-tight sm:text-[20px] ${x.tone ?? 'text-ink'}`}>{x.v}</dd>
            </div>
          ))}
        </dl>
        <StorageBar used={used} cap={cap} className="mt-2.5" />
        <p className={`mt-1.5 text-[12px] ${share >= 1 ? 'text-ruby' : share >= 0.8 ? 'text-amber-700' : 'text-ink/45'}`}>{share >= 1 ? t.storageFull : share >= 0.8 ? t.storageNear : t.storageHint}</p>
      </div>

      {projects.length === 0 ? (
        <div className="mt-8"><EmptyState icon="book" title={t.noProjects} body={t.noProjectsB} action={<Button to="/studio/events?new=1" iconLeft="plus">{t.newProject}</Button>} /></div>
      ) : (
        <div className="mt-8">
          <Panel title={t.recent} icon="book" bodyClass="p-2" action={<Link to="/studio/events" className="text-[13px] font-medium text-ink/55 hover:text-ink">{t.all}</Link>}>
            <ul>
              {data.recent.map(p => {
                const g = p.galleryEventId ? galleries.find(e => e.id === p.galleryEventId) : undefined
                return (
                  <li key={p.id}>
                    <Link to={`/studio/events/${p.id}`} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-2xl px-3 py-2.5 hover:bg-fg/[0.03]">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[14px] font-medium text-ink">{p.name}</span>
                        <span className="block truncate text-[12.5px] text-ink/50">{p.clientNames} · {pick(lang, PROJECT_STATUS[p.status])}</span>
                      </span>
                      {g ? <StatusBadge status={g.status} /> : <Pill>{t.noGallery}</Pill>}
                      {p.poses?.submittedAt ? <Pill tone="green">{t.posesDone}</Pill> : p.poses?.sentAt ? <Pill tone="amber">{t.posesSent}</Pill> : null}
                    </Link>
                  </li>
                )
              })}
            </ul>
          </Panel>
        </div>
      )}
    </div>
  )
}
