import { useMemo, useState } from 'react'
import { Icon } from '../../../components/Icon'
import { Button } from '../../../components/ui'
import { ConfirmModal, FormSelect, Panel } from '../../../pages/admin/kit'
import { useT } from '../../../lib/i18n'
import { toast } from '../../../lib/ui'
import { exportGroups, hasSpace, selectionCsv, selectionTxt } from '../../lightroom'
import { useStudioStore } from '../../store'
import { useOsStore } from '../../os/store'
import type { StudioEvent } from '../../types'
import { ProofThumb } from '../ProofThumb'
import { downloadText, fileSafe } from '../shared'
import { OriginalsFlow } from '../../drives/OriginalsFlow'
import { Step, StepList } from '../../drives/steps'
import { EASE } from '../../brand/index'

const copy = {
  none: { en: 'No photos chosen yet', ta: 'இன்னும் படங்கள் தேர்வு செய்யப்படவில்லை' },
  noneB: { en: 'When your client picks photos they appear here.', ta: 'வாடிக்கையாளர் படங்களைத் தேர்ந்ததும் இங்கே தோன்றும்.' },
  getTitle: { en: 'Get the chosen photos', ta: 'தேர்ந்த படங்களைப் பெறுங்கள்' },
  getSub: { en: (x: number) => (x === 1 ? '1 photo chosen. Pick how you want it.' : `${x} photos chosen. Pick how you want them.`), ta: (x: number) => `${x} படங்கள் தேர்வாகியுள்ளன. எப்படிப் பெற வேண்டும் என்று தேருங்கள்.` },
  rCopy: { en: 'Copy the originals into a folder', ta: 'மூலக் கோப்புகளை ஒரு கோப்புறைக்கு நகலெடு' },
  rCopyB: { en: 'We find the RAW files on your drives and copy them into one folder. For a fresh Lightroom import, or to hand to an editor.', ta: 'உங்கள் டிரைவ்களில் RAW கோப்புகளைக் கண்டுபிடித்து ஒரே கோப்புறைக்கு நகலெடுப்போம். புதிய Lightroom import-க்கு அல்லது எடிட்டரிடம் கொடுக்க.' },
  rLr: { en: 'Filter them in Lightroom', ta: 'Lightroom-ல் வடிகட்டு' },
  rLrB: { en: 'The shoot is already in your Lightroom catalogue. One pasted line shows only the chosen photos.', ta: 'படப்பிடிப்பு ஏற்கனவே உங்கள் Lightroom catalogue-ல் உள்ளது. ஒரு வரியை ஒட்டினால் தேர்ந்த படங்கள் மட்டும் தெரியும்.' },
  lr: { en: 'Copy for Lightroom', ta: 'Lightroom-க்கு நகலெடு' },
  lr1: { en: 'Copy the list', ta: 'பட்டியலை நகலெடுங்கள்' },
  lr2: { en: 'Open the shoot in Lightroom Classic', ta: 'Lightroom Classic-ல் படப்பிடிப்பைத் திறங்கள்' },
  lr2B: { en: 'In the Library module, click the folder that holds this shoot (or All Photographs).', ta: 'Library பகுதியில், இந்தப் படப்பிடிப்பு உள்ள கோப்புறையை (அல்லது All Photographs) அழுத்துங்கள்.' },
  lr3: { en: 'Paste it into the filter', ta: 'வடிகட்டியில் ஒட்டுங்கள்' },
  lr3B: { en: 'Press \\ to show the filter bar and choose Text. Set the first menu to Filename and the second to Contains, then paste. Only the chosen photos stay on screen.', ta: 'வடிகட்டிப் பட்டையைக் காட்ட \\ அழுத்தி, Text-ஐத் தேருங்கள். முதல் பட்டியலை Filename என்றும் இரண்டாவதை Contains என்றும் வைத்து, ஒட்டுங்கள். தேர்ந்த படங்கள் மட்டும் திரையில் இருக்கும்.' },
  copied: { en: 'Copied. Paste it into the Lightroom filter.', ta: 'நகலெடுக்கப்பட்டது. Lightroom வடிகட்டியில் ஒட்டுங்கள்.' },
  listOnly: { en: 'Only need the list?', ta: 'பட்டியல் மட்டும் வேண்டுமா?' },
  split: {
    en: 'Two or more cameras produced the same filenames, so the list is split per camera body. Filter each camera’s folder in Lightroom with its own line, otherwise the other body’s photo with the same name shows up too.',
    ta: 'இரண்டு அல்லது அதிக கேமராக்கள் ஒரே கோப்புப் பெயர்களை உருவாக்கின; எனவே பட்டியல் கேமரா வாரியாகப் பிரிக்கப்பட்டது. ஒவ்வொரு கேமராவின் கோப்புறையையும் அதன் வரியால் வடிகட்டுங்கள், இல்லையெனில் மற்ற கேமராவின் அதே பெயருள்ள படமும் வரும்.',
  },
  photos: { en: 'photos', ta: 'படங்கள்' },
  spaces: { en: 'These names contain a space, which Lightroom’s search splits on. Find them by hand:', ta: 'இந்தப் பெயர்களில் இடைவெளி உள்ளது; Lightroom தேடல் அதில் பிரியும். கையால் தேடுங்கள்:' },
  txt: { en: 'Download TXT', ta: 'TXT பதிவிறக்கு' },
  csv: { en: 'Download CSV', ta: 'CSV பதிவிறக்கு' },
  chosen: { en: 'Chosen photos', ta: 'தேர்ந்த படங்கள்' },
  by: { en: 'by', ta: '' },
  actions: { en: 'Gallery', ta: 'காட்சியகம்' },
  reopen: { en: 'Reopen for', ta: 'மீண்டும் திறக்கும் காலம்' },
  reopenBtn: { en: 'Reopen', ta: 'மீண்டும் திற' },
  reopened: { en: 'Gallery reopened', ta: 'காட்சியகம் மீண்டும் திறக்கப்பட்டது' },
  close: { en: 'Close gallery', ta: 'காட்சியகத்தை மூடு' },
  closed: { en: 'Gallery closed', ta: 'காட்சியகம் மூடப்பட்டது' },
  archive: { en: 'Archive', ta: 'காப்பகப்படுத்து' },
  archiveTitle: { en: 'Archive this event?', ta: 'இந்த நிகழ்வைக் காப்பகப்படுத்தவா?' },
  archiveBody: {
    en: 'All previews are deleted from storage and the client link stops showing photos. The selection list, notes and filenames are kept, so you can still copy it for Lightroom.',
    ta: 'அனைத்து முன்னோட்டங்களும் சேமிப்பிலிருந்து நீக்கப்படும்; வாடிக்கையாளர் இணைப்பில் படங்கள் தெரியாது. தேர்வுப் பட்டியல், குறிப்புகள், கோப்புப் பெயர்கள் இருக்கும்; Lightroom-க்கு நகலெடுக்கலாம்.',
  },
  days: { en: 'days', ta: 'நாட்கள்' },
  archivedNote: { en: 'Archived: previews deleted, list kept.', ta: 'காப்பகம்: முன்னோட்டங்கள் நீக்கப்பட்டன, பட்டியல் உள்ளது.' },
}

const REOPEN_DAYS = ['3', '7', '14'] as const

type Route = 'copy' | 'lightroom'
const ROUTE_KEY = (studioId: string) => `tce-sel-route:${studioId}`
/** The way this studio last took; a studio's habit rarely changes between weddings. */
function lastRoute(studioId: string): Route | null {
  try {
    const v = typeof localStorage !== 'undefined' ? localStorage.getItem(ROUTE_KEY(studioId)) : null
    return v === 'copy' || v === 'lightroom' ? v : null
  } catch {
    return null
  }
}

export function SelectionTab({ event: ev }: { event: StudioEvent }) {
  const t = useT(copy)
  const allProofs = useStudioStore(s => s.proofs)
  const picks = useStudioStore(s => s.picks[ev.id])
  const reopenEvent = useStudioStore(s => s.reopenEvent)
  const closeEvent = useStudioStore(s => s.closeEvent)
  const archiveEvent = useStudioStore(s => s.archiveEvent)
  const logActivity = useStudioStore(s => s.logActivity)
  const project = useOsStore(s => s.projects.find(p => p.galleryEventId === ev.id && p.studioId === ev.studioId))
  const setStage = useOsStore(s => s.setStage)
  const [days, setDays] = useState<(typeof REOPEN_DAYS)[number]>('7')
  const [confirmArchive, setConfirmArchive] = useState(false)
  // With no drive listed yet the Lightroom line works at once, so it is the default; with drives, the copy is.
  const hasDrives = useStudioStore(s => s.drives.some(d => d.studioId === ev.studioId))
  const [chosenRoute, setChosenRoute] = useState<Route | null>(() => lastRoute(ev.studioId))
  const route: Route = chosenRoute ?? (hasDrives ? 'copy' : 'lightroom')
  const pickRoute = (r: Route) => {
    setChosenRoute(r)
    try {
      localStorage.setItem(ROUTE_KEY(ev.studioId), r)
    } catch {
      /* private mode */
    }
  }
  const [listCopied, setListCopied] = useState(false)

  const pickList = useMemo(() => picks ?? [], [picks])
  const selected = useMemo(() => {
    const ids = new Set(pickList.map(p => p.proofId))
    return allProofs.filter(p => p.eventId === ev.id && ids.has(p.id)).sort((a, b) => a.sort - b.sort)
  }, [allProofs, pickList, ev.id])
  const pickOf = useMemo(() => new Map(pickList.map(p => [p.proofId, p])), [pickList])
  const groups = useMemo(() => exportGroups(selected), [selected])
  const wantedFiles = useMemo(() => selected.map(p => ({ filename: p.filename, serial: p.serial })), [selected])
  const spaced = selected.filter(p => hasSpace(p.filename))
  const chapterName = (k: string) => ev.chapters.find(c => c.key === k)?.name ?? k
  const base = fileSafe(ev.title)

  const copyLine = (line: string) => {
    navigator.clipboard?.writeText(line).then(() => toast(t.copied)).catch(() => {})
    setListCopied(true)
    logActivity(ev.id, 'exported', 'Lightroom')
  }

  return (
    <div className="grid grid-cols-1 gap-6 [&>*]:min-w-0">
      {/* The job after a submit: the chosen photos, as originals in a folder or as a Lightroom filter. */}
      {selected.length > 0 && (
        <Panel className="rounded-[20px]! shadow-none!" title={t.getTitle} subtitle={t.getSub(selected.length)} icon="inbox">
          <div role="radiogroup" aria-label={t.getTitle} className="grid gap-4 sm:grid-cols-2">
            <RouteCard n="01" active={route === 'copy'} onClick={() => pickRoute('copy')} title={t.rCopy} body={t.rCopyB} />
            <RouteCard n="02" active={route === 'lightroom'} onClick={() => pickRoute('lightroom')} title={t.rLr} body={t.rLrB} />
          </div>

          {/* Kept mounted so a chosen folder and a running copy survive a look at the other way. */}
          <div className={route === 'copy' ? 'mt-6' : 'hidden'}>
            <OriginalsFlow key={ev.id} studioId={ev.studioId} filenames={wantedFiles} folderName={`${base}-chosen`} storageKey={ev.id} onCopied={(copied, total) => logActivity(ev.id, 'originals', `${copied} / ${total}`)} />
          </div>

          {route === 'lightroom' && (
            <StepList className="mt-6">
              <Step n={1} state={listCopied ? 'done' : 'now'} title={t.lr1}>
                {groups.length > 1 && <p className="flex items-start gap-2 rounded-[12px] border border-ink/[0.08] px-3 py-2 text-[13px] leading-relaxed text-ink/70"><Icon name="info" size={14} className="mt-0.5 shrink-0" />{t.split}</p>}
                {groups.map(g => (
                  <div key={g.label}>
                    {groups.length > 1 && <p className="mb-1.5 text-[13px] font-medium text-ink">{g.label}<span className="font-normal text-ink/45"> · {g.proofs.length} {t.photos}</span></p>}
                    <p className="max-h-28 overflow-y-auto break-words rounded-[12px] bg-fg/[0.04] px-3 py-2 font-mono text-[12px] leading-relaxed text-ink/80" data-lenis-prevent>{g.line}</p>
                    <div className="mt-2.5">
                      <Button size={groups.length > 1 ? 'sm' : 'md'} variant={listCopied ? 'outline' : 'ink'} iconLeft="copy" onClick={() => copyLine(g.line)}>{t.lr}</Button>
                    </div>
                  </div>
                ))}
                {spaced.length > 0 && (
                  <p className="rounded-[12px] border border-amber-600/30 bg-amber-500/[0.08] px-3 py-2 text-[12.5px] leading-relaxed text-amber-900 dark:text-amber-300">{t.spaces} <span className="font-mono">{spaced.map(p => p.filename).join(' · ')}</span></p>
                )}
              </Step>
              <Step n={2} state={listCopied ? 'now' : 'todo'} title={t.lr2} note={t.lr2B} />
              <Step n={3} state={listCopied ? 'now' : 'todo'} title={t.lr3} note={t.lr3B} />
            </StepList>
          )}

          <div className="mt-6 flex flex-wrap items-center gap-2 border-t hairline pt-4">
            <span className="mr-1 text-[13px] text-ink/55">{t.listOnly}</span>
            <Button size="sm" variant="outline" iconLeft="download" onClick={() => downloadText(`${base}-selection.txt`, selectionTxt(selected))}>{t.txt}</Button>
            <Button size="sm" variant="outline" iconLeft="download" onClick={() => downloadText(`${base}-selection.csv`, selectionCsv(selected, pickList, chapterName), 'text/csv')}>{t.csv}</Button>
          </div>
        </Panel>
      )}

      {/* Gallery actions */}
      <Panel className="rounded-[20px]! shadow-none!" title={t.actions} icon="settings">
        {ev.status === 'archived' ? (
          <p className="text-[13.5px] text-ink/60">{t.archivedNote}</p>
        ) : (
          <div className="flex flex-wrap items-end gap-3">
            {/* Reopen is for a gallery the customer can no longer change; it never shortens the deadline. */}
            {(ev.status === 'submitted' || ev.status === 'closed') && (
              <>
                <FormSelect className="w-40" label={t.reopen} value={days} onChange={setDays} options={REOPEN_DAYS.map(d => ({ value: d, label: `${d} ${t.days}` }))} />
                <Button
                  variant="outline"
                  iconLeft="refresh"
                  onClick={() => {
                    reopenEvent(ev.id, Number(days))
                    // The customer is choosing again, so the project's work stage steps back from "received".
                    if (project?.stage === 'selection_received') setStage(project.id, 'selection_sent')
                    toast(t.reopened)
                  }}
                >
                  {t.reopenBtn}
                </Button>
              </>
            )}
            {ev.status !== 'closed' && <Button variant="outline" iconLeft="lock" onClick={() => { closeEvent(ev.id); toast(t.closed) }}>{t.close}</Button>}
            <Button variant="ghost" iconLeft="inbox" onClick={() => setConfirmArchive(true)}>{t.archive}</Button>
          </div>
        )}
      </Panel>

      {/* Chosen proofs */}
      <Panel className="rounded-[20px]! shadow-none!" title={t.chosen} subtitle={`${selected.length} / ${ev.quota}`} icon="heart">
        {selected.length === 0 ? (
          <div className="py-6 text-center"><p className="text-[15px] font-medium text-ink">{t.none}</p><p className="mt-1 text-[13px] text-ink/50">{t.noneB}</p></div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {selected.map(p => {
              const pk = pickOf.get(p.id)
              return (
                <div key={p.id}>
                  <ProofThumb proof={p} />
                  {(pk?.by || pk?.note) && (
                    <div className="mt-1 px-1 text-[11.5px] leading-snug">
                      {pk.by && <p className="text-ink/50">{t.by} {pk.by}</p>}
                      {pk.note && <p className="mt-0.5 border-l-2 border-ruby pl-2 italic text-ink/75">“{pk.note}”</p>}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </Panel>

      <ConfirmModal open={confirmArchive} onClose={() => setConfirmArchive(false)} onConfirm={() => { archiveEvent(ev.id); setConfirmArchive(false) }} title={t.archiveTitle} body={t.archiveBody} confirmLabel={t.archive} icon="inbox" />
    </div>
  )
}

/** One of the two ways to get the chosen photos, as a large radio card. */
function RouteCard({ n, active, onClick, title, body }: { n: string; active: boolean; onClick: () => void; title: string; body: string }) {
  return (
    <button type="button" role="radio" aria-checked={active} onClick={onClick} style={{ transitionTimingFunction: EASE }} className={`flex min-h-11 cursor-pointer flex-col rounded-[20px] border p-5 text-left transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ruby sm:p-6 ${active ? 'border-ink' : 'border-ink/[0.08] hover:border-ink/30'}`}>
      <span className="flex items-center justify-between gap-3">
        <span className="t-label text-ink/45">{n}</span>
        <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${active ? 'border-ink' : 'border-ink/25'}`}>{active && <span className="h-2.5 w-2.5 rounded-full bg-ink" />}</span>
      </span>
      <span className="mt-4 block font-display text-[20px] font-normal leading-snug text-ink">{title}</span>
      <span className="mt-2 block text-[13px] leading-relaxed text-ink/55">{body}</span>
    </button>
  )
}
