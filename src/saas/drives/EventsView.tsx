import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { Icon } from '../../components/Icon'
import { BackLink, EmptyState } from '../../components/ui'
import { PageHeader, Panel, Tabs } from '../../pages/admin/kit'
import { formatDate, useLang, useT } from '../../lib/i18n'
import { useTitle } from '../../lib/ui'
import { useOsStore } from '../os/store'
import { folderStats, type FolderStat } from '../scan'
import { drivesOf, eventsOf, projectsOf } from '../scope'
import { useCurrentStudio, useStudioStore } from '../store'
import { formatBytes } from '../usage'
import { catalogueOnServer, serverFolders } from './catalogue'
import { DRV } from './copy'
import { eventCopies, type EventCopies, type EventLink } from './copies'
import { useDriveAssets } from './data'

type Filter = 'all' | 'risk' | 'under'

/** Event folder totals per drive: from the server in LAN mode, from this browser's rows otherwise. */
function useFolderStats(driveIds: string[]): FolderStat[] | null | 'error' {
  const lan = catalogueOnServer()
  const assets = useDriveAssets(lan ? [] : driveIds)
  const local = useMemo(() => (lan || !assets ? null : folderStats(assets)), [lan, assets])
  const [remote, setRemote] = useState<FolderStat[] | null | 'error'>(null)
  const key = driveIds.join('|')
  useEffect(() => {
    if (!lan) return
    let live = true
    serverFolders().then(
      r => live && setRemote(r),
      () => live && setRemote('error'),
    )
    return () => {
      live = false
    }
  }, [lan, key])
  return lan ? remote : local
}

/** /studio/drives/events: every event folder across the studio's drives, its copies and 3-2-1. */
export default function EventsView() {
  const t = useT(DRV)
  const lang = useLang()
  useTitle({ en: 'Events across drives', ta: 'டிரைவ்கள் முழுவதும் நிகழ்வுகள்' })
  const studio = useCurrentStudio()
  const allDrives = useStudioStore(s => s.drives)
  const allEvents = useStudioStore(s => s.events)
  const allProjects = useOsStore(s => s.projects)
  const drives = useMemo(() => drivesOf(allDrives, studio?.id), [allDrives, studio?.id])
  const driveIds = useMemo(() => drives.map(d => d.id), [drives])
  const stats = useFolderStats(driveIds)
  const links = useMemo<EventLink[]>(
    () => [
      ...eventsOf(allEvents, studio?.id).map(e => ({ kind: 'gallery' as const, id: e.id, title: e.title, names: e.clientNames, to: `/studio/galleries/${e.id}` })),
      ...projectsOf(allProjects, studio?.id).map(p => ({ kind: 'project' as const, id: p.id, title: p.name, names: p.clientNames, to: `/studio/events/${p.id}` })),
    ],
    [allEvents, allProjects, studio?.id],
  )
  const rows = useMemo(() => (stats && stats !== 'error' ? eventCopies(stats, drives, links) : null), [stats, drives, links])
  const [filter, setFilter] = useState<Filter>('all')
  if (!studio) return null

  const shown = rows ? rows.filter(r => filter === 'all' || (filter === 'risk' ? r.rule === 'risk' : r.rule !== 'ok')) : null
  return (
    <div>
      <div className="mb-5">
        <BackLink to="/studio/drives">{t.back}</BackLink>
      </div>
      <PageHeader eyebrow={t.eyebrow} title={t.evTitle} subtitle={t.evSub} />

      {stats === 'error' ? (
        <EmptyState icon="info" title={t.searchFailed} />
      ) : !rows || !shown ? (
        <p className="py-10 text-center text-[14px] text-ink/45">{t.loading}</p>
      ) : rows.length === 0 ? (
        <EmptyState icon="calendar" title={t.evEmpty} />
      ) : (
        <>
          <Tabs
            className="mb-4"
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'all', label: t.evAll, count: rows.length },
              { value: 'risk', label: t.evRiskTab, count: rows.filter(r => r.rule === 'risk').length },
              { value: 'under', label: t.evUnder, count: rows.filter(r => r.rule !== 'ok').length },
            ]}
          />
          <p className="mb-3 text-[12.5px] leading-relaxed text-ink/50">{t.evNote}</p>
          {shown.length === 0 ? (
            <EmptyState icon="check" title={t.evNone} />
          ) : (
            <Panel bodyClass="divide-y hairline">
              {shown.slice(0, 500).map(e => (
                <Row key={e.key} e={e} label={id => drives.find(d => d.id === id)?.label ?? id} range={(a, b) => (a ? (formatDate(a, lang) === formatDate(b, lang) ? formatDate(a, lang) : `${formatDate(a, lang)} – ${formatDate(b, lang)}`) : '')} />
              ))}
            </Panel>
          )}
        </>
      )}
    </div>
  )
}

function Row({ e, label, range }: { e: EventCopies; label: (driveId: string) => string; range: (a: string, b: string) => string }) {
  const t = useT(DRV)
  return (
    <div className="px-5 py-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
        <div className="min-w-0">
          <p className="truncate text-[14.5px] font-medium text-ink">{e.name}</p>
          <p className="text-[12.5px] text-ink/45">{[range(e.from, e.to), t.mediaCount(e.media), formatBytes(e.bytes)].filter(Boolean).join(' · ')}</p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <RuleTag e={e} />
          {e.link && (
            <Link to={e.link.to} className="inline-flex h-6 max-w-[16rem] items-center gap-1 truncate rounded-full border border-ink/15 px-2.5 text-[11.5px] font-semibold text-ink/70 hover:border-ink/40 hover:text-ink">
              {e.link.kind === 'gallery' ? t.evGallery : t.evProject}: <span className="truncate font-normal">{e.link.title}</span>
            </Link>
          )}
        </div>
      </div>
      <p className="mt-2 text-[12.5px] tabular-nums text-ink/60">
        {t.evCopies(e.copies)} · {t.evOffsite(e.offsite)}
      </p>
      <ul className="mt-1.5 flex flex-wrap gap-1.5">
        {e.holders.map(h => (
          <li key={h.driveId}>
            <Link
              to={`/studio/drives/${h.driveId}`}
              title={h.folder}
              className={`inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-[12px] transition ${h.counts ? 'bg-fg/[0.06] text-ink hover:bg-fg/[0.1]' : 'border border-dashed border-ink/20 text-ink/50 hover:text-ink'}`}
            >
              {h.offsite && <Icon name="home" size={12} className="shrink-0" />}
              <span className="max-w-[12rem] truncate font-medium">{label(h.driveId)}</span>
              {!h.full ? <span className="text-ink/45">· {t.partial}</span> : !h.counts ? <span className="text-ink/45">· {t.notCounted}</span> : null}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

function RuleTag({ e }: { e: EventCopies }) {
  const t = useT(DRV)
  const text = e.rule === 'ok' ? t.rule_ok : e.rule === 'thin' ? t.rule_thin : e.copies === 0 ? t.rule_none : t.rule_risk
  const tone = e.rule === 'ok' ? 'bg-fg/[0.08] text-ink' : e.rule === 'thin' ? 'border border-ink/15 text-ink/60' : 'bg-ruby-soft text-ruby-deep'
  return (
    <span className={`inline-flex h-6 items-center gap-1 rounded-full px-2.5 text-[11.5px] font-semibold ${tone}`}>
      {e.rule === 'ok' && <Icon name="check" size={12} />}
      {text}
    </span>
  )
}
