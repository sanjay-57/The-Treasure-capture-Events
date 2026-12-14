import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { Icon } from '../../components/Icon'
import { BackLink, Button, EmptyState, Modal } from '../../components/ui'
import { ConfirmModal, FormSelect, Switch, Tabs, TextInput, relTime } from '../../pages/admin/kit'
import { formatDate, useLang, useT } from '../../lib/i18n'
import { toast, useTitle } from '../../lib/ui'
import { assetsCsv, dateOf, deleteDriveAssets, dirOf, duplicateGroups, eventsFromAssets, folderTree, needsMeta, readScanNote, verifyCsv, type DupPage, type StoredAsset, type TreeNode } from '../scan'
import { useCurrentStudio, useStudioStore } from '../store'
import type { Drive, DriveStatus } from '../types'
import { formatBytes } from '../usage'
import { DRV } from './copy'
import { acceptFingerprints, capacityText, downloadText, invalidateAssets, lastSeenOf, nf, parseCapacity, useDriveAssets } from './data'
import { onlyHere } from './copies'
import { catalogueOnServer, serverDuplicates, writeStamp } from './catalogue'
import { CapacityBar, CARD, Counts, DrvHeader, NOTE_BOX, NotSeenTag, OffsiteTag, StaleTag, StatusTag } from './parts'
import { ScanFlow } from './ScanFlow'

type Tab = 'folders' | 'events' | 'dupes' | 'history'

/** /studio/drives/:id */
export default function DriveDetail() {
  const t = useT(DRV)
  const lang = useLang()
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const studio = useCurrentStudio()
  const allDrives = useStudioStore(s => s.drives)
  const allScans = useStudioStore(s => s.scans)
  const drive = allDrives.find(d => d.id === id && d.studioId === studio?.id)
  useTitle({ en: drive?.label ?? 'Drive', ta: drive?.label ?? 'டிரைவ்' })
  const studioDriveIds = useMemo(() => allDrives.filter(d => d.studioId === studio?.id).map(d => d.id), [allDrives, studio?.id])
  const assets = useDriveAssets(drive ? [drive.id] : [])
  const [tab, setTab] = useState<Tab>('folders')
  const [scan, setScan] = useState<null | 'scan' | 'verify'>(null)
  const [editing, setEditing] = useState(false)
  const [confirm, setConfirm] = useState<null | 'retire' | 'delete'>(null)
  const [note, setNote] = useState<ReturnType<typeof readScanNote>>(null)
  useEffect(() => setNote(drive ? readScanNote(drive.id) : null), [drive?.id, drive?.lastScanAt, scan])

  if (!studio) return null
  if (!drive)
    return (
      <div>
        <BackLink to="/studio/drives">{t.back}</BackLink>
        <div className="mt-6">
          <EmptyState icon="inbox" title={t.notFound} />
        </div>
      </div>
    )

  const scans = allScans.filter(s => s.driveId === drive.id).sort((a, b) => (a.at < b.at ? 1 : -1))
  const pending = assets ? assets.filter(a => needsMeta(a)).length : 0
  // Files the last verify read differently (scan.ts takeFingerprint); they stay listed until accepted.
  const fpChanged = assets ? assets.filter(a => a.fpNow) : []
  const { updateDrive, removeDrive } = useStudioStore.getState()
  const slug = drive.label.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').toLowerCase() || 'drive'
  const exportCsv = () => {
    if (!assets) return
    downloadText(`${slug}-${new Date().toISOString().slice(0, 10)}.csv`, assetsCsv(assets, () => drive))
  }

  return (
    <div>
      <div className="mb-5">
        <BackLink to="/studio/drives">{t.back}</BackLink>
      </div>
      <DrvHeader
        eyebrow={t.eyebrow}
        title={drive.label}
        subtitle={
          <span className="inline-flex items-center gap-1.5">
            <Icon name="mapPin" size={14} />
            {drive.kept || '—'}
          </span>
        }
        actions={
          <>
            <Button variant="ink" iconLeft="refresh" onClick={() => setScan('scan')}>{t.rescan}</Button>
            <Button variant="outline" iconLeft="eye" onClick={() => setScan('verify')}>{t.verify}</Button>
            <Button variant="outline" iconLeft="edit" onClick={() => setEditing(true)}>{t.edit}</Button>
            {assets && assets.length > 0 && <Button variant="outline" iconLeft="download" onClick={exportCsv}>{t.exportCsv}</Button>}
            {drive.status === 'retired' ? (
              <Button variant="ghost" onClick={() => updateDrive(drive.id, { status: 'ok' })}>{t.unretire}</Button>
            ) : (
              <Button variant="ghost" onClick={() => setConfirm('retire')}>{t.retire}</Button>
            )}
            <Button variant="ghost" iconLeft="trash" onClick={() => setConfirm('delete')}>{t.del}</Button>
          </>
        }
      >
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <StatusTag drive={drive} />
          <StaleTag drive={drive} />
          <NotSeenTag drive={drive} />
          <OffsiteTag drive={drive} />
          <span className="text-[12.5px] text-ink/45">
            {t.lastScan}: {drive.lastScanAt ? relTime(drive.lastScanAt, lang) : t.never}
            {' · '}
            {t.lastSeen}: {lastSeenOf(drive) ? relTime(lastSeenOf(drive)!, lang) : t.never}
          </span>
        </div>
      </DrvHeader>

      <div className="mb-6 grid gap-4 md:grid-cols-2">
        <div className={`${CARD} p-5`}>
          <CapacityBar drive={drive} />
        </div>
        <div className={`${CARD} p-5`}>
          <Counts drive={drive} />
        </div>
      </div>

      {(note || pending > 0) && (
        <p className={`mb-6 flex items-start gap-2.5 ${NOTE_BOX} text-[13px] leading-relaxed text-ink/70`}>
          <Icon name="info" size={16} className="mt-0.5 shrink-0 text-ruby" />
          {note?.phase === 'walk' ? t.interrupted : t.pendingMeta(pending)}
        </p>
      )}
      {fpChanged.length > 0 && (
        <div className={`mb-6 ${NOTE_BOX} text-[13px] leading-relaxed text-ink/70`}>
          <p className="flex items-start gap-2.5">
            <Icon name="info" size={16} className="mt-0.5 shrink-0 text-ruby" />
            {t.fpPending(fpChanged.length)}
          </p>
          <ul className="mt-1.5 space-y-0.5 pl-[26px]">
            {fpChanged.slice(0, 5).map(a => (
              <li key={a.id} className="break-all text-[12.5px]">
                /{a.path}
              </li>
            ))}
            {fpChanged.length > 5 && <li className="text-[12.5px]">+{nf(fpChanged.length - 5)}</li>}
          </ul>
          <div className="mt-2.5 flex flex-wrap gap-2 pl-[26px]">
            <Button
              variant="outline"
              size="sm"
              iconLeft="download"
              onClick={() => downloadText(`${slug}-verify-${new Date().toISOString().slice(0, 10)}.csv`, verifyCsv(fpChanged.map(a => ({ kind: 'content', path: a.path, bytes: a.bytes })), drive))}
            >
              {t.verifyCsv}
            </Button>
            <Button variant="ghost" size="sm" onClick={() => acceptFingerprints(drive.id, fpChanged).then(n => n && toast(t.accepted(n)), () => toast(t.searchFailed, 'ruby'))}>
              {t.acceptFp(fpChanged.length)}
            </Button>
          </div>
        </div>
      )}
      {drive.notes && <p className="mb-6 whitespace-pre-line text-[14px] text-ink/60">{drive.notes}</p>}

      <Tabs
        className="mb-4"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'folders', label: t.tabFolders },
          { value: 'events', label: t.tabEvents },
          { value: 'dupes', label: t.tabDupes },
          { value: 'history', label: t.tabHistory, count: scans.length },
        ]}
      />

      {tab === 'history' ? (
        <History scans={scans} />
      ) : assets === null ? (
        <p className="py-10 text-center text-[14px] text-ink/45">{t.loading}</p>
      ) : assets.length === 0 ? (
        <EmptyState icon="inbox" title={t.noFiles} />
      ) : tab === 'folders' ? (
        <Folders assets={assets} />
      ) : tab === 'events' ? (
        <Events assets={assets} />
      ) : (
        <Dupes drive={drive} assets={assets} studioDriveIds={studioDriveIds} />
      )}

      <ScanFlow open={scan !== null} verify={scan === 'verify'} onClose={() => setScan(null)} studioId={studio.id} driveId={drive.id} />
      <EditDrive open={editing} onClose={() => setEditing(false)} drive={drive} />
      <ConfirmModal open={confirm === 'retire'} onClose={() => setConfirm(null)} onConfirm={() => updateDrive(drive.id, { status: 'retired' })} title={t.retireTitle} body={t.retireBody} confirmLabel={t.retire} tone="ink" />
      <ConfirmModal
        open={confirm === 'delete'}
        onClose={() => setConfirm(null)}
        onConfirm={async () => {
          await deleteDriveAssets(drive.id).catch(() => {})
          writeStamp(drive.id, null)
          invalidateAssets(drive.id)
          removeDrive(drive.id)
          toast(t.deleted)
          navigate('/studio/drives')
        }}
        title={t.delTitle}
        body={t.delBody}
        confirmLabel={t.del}
        icon="trash"
      >
        {assets && assets.length > 0 && (
          <div className={NOTE_BOX}>
            <p className="text-[13px] text-ink/60">{t.delCsvHint}</p>
            <Button className="mt-2" variant="outline" size="sm" iconLeft="download" onClick={exportCsv}>{t.delCsv}</Button>
          </div>
        )}
      </ConfirmModal>
    </div>
  )
}

// ─── Folders ─────────────────────────────────────────────────────────────────

const CAP = 100

type FilesIn = Map<string, StoredAsset[]>

function Folders({ assets }: { assets: StoredAsset[] }) {
  const tree = useMemo(() => folderTree(assets), [assets])
  // Files directly inside each folder, by name, for the expanded rows.
  const filesIn = useMemo(() => {
    const m: FilesIn = new Map()
    for (const a of assets) {
      const d = dirOf(a.path)
      const g = m.get(d)
      if (g) g.push(a)
      else m.set(d, [a])
    }
    for (const g of m.values()) g.sort((a, b) => a.path.localeCompare(b.path, undefined, { numeric: true }))
    return m
  }, [assets])
  const rootFiles = tree.files - tree.children.reduce((n, c) => n + c.files, 0)
  return (
    <div className={`${CARD} p-2 md:p-3`}>
      <ul>
        {rootFiles > 0 && <Node node={{ name: '/', path: '', files: rootFiles, bytes: tree.bytes - tree.children.reduce((n, c) => n + c.bytes, 0), children: [] }} depth={0} filesIn={filesIn} />}
        <Children nodes={tree.children} depth={0} filesIn={filesIn} />
      </ul>
    </div>
  )
}

function Children({ nodes, depth, filesIn }: { nodes: TreeNode[]; depth: number; filesIn: FilesIn }) {
  const t = useT(DRV)
  const [limit, setLimit] = useState(CAP)
  return (
    <>
      {nodes.slice(0, limit).map(n => (
        <Node key={n.path} node={n} depth={depth} filesIn={filesIn} />
      ))}
      {nodes.length > limit && (
        <li>
          <button type="button" onClick={() => setLimit(l => l + CAP * 5)} className="ml-3 cursor-pointer py-2 text-[13px] font-medium text-ruby" style={{ paddingLeft: depth * 18 }}>
            {t.showMore(nodes.length - limit)}
          </button>
        </li>
      )}
    </>
  )
}

function Node({ node, depth, filesIn }: { node: TreeNode; depth: number; filesIn: FilesIn }) {
  const [open, setOpen] = useState(false)
  const files = filesIn.get(node.path) ?? []
  const has = node.children.length > 0 || files.length > 0
  return (
    <li>
      <Row name={node.name} files={node.files} bytes={node.bytes} depth={depth} open={has ? open : undefined} onToggle={has ? () => setOpen(o => !o) : undefined} />
      {open && has && (
        <ul>
          <Children nodes={node.children} depth={depth + 1} filesIn={filesIn} />
          <Files files={files} depth={depth + 1} />
        </ul>
      )}
    </li>
  )
}

/** The files directly inside an open folder. */
function Files({ files, depth }: { files: StoredAsset[]; depth: number }) {
  const t = useT(DRV)
  const lang = useLang()
  const [limit, setLimit] = useState(CAP)
  return (
    <>
      {files.slice(0, limit).map(a => (
        <li key={a.id} className="flex items-center gap-2 px-3 py-1.5" style={{ paddingLeft: 12 + depth * 18 }}>
          <Icon name={a.kind === 'video' ? 'film' : a.kind === 'other' ? 'minus' : 'image'} size={13} className="shrink-0 text-ink/30" />
          <span className="min-w-0 flex-1 truncate text-[13px] text-ink/75">
            {a.filename}
            {a.ext && `.${a.ext}`}
          </span>
          <span className="shrink-0 text-[12px] tabular-nums text-ink/40">
            {formatBytes(a.bytes)} · {formatDate(dateOf(a), lang)}
            {a.camera && ` · ${a.camera}`}
          </span>
        </li>
      ))}
      {files.length > limit && (
        <li>
          <button type="button" onClick={() => setLimit(l => l + CAP * 5)} className="ml-3 cursor-pointer py-2 text-[13px] font-medium text-ruby" style={{ paddingLeft: depth * 18 }}>
            {t.showMore(files.length - limit)}
          </button>
        </li>
      )}
    </>
  )
}

function Row({ name, files, bytes, depth, open, onToggle }: { name: string; files: number; bytes: number; depth: number; open?: boolean; onToggle?: () => void }) {
  const t = useT(DRV)
  return (
    <button
      type="button"
      onClick={onToggle}
      disabled={!onToggle}
      className="flex min-h-11 w-full items-center gap-2 rounded-xl px-3 py-2 text-left transition-colors duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] enabled:cursor-pointer enabled:hover:bg-fg/[0.035] disabled:cursor-default"
      style={{ paddingLeft: 12 + depth * 18 }}
    >
      <Icon name={onToggle ? (open ? 'chevronDown' : 'chevronRight') : 'minus'} size={14} className="shrink-0 text-ink/35" />
      <span className="min-w-0 flex-1 truncate text-[14px] text-ink">{name}</span>
      <span className="shrink-0 text-[12px] tabular-nums text-ink/45">
        {t.nFiles(files)} · {formatBytes(bytes)}
      </span>
    </button>
  )
}

// ─── Events ──────────────────────────────────────────────────────────────────

function Events({ assets }: { assets: StoredAsset[] }) {
  const t = useT(DRV)
  const lang = useLang()
  const events = useMemo(() => eventsFromAssets(assets), [assets])
  if (!events.length) return <EmptyState icon="calendar" title={t.noEvents} />
  const range = (a: string, b: string) => {
    const x = formatDate(a, lang)
    const y = formatDate(b, lang)
    return x === y ? x : `${x} – ${y}`
  }
  return (
    <>
      <p className="mb-3 text-right text-[13px]">
        <Link to="/studio/drives/events" className="font-medium text-ruby hover:text-ruby-deep">
          {t.copiesLink} →
        </Link>
      </p>
      <div className={`${CARD} divide-y divide-ink/[0.08] overflow-hidden`}>
        {events.slice(0, 500).map(e => (
          <div key={e.folder} className="flex flex-col gap-1 px-5 py-3.5 sm:flex-row sm:items-center sm:gap-4">
            <div className="min-w-0 flex-1">
              <p className="truncate text-[14px] font-medium text-ink">{e.folder}</p>
              <p className="text-[12.5px] text-ink/45">{range(e.from, e.to)}</p>
            </div>
            <p className="shrink-0 text-[12.5px] tabular-nums text-ink/55">
              {[e.raws && t.nRaws(e.raws), e.photos && t.nPhotos(e.photos), e.videos && t.nVideos(e.videos)].filter(Boolean).join(' · ')} · {formatBytes(e.bytes)}
            </p>
          </div>
        ))}
      </div>
    </>
  )
}

// ─── Duplicates ──────────────────────────────────────────────────────────────

const DUP_PAGE = 50

type DupView = DupPage & { error?: boolean }

/** LAN mode: the server groups duplicates across the studio's drives and pages them; `cap` grows with "show more". */
function useServerDupes(driveId: string | null, cap: number, version?: string): DupView | null {
  const key = driveId ? `${driveId}|${version ?? ''}` : ''
  const [state, setState] = useState<(DupView & { key: string }) | null>(null)
  useEffect(() => {
    if (!driveId) return
    const have = state && state.key === key && !state.error ? state.rows.length : 0
    if (have && (have >= cap || have >= state!.total)) return
    let live = true
    serverDuplicates(driveId, Math.min(200, cap - have), have).then(
      p => live && setState(s => ({ ...p, key, rows: s && s.key === key && have ? [...s.rows, ...p.rows] : p.rows })),
      () => live && setState({ key, rows: [], total: 0, onlyHere: 0, unprinted: 0, error: true }),
    )
    return () => {
      live = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, cap])
  return driveId && state && state.key === key ? state : null
}

function Dupes({ drive, assets, studioDriveIds }: { drive: Drive; assets: StoredAsset[]; studioDriveIds: string[] }) {
  const t = useT(DRV)
  const drives = useStudioStore(s => s.drives)
  const lan = catalogueOnServer()
  const [cap, setCap] = useState(DUP_PAGE)
  // Mock mode groups every drive's rows in this browser; LAN mode asks the server, so nothing more is loaded here.
  const all = useDriveAssets(lan ? [] : studioDriveIds)
  const local = useMemo<DupView | null>(() => {
    if (lan || !all) return null
    const groups = duplicateGroups(all, drive.id)
    // Retired and missing drives are not backups.
    const usable = new Set(drives.filter(d => d.status === 'ok').map(d => d.id))
    return { rows: groups, total: groups.length, onlyHere: onlyHere(drive.id, all, usable), unprinted: assets.filter(a => a.kind !== 'other' && !a.fingerprint).length }
  }, [lan, all, assets, drive.id, drives])
  const remote = useServerDupes(lan ? drive.id : null, cap, drive.lastScanAt)
  const view = lan ? remote : local
  if (!view) return <p className="py-10 text-center text-[14px] text-ink/45">{t.loading}</p>
  if (view.error) return <EmptyState icon="info" title={t.searchFailed} />
  const shown = view.rows.slice(0, cap)
  const label = (id: string) => drives.find(d => d.id === id)?.label ?? id
  return (
    <div className="space-y-4">
      <div className="space-y-1 text-[13px] text-ink/55">
        {view.unprinted > 0 && <p>{t.needFp(view.unprinted)}</p>}
        <p>{t.onlyCopy(view.onlyHere)}</p>
        {view.total > 0 && <p>{t.dupeGroups(view.total)}</p>}
      </div>
      {view.total === 0 ? (
        <EmptyState icon="copy" title={t.noDupes} />
      ) : (
        <>
          <div className={`${CARD} divide-y divide-ink/[0.08] overflow-hidden`}>
            {shown.map(g => {
              const first = g.rows[0]
              return (
                <div key={g.key} className="px-5 py-3.5">
                  <p className="text-[14px] font-medium text-ink">
                    {first.filename}
                    {first.ext && `.${first.ext}`}{' '}
                    <span className="font-normal text-ink/45">
                      · {formatBytes(g.bytes)} × {g.count}
                      {g.by === 'name' && ` · ${t.dupeByName}`}
                    </span>
                  </p>
                  <ul className="mt-1 space-y-0.5">
                    {g.rows.slice(0, 6).map(a => (
                      <li key={a.id} className="truncate text-[12.5px] text-ink/55">
                        <span className={a.driveId === drive.id ? 'font-medium text-ink' : ''}>{label(a.driveId)}</span> · {dirOf(a.path) || '/'}
                      </li>
                    ))}
                    {g.count > 6 && <li className="text-[12.5px] text-ink/40">+{nf(g.count - 6)}</li>}
                  </ul>
                </div>
              )
            })}
          </div>
          {shown.length < view.total && (
            <div className="flex justify-center">
              <Button variant="outline" onClick={() => setCap(c => c + DUP_PAGE)}>{t.showMore(Math.min(DUP_PAGE, view.total - shown.length))}</Button>
            </div>
          )}
        </>
      )}
    </div>
  )
}

// ─── History ─────────────────────────────────────────────────────────────────

function History({ scans }: { scans: { id: string; at: string; added: number; removed: number; changed: number; moved?: number; durationSec: number }[] }) {
  const t = useT(DRV)
  const lang = useLang()
  if (!scans.length) return <EmptyState icon="clock" title={t.noScans} />
  return (
    <div className={`${CARD} divide-y divide-ink/[0.08] overflow-hidden`}>
      {scans.map(s => (
        <div key={s.id} className="flex flex-col gap-1 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[14px] font-medium text-ink">
            {formatDate(s.at, lang)} <span className="font-normal text-ink/45">· {relTime(s.at, lang)}</span>
          </p>
          <p className="text-[12.5px] tabular-nums text-ink/55">
            +{nf(s.added)} {t.added} · −{nf(s.removed)} {t.removed} · {nf(s.changed)} {t.changed}
            {s.moved ? ` · ${nf(s.moved)} ${t.moved}` : ''} · {s.durationSec}s
          </p>
        </div>
      ))}
    </div>
  )
}

// ─── Edit ────────────────────────────────────────────────────────────────────

function EditDrive({ open, onClose, drive }: { open: boolean; onClose: () => void; drive: Drive }) {
  const t = useT(DRV)
  const [f, setF] = useState({ label: '', kept: '', notes: '', capacity: '', status: 'ok' as DriveStatus, offsite: false })
  useEffect(() => {
    if (open) setF({ label: drive.label, kept: drive.kept, notes: drive.notes, capacity: capacityText(drive.capacityBytes), status: drive.status, offsite: !!drive.offsite })
  }, [open, drive])
  const cap = parseCapacity(f.capacity)
  const renamed = f.label.trim() !== drive.label
  const save = () => {
    useStudioStore.getState().updateDrive(drive.id, { label: f.label.trim(), kept: f.kept.trim(), notes: f.notes.trim(), capacityBytes: cap ?? undefined, status: f.status, offsite: f.offsite })
    toast(t.saved)
    onClose()
  }
  return (
    <Modal open={open} onClose={onClose} label={t.editTitle}>
      <div className="space-y-3 p-6 pt-7 md:p-8">
        <h2 className="pr-10 font-display text-[24px] font-normal leading-tight text-ink">{t.editTitle}</h2>
        <TextInput label={t.label} value={f.label} onChange={v => setF({ ...f, label: v })} required />
        {renamed && f.label.trim() && <p className="text-[12px] text-ink/50">{t.markerRename}</p>}
        <TextInput label={t.kept} value={f.kept} onChange={v => setF({ ...f, kept: v })} placeholder={t.keptPh} />
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <TextInput label={t.capacity} value={f.capacity} onChange={v => setF({ ...f, capacity: v })} placeholder={t.capacityPh} />
            {cap === null && <p className="mt-1 text-[12px] text-ruby">{t.capacityBad}</p>}
          </div>
          <FormSelect<DriveStatus>
            label={t.status}
            value={f.status}
            onChange={v => setF({ ...f, status: v })}
            options={[
              { value: 'ok', label: t.status_ok },
              { value: 'missing', label: t.status_missing },
              { value: 'retired', label: t.status_retired },
            ]}
          />
        </div>
        <Switch checked={f.offsite} onChange={v => setF({ ...f, offsite: v })} label={t.offsiteLabel} />
        <TextInput label={t.notes} value={f.notes} onChange={v => setF({ ...f, notes: v })} rows={3} />
        <div className="flex flex-col-reverse gap-2 pt-3 sm:flex-row sm:justify-end">
          <Button variant="ghost" onClick={onClose}>{t.cancel}</Button>
          <Button variant="ink" onClick={save} disabled={!f.label.trim() || cap === null}>{t.save}</Button>
        </div>
      </div>
    </Modal>
  )
}
