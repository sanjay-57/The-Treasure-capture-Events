import { useDeferredValue, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { Icon } from '../../components/Icon'
import { BackLink, Button, EmptyState } from '../../components/ui'
import { FormSelect, SearchInput, TextInput } from '../../pages/admin/kit'
import { CARD, DrvHeader, Eyebrow } from './parts'
import { formatDate, useLang, useT } from '../../lib/i18n'
import { useTitle } from '../../lib/ui'
import { assetsCsv, dateOf, searchAssets, type AssetQuery, type StoredAsset } from '../scan'
import { useCurrentStudio, useStudioStore } from '../store'
import type { AssetKind } from '../types'
import { formatBytes } from '../usage'
import { DRV } from './copy'
import { downloadText, useDriveAssets } from './data'
import { catalogueOnServer, serverSearch, serverSearchAll } from './catalogue'
import { drivesOf } from '../scope'

type KindQ = AssetKind | 'all'

const PAGE = 500

interface Found {
  rows: StoredAsset[]
  total: number
  error?: boolean
}

/** LAN mode: the server searches every drive and sorts before paging; `cap` grows with "show more". */
function useServerSearch(q: AssetQuery | null, cap: number): Found | null {
  const key = q ? JSON.stringify(q) : ''
  const [state, setState] = useState<(Found & { key: string }) | null>(null)
  useEffect(() => {
    if (!q) return
    const have = state && state.key === key && !state.error ? state.rows.length : 0
    if (have && (have >= cap || have >= state!.total)) return
    let live = true
    const timer = setTimeout(
      () =>
        serverSearch(q, Math.min(2000, cap - have), have).then(
          p => live && setState(s => ({ key, rows: s && s.key === key && have ? [...s.rows, ...p.rows] : p.rows, total: p.total })),
          () => live && setState({ key, rows: [], total: 0, error: true }),
        ),
      have ? 0 : 250,
    )
    return () => {
      live = false
      clearTimeout(timer)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, cap])
  return q && state && state.key === key ? state : null
}

/** /studio/drives/search: find a file across every drive. */
export default function Search() {
  const t = useT(DRV)
  const lang = useLang()
  useTitle({ en: 'Find a file', ta: 'கோப்பைத் தேடு' })
  const studio = useCurrentStudio()
  const all = useStudioStore(s => s.drives)
  const drives = useMemo(() => drivesOf(all, studio?.id), [all, studio?.id])
  const lan = catalogueOnServer()
  // Mock mode searches the rows in this browser; LAN mode asks the server, so nothing is loaded here.
  const assets = useDriveAssets(useMemo(() => (lan ? [] : drives.map(d => d.id)), [drives, lan]))
  const [q, setQ] = useState<AssetQuery & { kind: KindQ }>({ text: '', folder: '', camera: '', from: '', to: '', kind: 'all' })
  const [cap, setCap] = useState(PAGE)
  const dq = useDeferredValue(q)
  const active = !!(dq.text?.trim() || dq.folder?.trim() || dq.camera?.trim() || dq.from || dq.to || dq.kind !== 'all')
  const qKey = JSON.stringify(dq)
  useEffect(() => setCap(PAGE), [qKey])
  const local = useMemo(() => (!lan && assets && active ? searchAssets(assets, dq, cap) : null), [lan, assets, dq, active, cap])
  const remote = useServerSearch(lan && active ? dq : null, cap)
  const result: Found | null = lan ? remote : local
  const byId = useMemo(() => new Map(drives.map(d => [d.id, d])), [drives])
  if (!studio) return null

  const exportCsv = async () => {
    const rows = lan ? await serverSearchAll(dq).catch(() => null) : assets ? searchAssets(assets, dq, Infinity).rows : null
    if (rows) downloadText(`drive-search-${new Date().toISOString().slice(0, 10)}.csv`, assetsCsv(rows, id => byId.get(id)))
  }

  return (
    <div>
      <div className="mb-5">
        <BackLink to="/studio/drives">{t.back}</BackLink>
      </div>
      <DrvHeader eyebrow={t.eyebrow} title={t.searchTitle} em={t.searchEm} subtitle={t.searchSub} actions={result && result.total > 0 ? <Button variant="outline" iconLeft="receipt" onClick={exportCsv}>{t.exportCsv}</Button> : undefined} />

      <section className={`${CARD} mb-5 space-y-3 p-4 md:p-5`}>
        <SearchInput value={q.text ?? ''} onChange={v => setQ({ ...q, text: v })} placeholder={t.searchPh} autoFocus />
        <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
          <TextInput className="col-span-2 md:col-span-1" label={t.folder} value={q.folder ?? ''} onChange={v => setQ({ ...q, folder: v })} placeholder={t.folderPh} />
          <TextInput className="col-span-2 md:col-span-1" label={t.cameraPh} value={q.camera ?? ''} onChange={v => setQ({ ...q, camera: v })} placeholder="EOS R5" />
          <TextInput label={t.fromDate} type="date" value={q.from ?? ''} onChange={v => setQ({ ...q, from: v })} />
          <TextInput label={t.toDate} type="date" value={q.to ?? ''} onChange={v => setQ({ ...q, to: v })} />
          <FormSelect<KindQ>
            className="col-span-2 md:col-span-1"
            label={t.kind}
            value={q.kind}
            onChange={v => setQ({ ...q, kind: v })}
            options={(['all', 'raw', 'photo', 'video', 'other'] as const).map(k => ({ value: k, label: t[`kind_${k}`] }))}
          />
        </div>
      </section>

      {drives.length === 0 ? (
        <EmptyState icon="inbox" title={t.noDrivesSearch} action={<Button variant="ink" to="/studio/drives">{t.add}</Button>} />
      ) : !active ? null : result === null ? (
        <p className="py-10 text-center text-[14px] text-ink/45">{t.loading}</p>
      ) : result.error ? (
        <EmptyState icon="info" title={t.searchFailed} />
      ) : result.total === 0 ? (
        <EmptyState icon="search" title={t.noResults} />
      ) : (
        <>
          <Eyebrow className="mb-3 tabular-nums">{t.results(result.rows.length, result.total)}</Eyebrow>
          <div className={`${CARD} divide-y divide-ink/[0.08] overflow-hidden`}>
            {result.rows.map(a => {
              const d = byId.get(a.driveId)
              return (
                <div key={a.id} className="px-4 py-3.5 md:px-5">
                  <p className="flex items-baseline gap-2">
                    <span className="truncate text-[14px] font-medium text-ink">
                      {a.filename}
                      {a.ext && `.${a.ext}`}
                    </span>
                    <span className="shrink-0 text-[12px] tabular-nums text-ink/40">
                      {formatBytes(a.bytes)} · {formatDate(dateOf(a), lang)}
                      {a.camera && ` · ${a.camera}`}
                    </span>
                  </p>
                  <p className="mt-0.5 break-all text-[12.5px] text-ink/55">
                    <Link to={`/studio/drives/${a.driveId}`} className="font-medium text-ink hover:text-ruby">
                      {d?.label ?? '—'}
                    </Link>
                    {' · '}/{a.path}
                    {d?.kept && (
                      <span className="whitespace-nowrap text-ink/45">
                        {' · '}
                        <Icon name="mapPin" size={11} className="inline -mt-0.5" /> {d.kept}
                      </span>
                    )}
                  </p>
                </div>
              )
            })}
          </div>
          {result.rows.length < result.total && (
            <div className="mt-4 flex justify-center">
              <Button variant="outline" onClick={() => setCap(c => c + PAGE)}>{t.showMore(Math.min(PAGE, result.total - result.rows.length))}</Button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
