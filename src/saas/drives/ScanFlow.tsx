import { useEffect, useRef, useState } from 'react'
import { Icon } from '../../components/Icon'
import { Button, Modal } from '../../components/ui'
import { Progress, Switch, TextInput } from '../../pages/admin/kit'
import { useT } from '../../lib/i18n'
import { toast } from '../../lib/ui'
import { uid, useStudioStore } from '../store'
import { formatBytes } from '../usage'
import {
  clearScanNote, needsMeta, newMarkerId, Pass2, pickFsa, runPass1, sourceFromFiles, supportsFsa, VERIFY_KINDS, verifyCsv, verifyReport, writeMarker,
  type Pass1Result, type Pass2Progress, type Source, type StoredAsset, type VerifyItem, type WalkProgress,
} from '../scan'
import type { Drive } from '../types'
import { DRV } from './copy'
import { EASE_CLS, NOTE_BOX, StopHeader } from './parts'
import { acceptFingerprints, downloadText, invalidateAssets, nf, parseCapacity } from './data'
import { catalogueOnServer, readStamp, requestPersist, serverSink, writeStamp } from './catalogue'

type Step = 'pick' | 'identify' | 'walk' | 'confirm' | 'meta' | 'done' | 'error'

/**
 * Add / rescan / verify a drive: pick folder → say which drive it is →
 * pass 1 (names, sizes, dates) → optional pass 2 (EXIF, video headers,
 * fingerprints; pausable) → summary.
 */
export function ScanFlow({ open, onClose, studioId, driveId, verify = false, onDone, inline = false }: { open: boolean; onClose: () => void; studioId: string; driveId?: string; verify?: boolean; onDone?: (driveId: string) => void; /** Opened from inside another task: the last step returns there instead of offering the drive's page. */ inline?: boolean }) {
  const t = useT(DRV)
  const allDrives = useStudioStore(s => s.drives)
  const drives = allDrives.filter(d => d.studioId === studioId)
  const { addDrive, updateDrive, recordScan } = useStudioStore.getState()

  const [step, setStep] = useState<Step>('pick')
  const [fsa, setFsa] = useState(false)
  const [src, setSrc] = useState<Source | null>(null)
  const [choice, setChoice] = useState<string>('new')
  const [form, setForm] = useState({ label: '', kept: '', capacity: '' })
  const [walkP, setWalkP] = useState<WalkProgress>({ files: 0, bytes: 0, dir: '' })
  const [p1, setP1] = useState<Pass1Result | null>(null)
  const [target, setTarget] = useState<Drive | null>(null)
  const [fps, setFps] = useState(true)
  const [p2, setP2] = useState<Pass2Progress | null>(null)
  // Verify: what pass 2 found, kept for the list on the done step.
  const [checked, setChecked] = useState<{ mismatchedPaths: string[]; unreadablePaths: string[]; changed: StoredAsset[] } | null>(null)
  const [paused, setPaused] = useState(false)
  const [cancelled, setCancelled] = useState(false)
  const abort = useRef<AbortController | null>(null)
  const pass2 = useRef<Pass2 | null>(null)
  const inputRef = useRef<HTMLInputElement | null>(null)
  const sink = useRef<ReturnType<typeof serverSink> | null>(null)
  const [removal, setRemoval] = useState<{ removed: number; total: number } | null>(null)
  const answer = useRef<((remove: boolean) => void) | null>(null)

  useEffect(() => setFsa(supportsFsa()), [])
  useEffect(() => {
    if (!open) return
    setStep('pick')
    setSrc(null)
    setP1(null)
    setP2(null)
    setChecked(null)
    setTarget(null)
    setPaused(false)
    setCancelled(false)
    setRemoval(null)
    setChoice(driveId ?? 'new')
    setForm({ label: '', kept: '', capacity: '' })
  }, [open, driveId])
  // Closing the modal stops whatever is running.
  useEffect(() => () => {
    abort.current?.abort()
    pass2.current?.stop()
  }, [])

  const close = () => {
    // Closing at the "remove?" question keeps the files.
    answer.current?.(false)
    answer.current = null
    abort.current?.abort()
    pass2.current?.stop()
    onClose()
  }

  const known = src?.marker ? drives.find(d => d.markerId === src.marker!.markerId) : undefined
  const expected = driveId ? drives.find(d => d.id === driveId) : undefined

  const gotSource = (s: Source | null) => {
    if (!s) return
    setSrc(s)
    const k = s.marker ? drives.find(d => d.markerId === s.marker!.markerId) : undefined
    setChoice(k?.id ?? driveId ?? 'new')
    setForm(f => ({ ...f, label: s.marker?.label || s.rootName }))
    setStep('identify')
  }

  const pick = async (mode: 'read' | 'readwrite' = 'readwrite') => {
    if (fsa) {
      try {
        const s = await pickFsa(mode)
        setCancelled(!s)
        gotSource(s)
      } catch {
        toast(t.scanFailed, 'ruby')
      }
    } else inputRef.current?.click()
  }

  const capacity = parseCapacity(form.capacity)
  const canStart = choice !== 'new' || (form.label.trim() && capacity !== null)

  const start = async () => {
    if (!src) return
    requestPersist()
    // Resolve the drive record.
    let drive: Drive
    if (choice === 'new') {
      drive = await addDrive({
        studioId, label: form.label.trim(), markerId: src.marker?.markerId ?? newMarkerId(), kept: form.kept.trim(), notes: '', capacityBytes: capacity ?? undefined,
        usedBytes: 0, fileCount: 0, photoCount: 0, videoCount: 0, rawCount: 0, status: 'ok',
      })
    } else {
      drive = drives.find(d => d.id === choice)!
      // The drive already carries a marker from elsewhere: adopt it rather than rewrite the disk.
      if (src.marker && src.marker.markerId !== drive.markerId) {
        updateDrive(drive.id, { markerId: src.marker.markerId })
        drive = { ...drive, markerId: src.marker.markerId }
      }
    }
    if (!drive) return
    setTarget(drive)
    // The drive is here: that is what "last seen" records, even if the scan is stopped.
    updateDrive(drive.id, { lastSeenAt: new Date().toISOString() })
    // Write the marker on a new drive, and rewrite it when the drive was renamed since.
    if (src.reader === 'fsa' && (!src.marker || (src.marker.markerId === drive.markerId && src.marker.label !== drive.label))) {
      const ok = await writeMarker(src, { markerId: drive.markerId, studioId, label: drive.label, createdAt: src.marker?.createdAt || new Date().toISOString() })
      if (!ok && !src.marker) toast(t.markerFailed)
    }
    setStep('walk')
    const ac = new AbortController()
    abort.current = ac
    sink.current = catalogueOnServer() ? serverSink(drive.id) : null
    try {
      const r = await runPass1(src, drive.id, {
        signal: ac.signal,
        onProgress: setWalkP,
        scanId: uid('sc'),
        sink: sink.current ?? undefined,
        confirmRemove: (removed, total) =>
          new Promise<boolean>(resolve => {
            answer.current = resolve
            setRemoval({ removed, total })
            setStep('confirm')
          }),
      })
      answer.current = null
      abort.current = null
      invalidateAssets(drive.id)
      const cur = useStudioStore.getState().drives.find(d => d.id === drive.id)
      updateDrive(drive.id, { ...r.counts, lastScanAt: r.scan.at, lastSeenAt: r.scan.at, status: cur?.status === 'retired' ? 'retired' : 'ok' })
      if (sink.current) writeStamp(drive.id, { at: r.scan.at, dirty: sink.current.failed })
      if (!verify) recordScan(r.scan)
      setP1(r)
      const pending = r.assets.filter(a => needsMeta(a, verify)).length
      if (pending) setStep('meta')
      else finish(drive.id, r)
    } catch (e) {
      abort.current = null
      // Rows read before the stop are in this browser; if the server missed some, send them all next time.
      if (sink.current?.failed) writeStamp(drive.id, { ...readStamp(drive.id), dirty: true })
      if ((e as DOMException)?.name === 'AbortError') return
      setStep('error')
    }
  }

  const finish = (id: string, r: Pass1Result | null, mismatched = 0) => {
    clearScanNote(id)
    if (sink.current) {
      // Camera details went up after pass 1: a newer lastScanAt makes other laptops read the rows again.
      const at = new Date().toISOString()
      updateDrive(id, { lastScanAt: at })
      writeStamp(id, { at, dirty: sink.current.failed })
    }
    if (verify && r) recordScan({ ...r.scan, changed: r.scan.changed + mismatched })
    invalidateAssets(id)
    setStep('done')
    onDone?.(id)
  }

  const runMeta = async () => {
    if (!p1 || !target) return
    const queue = p1.assets.filter(a => needsMeta(a, verify))
    const job = new Pass2(queue, p1.files, { verify, fingerprints: fps, onProgress: setP2, sink: sink.current ?? undefined })
    pass2.current = job
    setP2({ ...job.progress })
    const out = await job.run()
    pass2.current = null
    if (verify) setChecked({ mismatchedPaths: job.mismatchedPaths, unreadablePaths: job.unreadablePaths, changed: out.filter(a => a.fpNow) })
    finish(target.id, p1, job.progress.mismatched)
  }

  const reply = (remove: boolean) => {
    setStep('walk')
    answer.current?.(remove)
    answer.current = null
  }

  const stepTitle = verify ? t.verifyTitle : t.scanTitle
  // Where the photographer is in the scan: the same four stops for a new drive, a rescan and a verify.
  const stops = [t.sfPick, verify || driveId ? t.sfConfirm : t.sfName, t.sfRead, verify ? t.sfCheck : t.sfMeta]
  const at = { pick: 0, identify: 1, walk: 2, confirm: 2, meta: 3, done: 4, error: -1 }[step]
  const listed = target ? (allDrives.find(d => d.id === target.id) ?? target) : null

  return (
    <Modal open={open} onClose={close} label={stepTitle}>
      <div className="p-6 pt-7 md:p-8">
        <span className="mb-5 flex h-11 w-11 items-center justify-center rounded-xl border border-ink/[0.08] text-ink">
          <Icon name={step === 'done' ? 'check' : verify ? 'eye' : 'refresh'} size={20} />
        </span>
        <h2 className="pr-10 font-display text-[24px] font-normal leading-tight text-ink">{stepTitle}</h2>
        {at >= 0 && (
          <div className="mt-5">
            <StopHeader steps={stops} current={at} />
          </div>
        )}

        {step === 'pick' && (
          <div className="mt-3 space-y-4 text-[14px] leading-relaxed text-ink/60">
            <p>{t.pickBody}</p>
            {verify && <p>{t.verifyHint}</p>}
            <p className={`${NOTE_BOX} text-[13px]`}>{fsa ? t.pickWrite : t.pickInput}</p>
            <input
              ref={el => {
                inputRef.current = el
                el?.setAttribute('webkitdirectory', '')
                el?.setAttribute('directory', '')
              }}
              type="file"
              multiple
              className="hidden"
              onChange={e => {
                const list = e.target.files
                // sourceFromFiles copies the list before the input is cleared; it reads the drive marker too.
                if (list) sourceFromFiles(list).then(gotSource, () => toast(t.scanFailed, 'ruby'))
                e.target.value = ''
              }}
            />
            <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
              <Button variant="ghost" onClick={close}>{t.cancel}</Button>
              {fsa && cancelled && <Button variant="outline" onClick={() => pick('read')}>{t.readOnly}</Button>}
              <Button variant="ink" iconLeft="inbox" onClick={() => pick()}>{t.choose}</Button>
            </div>
          </div>
        )}

        {step === 'identify' && src && (
          <div className="mt-3 space-y-4">
            <p className="text-[13px] text-ink/50">
              {t.folder}: <span className="font-medium text-ink">{src.rootName}</span>
            </p>
            {known ? (
              <div className={NOTE_BOX}>
                <p className="text-[14px] font-semibold text-ink">{t.recognised(known.label)}</p>
                <p className="mt-0.5 text-[13px] text-ink/55">{t.recognisedBody}</p>
                {expected && expected.id !== known.id && <p className="mt-2 text-[13px] font-medium text-ruby">{t.mismatch(known.label, expected.label)}</p>}
              </div>
            ) : (
              <>
                <div>
                  <p className="text-[14px] font-semibold text-ink">{t.whichDrive}</p>
                  <p className="mt-0.5 text-[13px] text-ink/55">{src.canWrite || src.marker ? t.whichBodyNew : t.whichBodyNoWrite}</p>
                </div>
                <div className="max-h-56 space-y-1.5 overflow-y-auto" data-lenis-prevent>
                  {[...drives.filter(d => d.status !== 'retired'), ...drives.filter(d => d.status === 'retired')].map(d => (
                    <Choice key={d.id} active={choice === d.id} onClick={() => setChoice(d.id)} title={d.label} sub={d.kept} />
                  ))}
                  <Choice active={choice === 'new'} onClick={() => setChoice('new')} title={t.newDrive} />
                </div>
                {choice === 'new' && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <TextInput className="sm:col-span-2" label={t.label} value={form.label} onChange={v => setForm({ ...form, label: v })} placeholder={t.labelPh} required />
                    <TextInput label={t.kept} value={form.kept} onChange={v => setForm({ ...form, kept: v })} placeholder={t.keptPh} />
                    <div>
                      <TextInput label={t.capacity} value={form.capacity} onChange={v => setForm({ ...form, capacity: v })} placeholder={t.capacityPh} />
                      {capacity === null && <p className="mt-1 text-[12px] text-ruby">{t.capacityBad}</p>}
                    </div>
                  </div>
                )}
              </>
            )}
            <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
              <Button variant="ghost" onClick={close}>{t.cancel}</Button>
              <Button variant="ink" onClick={start} disabled={!canStart}>{t.startScan}</Button>
            </div>
          </div>
        )}

        {step === 'walk' && (
          <div className="mt-4 space-y-3">
            <p className="text-[14px] text-ink/60">{t.walking}</p>
            <Progress value={0.15 + 0.7 * (1 - 1 / (1 + walkP.files / 4000))} />
            <p className="text-[13px] tabular-nums text-ink">
              {t.nFiles(walkP.files)} · {formatBytes(walkP.bytes)}
            </p>
            <p className="truncate text-[12px] text-ink/40">{walkP.dir || '/'}</p>
            <div className="flex justify-end pt-2">
              <Button variant="ghost" onClick={close}>{t.stop}</Button>
            </div>
          </div>
        )}

        {step === 'confirm' && removal && (
          <div className="mt-3 space-y-4">
            <p className="text-[15px] font-semibold text-ruby">
              {t.removeTitle(removal.removed, removal.total)} ({Math.round((removal.removed / removal.total) * 100)}%)
            </p>
            <p className="text-[14px] leading-relaxed text-ink/60">{t.removeBody}</p>
            <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
              <Button variant="ghost" onClick={() => reply(true)}>{t.removeOk}</Button>
              <Button variant="ink" onClick={() => reply(false)}>{t.removeKeep}</Button>
            </div>
          </div>
        )}

        {step === 'meta' && p1 && (
          <div className="mt-3 space-y-4">
            <Summary p1={p1} />
            {!p2 ? (
              <>
                <p className="text-[14px] leading-relaxed text-ink/60">{t.metaBody(p1.assets.filter(a => needsMeta(a, verify)).length)}</p>
                {!verify && <Switch checked={fps} onChange={setFps} label={t.fpToggle} />}
                <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
                  {!verify && <Button variant="ghost" onClick={() => target && finish(target.id, p1)}>{t.skip}</Button>}
                  <Button variant="ink" onClick={runMeta}>{verify ? t.verify : t.readMeta}</Button>
                </div>
              </>
            ) : (
              <>
                <p className="text-[14px] font-semibold text-ink">{t.metaTitle}</p>
                <Progress value={p2.total ? p2.done / p2.total : 1} />
                <p className="text-[13px] tabular-nums text-ink/60">
                  {nf(p2.done)} / {nf(p2.total)}
                  {verify && p2.mismatched > 0 && <span className="ml-2 font-medium text-ruby">· {nf(p2.mismatched)} {t.changed}</span>}
                </p>
                <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
                  <Button variant="ghost" onClick={() => pass2.current?.stop()}>{t.stop}</Button>
                  <Button
                    variant="outline"
                    iconLeft={paused ? 'play' : 'pause'}
                    onClick={() => {
                      const j = pass2.current
                      if (!j) return
                      if (j.isPaused) j.resume()
                      else j.pause()
                      setPaused(j.isPaused)
                    }}
                  >
                    {paused ? t.resume : t.pause}
                  </Button>
                </div>
              </>
            )}
          </div>
        )}

        {step === 'done' && (
          <div className="mt-3 space-y-4">
            <p className="text-[14px] font-semibold text-ink">{t.doneTitle}</p>
            {p1 && <Summary p1={p1} behind={!!sink.current?.failed} />}
            {verify && p1 && target && <VerifyList items={verifyReport(p1, checked, p1.assets)} drive={target} changed={checked?.changed ?? []} />}
            {!verify && listed && <p className="text-[13.5px] leading-relaxed text-ink/60">{t.doneNext(listed.label, listed.kept)}</p>}
            <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
              {target && !driveId && !inline ? (
                <>
                  <Button variant="ghost" onClick={close}>{t.close}</Button>
                  <Button variant="ink" to={`/studio/drives/${target.id}`} onClick={onClose}>{t.viewDrive}</Button>
                </>
              ) : (
                <Button variant="ink" onClick={close}>{t.close}</Button>
              )}
            </div>
          </div>
        )}

        {step === 'error' && (
          <div className="mt-3 space-y-4">
            <p className="text-[14px] text-ruby">{t.scanFailed}</p>
            <div className="flex justify-end">
              <Button variant="ghost" onClick={close}>{t.close}</Button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  )
}

/** Verify (D5): every file that differs from the last scan, by kind, with a CSV and "accept the new versions". */
function VerifyList({ items, drive, changed }: { items: VerifyItem[]; drive: Drive; changed: StoredAsset[] }) {
  const t = useT(DRV)
  const [limit, setLimit] = useState(50)
  const [accepted, setAccepted] = useState(false)
  if (!items.length) return <p className="text-[14px] text-ink/60">{t.allGood}</p>
  const accept = async () => {
    const n = await acceptFingerprints(drive.id, changed).catch(() => 0)
    setAccepted(true)
    if (n) toast(t.accepted(n))
  }
  const csv = () => {
    const slug = drive.label.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').toLowerCase() || 'drive'
    downloadText(`${slug}-verify-${new Date().toISOString().slice(0, 10)}.csv`, verifyCsv(items, drive))
  }
  return (
    <div className="space-y-3">
      <p className="text-[14px] font-medium text-ruby">{t.verifyList(items.length)}</p>
      <div className="max-h-64 overflow-y-auto rounded-xl border border-ink/[0.08]" data-lenis-prevent>
        {VERIFY_KINDS.map(k => {
          const list = items.filter(i => i.kind === k)
          if (!list.length) return null
          return (
            <div key={k} className="border-b border-ink/[0.08] px-4 py-2.5 last:border-b-0">
              <p className="text-[12.5px] font-semibold text-ink">
                {t[`vk_${k}`]} · {nf(list.length)}
              </p>
              <ul className="mt-1 space-y-0.5">
                {list.slice(0, limit).map(i => (
                  <li key={i.path} className="break-all text-[12.5px] text-ink/60">
                    /{i.path} <span className="text-ink/35">· {formatBytes(i.bytes)}</span>
                  </li>
                ))}
              </ul>
              {list.length > limit && (
                <button type="button" onClick={() => setLimit(l => l + 200)} className="mt-1 min-h-11 cursor-pointer text-[12.5px] font-medium text-ruby">
                  {t.showMore(list.length - limit)}
                </button>
              )}
            </div>
          )
        })}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" iconLeft="download" onClick={csv}>{t.verifyCsv}</Button>
        {changed.length > 0 && !accepted && <Button variant="ghost" size="sm" onClick={accept}>{t.acceptFp(changed.length)}</Button>}
      </div>
      {changed.length > 0 && !accepted && <p className="text-[12px] leading-relaxed text-ink/50">{t.acceptHint}</p>}
    </div>
  )
}

function Choice({ active, onClick, title, sub }: { active: boolean; onClick: () => void; title: string; sub?: string }) {
  return (
    <button type="button" onClick={onClick} className={`flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 text-left transition-colors duration-200 ${EASE_CLS} ${active ? 'border-ink bg-fg/[0.03]' : 'border-ink/10 hover:border-ink/30'}`}>
      <span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${active ? 'border-ink' : 'border-ink/25'}`}>{active && <span className="h-2 w-2 rounded-full bg-ink" />}</span>
      <span className="min-w-0">
        <span className="block truncate text-[14px] font-medium text-ink">{title}</span>
        {sub && <span className="block truncate text-[12px] text-ink/45">{sub}</span>}
      </span>
    </button>
  )
}

function Summary({ p1, behind }: { p1: Pass1Result; behind?: boolean }) {
  const t = useT(DRV)
  const s = p1.scan
  const notes = [
    p1.scope && t.scopeNote(p1.scope),
    s.moved ? t.movedNote(s.moved) : '',
    p1.unreadable.length ? t.unreadableNote(p1.unreadable.length) : '',
    p1.declined ? t.declinedNote(p1.declined) : '',
    behind ? t.serverBehind : '',
  ].filter(Boolean)
  return (
    <>
      <div className="grid grid-cols-2 gap-2 rounded-xl border border-ink/[0.08] p-4 text-[13px] sm:grid-cols-4">
        <Stat v={nf(p1.counts.fileCount)} l={t.files} />
        <Stat v={`+${nf(s.added)}`} l={t.added} />
        <Stat v={`−${nf(s.removed)}`} l={t.removed} />
        <Stat v={nf(s.changed)} l={t.changed} />
      </div>
      {notes.length > 0 && (
        <ul className="space-y-1 text-[13px] leading-relaxed text-ink/60">
          {notes.map(x => (
            <li key={x}>{x}</li>
          ))}
        </ul>
      )}
    </>
  )
}

const Stat = ({ v, l }: { v: string; l: string }) => (
  <div>
    <p className="font-display text-[19px] tabular-nums text-ink">{v}</p>
    <p className="text-ink/50">{l}</p>
  </div>
)
