import { useEffect, useMemo, useRef, useState } from 'react'
import { Icon } from '../../components/Icon'
import { Button } from '../../components/ui'
import { CopyButton, relTime } from '../../pages/admin/kit'
import { formatDate, useLang, useT } from '../../lib/i18n'
import { LAST_RESORT, MARKER_FILE, NOT_AT_HAND, matchSelection, parseMarker, supportsFsa, type FsDirHandle, type Location, type WantedFile } from '../scan'
import { useStudioStore } from '../store'
import { DRV } from './copy'
import { copyFiles, copyPlan, findRoot, pickFolder, selectionSig, type CopyGroup, type CopyResult } from './copyOut'
import { capacityText, nf, useDriveAssets } from './data'
import { StatusTag } from './parts'
import { ScanFlow } from './ScanFlow'
import { Step, StepList, type StepState } from './steps'

type Run = { state: 'running'; done: number; total: number } | { state: 'done'; result: CopyResult } | { state: 'error'; message: string }

interface Dest {
  parent: string
  dir: FsDirHandle
}

/** What the last finished copy on this computer did, kept so the task still reads as done after a reload. */
interface Saved {
  sig: string
  at: string
  where: string
  copied: number
  total: number
}

/** The folder handle and finished runs outlive a tab switch. A handle can't be stored, so not a reload. */
const session = new Map<string, { dest: Dest | null; runs: Record<string, Run> }>()

const savedKey = (k: string) => `tce-originals:${k}`
function readSaved(k: string): Saved | null {
  try {
    const s = typeof localStorage !== 'undefined' ? localStorage.getItem(savedKey(k)) : null
    return s ? (JSON.parse(s) as Saved) : null
  } catch {
    return null
  }
}
function writeSaved(k: string, v: Saved) {
  try {
    localStorage.setItem(savedKey(k), JSON.stringify(v))
  } catch {
    /* private mode */
  }
}

/** One plan group: a different set of files from the same drive is a different run. */
const runKey = (g: CopyGroup) => `${g.driveId}:${g.items.length}:${g.bytes}`
const FOLDERS_SHOWN = 4

/**
 * The originals of a submitted selection, as three steps: find the chosen
 * files on the studio's scanned drives (RAW first), choose a folder, then copy
 * from each drive in turn. Scanning a drive happens here too, so a file that
 * isn't found never sends the photographer to another page.
 */
export function OriginalsFlow({
  studioId, filenames, folderName = 'Chosen originals', storageKey, onCopied,
}: { studioId: string; filenames: WantedFile[]; folderName?: string; storageKey: string; onCopied?: (copied: number, total: number) => void }) {
  const t = useT(DRV)
  const lang = useLang()
  const all = useStudioStore(s => s.drives)
  const drives = useMemo(() => all.filter(d => d.studioId === studioId), [all, studioId])
  const assets = useDriveAssets(useMemo(() => drives.map(d => d.id), [drives]))
  // Drives the photographer says are not at hand: an equal copy on another drive is used instead.
  const [avoid, setAvoid] = useState<Set<string>>(() => new Set())
  const cost = useMemo(() => {
    const by = new Map(drives.map(d => [d.id, d.status === 'missing' ? 2 * LAST_RESORT : d.status === 'retired' ? LAST_RESORT : avoid.has(d.id) ? NOT_AT_HAND : 0]))
    return (id: string) => by.get(id) ?? 0
  }, [drives, avoid])
  const m = useMemo(() => (assets ? matchSelection(filenames, assets, cost) : null), [assets, filenames, cost])
  const plan = useMemo(() => (m && assets ? copyPlan(m, assets) : []), [m, assets])
  const sig = useMemo(() => selectionSig(filenames.map(f => (typeof f === 'string' ? f : `${f.filename}\u0000${f.serial ?? ''}`))), [filenames])

  const [fsa, setFsa] = useState<boolean | null>(null)
  useEffect(() => setFsa(supportsFsa()), [])
  const [dest, setDest] = useState<Dest | null>(() => session.get(storageKey)?.dest ?? null)
  const [runs, setRuns] = useState<Record<string, Run>>(() => session.get(storageKey)?.runs ?? {})
  const [destErr, setDestErr] = useState('')
  const [saved, setSaved] = useState<Saved | null>(() => readSaved(storageKey))
  const [scanning, setScanning] = useState(false)
  const [open, setOpen] = useState<Set<string>>(() => new Set())
  const stop = useRef({ aborted: false })
  // Leaving the screen stops the copy; what was copied stays, and copying again carries on.
  useEffect(() => () => void (stop.current.aborted = true), [])
  useEffect(() => {
    session.set(storageKey, { dest, runs: Object.fromEntries(Object.entries(runs).filter(([, r]) => r.state === 'done')) })
  }, [storageKey, dest, runs])

  const driveOf = (id: string) => drives.find(d => d.id === id)
  const label = (id: string) => driveOf(id)?.label ?? id
  const dirName = (dir: string) => (dir ? `/${dir}` : t.root)
  const setRun = (key: string, r: Run) => setRuns(s => ({ ...s, [key]: r }))
  const busy = Object.values(runs).some(r => r.state === 'running')

  const found = m?.best.size ?? 0
  const wanted = m ? found + m.missing.length : 0
  const noList = !drives.length || (assets !== null && assets.length === 0)
  const complete = (g: CopyGroup) => {
    const r = runs[runKey(g)]
    return r?.state === 'done' && r.result.originals >= g.files
  }
  const allDone = !!dest && plan.length > 0 && plan.every(complete)
  const before = saved && saved.sig === sig && !dest ? saved : null
  const next = dest ? plan.find(g => !complete(g)) : undefined
  const canCopy = found > 0 && fsa === true

  // The end of the task: remember it on this computer and tell the gallery's timeline, once per result.
  const where = dest ? t.cpDest(dest.parent, folderName) : ''
  useEffect(() => {
    if (!allDone || !where) return
    if (saved && saved.sig === sig && saved.where === where && saved.copied === found) return
    const rec: Saved = { sig, at: new Date().toISOString(), where, copied: found, total: wanted }
    writeSaved(storageKey, rec)
    setSaved(rec)
    onCopied?.(found, wanted)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allDone, where, sig, found, wanted])

  const chooseDest = async () => {
    if (busy) return
    try {
      const parent = await pickFolder('readwrite', 'tce-copy-dest')
      setDestErr('')
      if (!parent?.getDirectoryHandle) return
      setDest({ parent: parent.name, dir: await parent.getDirectoryHandle(folderName, { create: true }) })
      setRuns({})
    } catch {
      setDestErr(t.cpError)
    }
  }

  const copyFrom = async (g: CopyGroup) => {
    if (!dest || busy) return
    const key = runKey(g)
    const drive = driveOf(g.driveId)
    const name = label(g.driveId)
    try {
      const root = await pickFolder('read', 'tce-drive')
      if (!root) return
      let marker = null
      try {
        marker = parseMarker(await (await (await root.getFileHandle(MARKER_FILE)).getFile()).text())
      } catch {
        marker = null
      }
      if (marker && drive?.markerId && marker.markerId !== drive.markerId) {
        const other = drives.find(d => d.markerId === marker.markerId)?.label || marker.label || root.name
        return setRun(key, { state: 'error', message: t.cpWrongDrive(other, name) })
      }
      // A folder inside the drive works too, as long as the chosen files are under it.
      const strip = await findRoot(root, g.items)
      if (strip === null) return setRun(key, { state: 'error', message: t.cpNotRoot(name) })
      // The marker proves the drive is plugged in here: that is what "last seen" records.
      if (marker && drive) void useStudioStore.getState().updateDrive(drive.id, { lastSeenAt: new Date().toISOString() })
      const signal = { aborted: false }
      stop.current = signal
      setRun(key, { state: 'running', done: 0, total: g.items.length })
      const result = await copyFiles(root, dest.dir, g.items, { strip, signal, onProgress: done => setRun(key, { state: 'running', done, total: g.items.length }) })
      const done: Run = { state: 'done', result }
      setRun(key, done)
      // Also for a copy that ends after the screen was left.
      const kept = session.get(storageKey)
      if (kept && kept.dest === dest) kept.runs = { ...kept.runs, [key]: done }
    } catch {
      setRun(key, { state: 'error', message: t.cpError })
    }
  }

  const skip = (id: string, on: boolean) =>
    setAvoid(s => {
      const n = new Set(s)
      if (on) n.add(id)
      else n.delete(id)
      return n
    })

  if (!filenames.length) return <p className="text-[14px] text-ink/50">{t.locEmpty}</p>

  // ─── Step 1: where the chosen files are ───
  const s1: StepState = noList ? 'now' : !m ? 'todo' : found === wanted ? 'done' : 'warn'
  const byDrive = m ? groupByDrive(m.locations) : []
  const scanBtn = (primary: boolean) => (
    <Button size={primary ? 'md' : 'sm'} variant={primary ? 'ink' : 'outline'} iconLeft="refresh" onClick={() => setScanning(true)}>{t.locScan}</Button>
  )
  const step1 = noList ? (
    <>
      <p className="text-[13.5px] leading-relaxed text-ink/60">{t.locNoDrives}</p>
      {scanBtn(true)}
    </>
  ) : !m ? (
    <p className="text-[13.5px] text-ink/45">{t.loading}</p>
  ) : (
    <>
      <p className="text-[14px] font-medium leading-snug text-ink">{found === 0 ? t.locNone : found === wanted ? t.locAllFound(found) : t.locSome(found, wanted)}</p>
      {byDrive.length > 0 && (
        <ul className="divide-y hairline rounded-2xl border hairline">
          {byDrive.map(g => {
            const d = driveOf(g.driveId)
            const showAll = open.has(g.driveId)
            const dirs = showAll ? g.dirs : g.dirs.slice(0, FOLDERS_SHOWN)
            return (
              <li key={g.driveId} className="px-4 py-3">
                <div className="flex items-center justify-between gap-3">
                  <p className="flex min-w-0 flex-wrap items-center gap-2 text-[14px] font-semibold text-ink">
                    <span className="min-w-0 truncate">{label(g.driveId)}</span>
                    {d && d.status !== 'ok' && <StatusTag drive={d} />}
                  </p>
                  <span className="shrink-0 text-[13px] font-semibold tabular-nums text-ink">{t.nFiles(g.count)}</span>
                </div>
                <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[12.5px] text-ink/50">
                  <Icon name="mapPin" size={12} className="shrink-0" />
                  <span>{d?.kept || '—'}</span>
                  <span aria-hidden>·</span>
                  <span>{d?.lastScanAt ? t.locScanned(relTime(d.lastScanAt, lang)) : t.locNotScanned}</span>
                </p>
                <ul className="mt-2 space-y-1">
                  {dirs.map(l => (
                    <li key={l.dir} className="flex items-baseline justify-between gap-3 text-[12.5px] text-ink/65">
                      <span className="min-w-0 break-all">{dirName(l.dir)}</span>
                      {g.dirs.length > 1 && <span className="shrink-0 tabular-nums text-ink/45">{nf(l.count)}</span>}
                    </li>
                  ))}
                </ul>
                {g.dirs.length > dirs.length && (
                  <button type="button" onClick={() => setOpen(s => new Set(s).add(g.driveId))} className="mt-1.5 cursor-pointer text-[12.5px] font-medium text-ruby">
                    {t.showMore(g.dirs.length - dirs.length)}
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      )}
      {m.alsoOn.length > 0 && (
        <p className="text-[12.5px] leading-relaxed text-ink/50">{m.alsoOn.map(b => t.alsoOn(label(b.driveId), b.count)).join(' · ')}</p>
      )}
      {m.missing.length > 0 && (
        <div className="rounded-2xl bg-ruby-soft px-4 py-3">
          <p className="flex items-center gap-1 text-[13px] font-semibold text-ruby-deep">
            {t.missing(m.missing.length)}
            <CopyButton text={m.missing.join('\n')} label={t.copyMissing} />
          </p>
          <p className="max-h-24 overflow-y-auto break-words font-mono text-[12px] leading-relaxed text-ruby-deep/80" data-lenis-prevent>{m.missing.join(', ')}</p>
          <p className="mb-3 mt-2 text-[12.5px] leading-relaxed text-ruby-deep/80">{t.missingWhy}</p>
          {scanBtn(found === 0)}
        </div>
      )}
    </>
  )

  // ─── Steps 2 and 3: the folder, then one drive at a time ───
  const s2: StepState = dest || before ? 'done' : canCopy ? 'now' : 'todo'
  const s3: StepState = allDone || before ? 'done' : dest && canCopy ? 'now' : 'todo'
  const doneCopied = allDone ? found : (before?.copied ?? 0)
  const doneTotal = allDone ? wanted : (before?.total ?? 0)
  const doneWhere = allDone ? where : (before?.where ?? '')

  return (
    <div>
      <StepList>
        <Step n={1} state={s1} title={t.st1}>{step1}</Step>

        {fsa !== false && (
          <Step n={2} state={s2} title={t.st2} note={s2 === 'todo' ? t.st2Hint : undefined}>
            {s2 !== 'todo' && (
              <>
                {dest || before ? (
                  <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13.5px] text-ink">
                    <span className="min-w-0 break-words font-medium">{dest ? where : before!.where}</span>
                    {canCopy && <Button size="sm" variant="ghost" disabled={busy} onClick={chooseDest}>{t.cpChange}</Button>}
                  </p>
                ) : (
                  <>
                    <Button variant="ink" iconLeft="inbox" onClick={chooseDest}>{t.cpChoose}</Button>
                    <p className="text-[12.5px] leading-relaxed text-ink/50">{t.cpInto(folderName)}</p>
                  </>
                )}
                {destErr && <p className="text-[12.5px] text-ruby">{destErr}</p>}
              </>
            )}
          </Step>
        )}

        {fsa !== false && (
          <Step n={3} state={s3} title={plan.length === 1 ? t.st3(label(plan[0].driveId)) : t.st3()} note={s3 === 'todo' ? t.st3Hint : before ? t.finWhen(formatDate(before.at, lang)) : undefined}>
            {dest && canCopy && (
              <>
                <ul className="divide-y hairline rounded-2xl border hairline">
                  {plan.map(g => {
                    const d = driveOf(g.driveId)
                    const name = label(g.driveId)
                    const r = runs[runKey(g)]
                    const ok = complete(g)
                    const spare = m?.spare.get(g.driveId) ?? 0
                    return (
                      <li key={g.driveId} className="space-y-2.5 px-4 py-3.5">
                        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5">
                          <div className="min-w-0">
                            <p className="flex flex-wrap items-center gap-2 text-[14px] font-semibold text-ink">
                              {ok && <Icon name="check" size={15} strokeWidth={2.2} className="shrink-0" />}
                              <span className="min-w-0 truncate">{name}</span>
                              {d && d.status !== 'ok' && <StatusTag drive={d} />}
                            </p>
                            <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[12.5px] text-ink/50">
                              <Icon name="mapPin" size={12} className="shrink-0" />
                              <span>{d?.kept || '—'}</span>
                              <span aria-hidden>·</span>
                              <span className="tabular-nums">{t.cpGroup(g.files, capacityText(g.bytes) || `${nf(g.bytes)} B`)}</span>
                            </p>
                          </div>
                          {r?.state === 'running' ? (
                            <Button size="sm" variant="ghost" onClick={() => (stop.current.aborted = true)}>{t.cpStop}</Button>
                          ) : (
                            <Button size="sm" variant={g === next ? 'ink' : 'outline'} iconLeft="copy" disabled={busy} onClick={() => copyFrom(g)}>
                              {r?.state === 'done' ? t.cpAgain : t.cpFrom(g.files, name)}
                            </Button>
                          )}
                        </div>
                        {!r && g === next && <p className="text-[12.5px] leading-relaxed text-ink/50">{t.cpPickHint(name)}</p>}
                        {r?.state !== 'running' && !ok && spare > 0 && (
                          <p className="text-[12.5px] leading-relaxed text-ink/55">
                            {t.cpSpare(spare, g.files)}{' '}
                            <button type="button" disabled={busy} onClick={() => skip(g.driveId, true)} className="-my-1.5 cursor-pointer py-1.5 font-medium text-ruby disabled:opacity-40">{t.cpUseOther}</button>
                          </p>
                        )}
                        {r?.state === 'running' && (
                          <div>
                            <div className="h-1.5 overflow-hidden rounded-full bg-fg/10">
                              <div className="h-full rounded-full bg-ruby transition-[width]" style={{ width: `${(r.done / Math.max(1, r.total)) * 100}%` }} />
                            </div>
                            <p className="mt-1.5 text-[12.5px] tabular-nums text-ink/60">{t.cpRunning(r.done, r.total)}</p>
                          </div>
                        )}
                        {r?.state === 'error' && <p className="text-[12.5px] leading-relaxed text-ruby">{r.message}</p>}
                        {r?.state === 'done' && <Outcome result={r.result} />}
                      </li>
                    )
                  })}
                </ul>
                {[...avoid].filter(id => driveOf(id)).map(id => (
                  <p key={id} className="text-[12.5px] leading-relaxed text-ink/55">
                    {t.cpSkipping(label(id))}{' '}
                    <button type="button" disabled={busy} onClick={() => skip(id, false)} className="-my-1.5 cursor-pointer py-1.5 font-medium text-ruby disabled:opacity-40">{t.cpUseAgain}</button>
                  </p>
                ))}
              </>
            )}
          </Step>
        )}
      </StepList>

      {fsa === false && found > 0 && <p className="mt-5 rounded-2xl bg-mist px-4 py-3 text-[13px] leading-relaxed text-ink/60">{t.cpNoFsa}</p>}

      {(allDone || before) && (
        <div className="mt-6 flex gap-3 rounded-2xl bg-mist px-4 py-4" role="status">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-ink text-white"><Icon name="check" size={14} strokeWidth={2.2} /></span>
          <div className="min-w-0 space-y-1.5 pt-[3px]">
            <p className="break-words text-[14.5px] font-semibold leading-snug text-ink">{doneCopied >= doneTotal ? t.finAll(doneCopied, doneWhere) : t.finSome(doneCopied, doneTotal, doneWhere)}</p>
            <p className="text-[13px] leading-relaxed text-ink/60">{t.finNext}</p>
            {allDone && m && m.missing.length > 0 && <p className="text-[13px] leading-relaxed text-ruby">{t.finMissing(m.missing.length)}</p>}
            {before && canCopy && (
              <div className="pt-1.5">
                <Button size="sm" variant="outline" iconLeft="copy" onClick={chooseDest}>{t.cpAgain}</Button>
              </div>
            )}
          </div>
        </div>
      )}

      <ScanFlow open={scanning} onClose={() => setScanning(false)} studioId={studioId} inline />
    </div>
  )
}

/** Locations come most-files-first per folder; the screen reads per drive, so the shelf is said once. */
function groupByDrive(locs: Location[]): { driveId: string; count: number; dirs: Location[] }[] {
  const by = new Map<string, { driveId: string; count: number; dirs: Location[] }>()
  for (const l of locs) {
    const g = by.get(l.driveId)
    if (g) {
      g.count += l.count
      g.dirs.push(l)
    } else by.set(l.driveId, { driveId: l.driveId, count: l.count, dirs: [l] })
  }
  return [...by.values()].sort((a, b) => b.count - a.count)
}

function Outcome({ result: r }: { result: CopyResult }) {
  const t = useT(DRV)
  const paths = (reason: CopyResult['failed'][number]['reason']) => r.failed.filter(f => f.reason === reason).map(f => f.path)
  const missing = paths('missing')
  const outside = paths('outside')
  const failed = paths('error')
  const full = r.failed.some(f => f.reason === 'full')
  const list = (items: string[]) => (
    <p className="max-h-28 overflow-y-auto break-words text-[12px] leading-relaxed text-ink/55" data-lenis-prevent>{items.join(', ')}</p>
  )
  return (
    <div className="space-y-1.5 text-[12.5px] leading-relaxed">
      <p className="font-medium text-ink">
        {t.cpDone(r.copied)} {r.skipped > 0 && <span className="font-normal text-ink/55">{t.cpSkipped(r.skipped)}</span>}
      </p>
      {full ? <p className="text-ruby">{t.cpFull}</p> : r.stopped && <p className="text-ink/60">{t.cpStopped}</p>}
      {outside.length > 0 && (<><p className="text-ruby">{t.cpOutside(outside.length)}</p>{list(outside)}</>)}
      {missing.length > 0 && (<><p className="text-ruby">{t.cpMissing(missing.length)}</p>{list(missing)}</>)}
      {failed.length > 0 && (<><p className="text-ruby">{t.cpFailed(failed.length)}</p>{list(failed)}</>)}
    </div>
  )
}

export default OriginalsFlow
