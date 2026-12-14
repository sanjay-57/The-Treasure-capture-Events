import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useParams } from 'react-router'
import { Icon } from '../../components/Icon'
import { formatDate, useLang, useT } from '../../lib/i18n'
import { toast } from '../../lib/ui'
import { isLan } from '../../api/mode'
import { settled } from '../../api/outbox'
import { resolveGalleryCode } from '../links'
import { bumpStage, useOsStore } from '../os/store'
import type { Project } from '../os/types'
import { useStudioStore } from '../store'
import { StudioTheme, useBrandHead } from '../theme'
import { useNeutralHead } from '../brand-head'
import type { Pick as ProofPick, PickerVersion, Proof, Studio, StudioEvent } from '../types'
import { graceLeftDays, linkOpen } from '../usage'
import { fill, galleryCopy, gateCopy, submitCopy } from './copy'
import { Gallery } from './Gallery'
import { Archived, Gate, NotEnabled, NotFound, NotReady, Paused } from './Gate'
import { useSelectionSync } from './hooks'
import { LightTable } from './LightTable'
import { quotaState, quotaText } from './logic'
import { useClientSession } from './session'
import { PickerChips, SaveIndicator, SubmitBar, SubmitModal, Submitted } from './SubmitBar'
import { CountPill, Stage, StudioChip } from './ui'

/**
 * /gallery/:code (project code) and /s/:code (legacy event code) — the
 * client's photo selection gallery. Mounted outside the TTC layout and
 * white-labelled with the photographer's studio (name, logo, accent).
 * Opened by project code, the project's portal PIN guards it.
 *
 * `embedded`: rendered inside the client portal (/p/:code/selection), which
 * already checked the PIN and draws its own nav, so no gate and no header here.
 */

const EMPTY: ProofPick[] = []

export default function ClientGallery({ embedded = false }: { embedded?: boolean }) {
  const params = useParams()
  const lc = (params.code ?? params.slug ?? '').toLowerCase()
  const projects = useOsStore(s => s.projects)
  const events = useStudioStore(s => s.events)
  const hit = useMemo(() => resolveGalleryCode(lc, projects, events), [lc, projects, events])
  const project = hit?.project
  const realEvent = hit?.event
  // By project code the project PIN opens it (one code, one PIN). By the gallery's own code a legacy gallery keeps
  // its own PIN, and a project's gallery (made without one) still needs the project PIN, never none.
  const event = useMemo(() => (realEvent && project && (project.code === lc || !realEvent.pin) ? { ...realEvent, pin: project.pin } : realEvent), [realEvent, project, lc])
  const studioId = project?.studioId ?? event?.studioId
  const studio = useStudioStore(s => (studioId ? s.studios.find(x => x.id === studioId) : undefined))
  const allProofs = useStudioStore(s => s.proofs)
  const picks = useStudioStore(s => (event ? s.picks[event.id] : undefined)) ?? EMPTY
  const proofs = useMemo(() => (event ? allProofs.filter(p => p.eventId === event.id).sort((a, b) => a.sort - b.sort) : []), [allProofs, event])
  const session = useClientSession(lc, event)
  const lang = useLang()

  // Outside the TTC Shell nobody else sets <html lang>; Tamil typography keys off it.
  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])

  useBrandHead(studio, studio ? `${event?.title ?? project?.name ?? ''} · ${studio.name}` : 'Gallery')
  // Code not found: no TTC title or icon leaks onto a customer page (plan 2.4).
  useNeutralHead(!embedded && (!studio || (!event && !project)) ? 'Gallery' : undefined)

  if (!studio || (!event && !project))
    return (
      <StudioTheme studio={{ accent: '#3f3f46' }}>
        <NotFound />
      </StudioTheme>
    )

  if (project && project.features?.gallery === false)
    return (
      <StudioTheme studio={studio}>
        <NotEnabled studio={studio} />
      </StudioTheme>
    )

  if (!event)
    return (
      <StudioTheme studio={studio}>
        <NotReady studio={studio} />
      </StudioTheme>
    )

  const picker: PickerVersion = project?.pickerOverride ?? studio.pickerVersion ?? 'normal'

  return (
    <StudioTheme studio={studio}>
      {!linkOpen(studio, project) ? (
        <Paused studio={studio} event={event} />
      ) : event.status === 'draft' || event.status === 'uploading' ? (
        <NotReady studio={studio} />
      ) : event.status === 'archived' ? (
        <Archived studio={studio} event={event} />
      ) : !session.entered && !embedded ? (
        <Gate
          studio={studio}
          event={event}
          cover={proofs.find(p => p.id === event.coverProofId) ?? proofs[0]}
          count={proofs.length}
          defaultName={session.name}
          graceDays={graceLeftDays(studio)}
          onEnter={session.enter}
          onLang={session.rememberLang}
        />
      ) : (
        <Workspace studio={studio} event={event} project={project} swipe={picker === 'swipe'} proofs={proofs} picks={picks} name={session.name} onName={session.setName} onLang={session.rememberLang} embedded={embedded} />
      )}
    </StudioTheme>
  )
}

/** The choosing screen. Also embedded in TTC's own dashboard for an order's gallery (S4). */
export function Workspace({ studio, event, project, swipe, proofs, picks, name, onName, onLang, embedded }: { studio: Studio; event: StudioEvent; project?: Project; swipe: boolean; proofs: Proof[]; picks: ProofPick[]; name: string; onName: (n: string) => void; onLang: (l: string) => void; embedded: boolean }) {
  const t = useT(galleryCopy)
  const g = useT(gateCopy)
  const s = useT(submitCopy)
  const lang = useLang()
  const togglePick = useStudioStore(x => x.togglePick)
  const setPickNote = useStudioStore(x => x.setPickNote)
  const submitSelection = useStudioStore(x => x.submitSelection)
  const [mode, setMode] = useState<'gallery' | 'table'>('gallery')
  const [confirm, setConfirm] = useState(false)
  const sync = useSelectionSync(event.id, picks)

  const canChoose = event.status === 'open'
  const proofIds = useMemo(() => new Set(proofs.map(p => p.id)), [proofs])
  // Only count picks whose proof still exists (the studio may have removed one).
  const livePicks = useMemo(() => picks.filter(p => proofIds.has(p.proofId)), [picks, proofIds])
  const picked = useMemo(() => new Set(livePicks.map(p => p.proofId)), [livePicks])
  const byId = useMemo(() => new Map(proofs.map(p => [p.id, p])), [proofs])
  const count = picked.size
  const status = quotaText(count, event.quota, s)
  const quota = quotaState(count, event.quota)

  const toggle = useCallback(
    (id: string) => {
      if (!canChoose) return
      if (!picked.has(id) && count + 1 === event.quota) toast(s.quotaToast)
      togglePick(event.id, id, name || undefined, !picked.has(id))
    },
    [canChoose, picked, count, event.quota, event.id, name, togglePick, s.quotaToast],
  )
  const note = useCallback((id: string, n: string) => canChoose && setPickNote(event.id, id, n), [canChoose, event.id, setPickNote])

  const submitting = useRef(false)
  const submit = async () => {
    // One submit at a time: a second tap during the modal's exit must not send it twice.
    if (submitting.current) return
    submitting.current = true
    try {
      // Hearts still waiting on this phone go first, or the studio would get a short list.
      if (isLan() && !(await settled(event.id))) {
        toast(s.waitOnline)
        return
      }
      // On the LAN server this is a round trip; it can be refused (offline, gallery closed meanwhile).
      await submitSelection(event.id)
    } finally {
      submitting.current = false
    }
    if (useStudioStore.getState().events.find(e => e.id === event.id)?.status !== 'submitted') return
    if (project) bumpStage(project.id, 'selection_received')
    setConfirm(false)
    setMode('gallery')
    toast(s.submittedToast)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <Stage className={embedded ? '!min-h-0 rounded-[24px]' : ''}>
      {!embedded && (
        <header className="sticky top-0 z-40 border-b border-ink/[0.06] bg-[rgba(10,10,10,0.78)] backdrop-blur-xl">
          <div className="mx-auto flex h-16 max-w-[1400px] items-center justify-between gap-3 px-5 sm:px-8">
            <StudioChip studio={studio} />
            {/* Tamil switched off for now: <LangToggle onPick={onLang} dark /> */}
            <CountPill count={count} quota={event.quota} kind={quota.kind} label={status} />
          </div>
        </header>
      )}

      <main className={embedded ? 'px-4 pb-36 pt-4 md:px-6' : 'mx-auto max-w-[1400px] px-5 pb-36 sm:px-8'}>
        <div className="flex flex-col gap-3 pb-2 pt-2 md:flex-row md:items-end md:justify-between">
          <div className="min-w-0">
            <h1 className="mt-5 text-balance font-display text-[28px] font-normal leading-[1.1] tracking-[-0.01em] md:text-[40px]">{event.title}</h1>
            <p className="mt-1.5 text-[14px] text-ink/55">
              {formatDate(event.date, lang)} · {proofs.length} {g.photos}
              {canChoose && event.deadline && (
                <>
                  {' · '}
                  {g.chooseBy} {formatDate(event.deadline, lang, { day: 'numeric', month: 'short' })}
                </>
              )}
            </p>
            {canChoose && <WhoIsChoosing name={name} onName={onName} />}
            <div className="mt-2 flex flex-wrap items-center gap-3">
              {embedded && <CountPill count={count} quota={event.quota} kind={quota.kind} label={status} />}
              <PickerChips picks={livePicks} />
              {canChoose && (
                <span className="sm:hidden">
                  <SaveIndicator state={sync} />
                </span>
              )}
            </div>
          </div>
          {swipe && canChoose && proofs.length > 0 && (
            <div role="group" aria-label={t.gallery} className="inline-flex shrink-0 self-start rounded-full border border-ink/10 bg-[#111111] p-1 text-[14px] font-medium md:self-auto">
              {(
                [
                  ['gallery', t.gallery, 'grid'],
                  ['table', t.lightTable, 'rows'],
                ] as const
              ).map(([k, label, icon]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setMode(k)}
                  aria-pressed={mode === k}
                  className={`flex h-10 items-center gap-1.5 rounded-full px-4 transition duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-vis)] ${mode === k ? 'bg-[#f2f2f2] text-[#0a0a0a]' : 'text-ink/60 hover:text-ink'}`}
                >
                  <Icon name={icon} size={15} />
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>

        {canChoose && sync === 'offline' && (
          <p className="mt-3 flex items-start gap-2.5 rounded-[12px] border border-amber-400/30 bg-amber-400/10 px-4 py-3 text-[14px] text-amber-200" role="status">
            <Icon name="info" size={16} className="mt-0.5 shrink-0" />
            {s.notSavedHint}
          </p>
        )}
        {event.status === 'submitted' && <Submitted studio={studio} event={event} count={count} />}
        {event.status === 'closed' && (
          <div className="mt-4 flex items-start gap-3 rounded-[20px] border border-ink/10 bg-[#111111] p-5 text-[14px] text-ink/65" role="status">
            <Icon name="lock" size={16} className="mt-0.5 shrink-0" />
            <span>
              <strong className="font-semibold text-ink">{g.closedTitle}.</strong> {g.closedBody}
            </span>
          </div>
        )}

        {swipe && mode === 'table' && canChoose ? (
          <LightTable event={event} proofs={proofs} picked={picked} quotaText={status} onToggle={toggle} onSubmit={() => setConfirm(true)} />
        ) : (
          <Gallery event={event} proofs={proofs} picks={livePicks} picked={picked} readOnly={!canChoose} onToggle={toggle} onNote={note} barOffset={embedded ? 0 : 64} />
        )}
      </main>

      {!embedded && <div className="pb-28" />}

      {canChoose && <SubmitBar count={count} quota={event.quota} status={status} sync={sync} onSubmit={() => setConfirm(true)} inPortal={embedded} />}
      <SubmitModal open={confirm} onClose={() => setConfirm(false)} onConfirm={submit} picks={livePicks} proofs={byId} quota={event.quota} status={status} />
    </Stage>
  )
}

/** "Who is choosing" inside the workspace: the portal's gallery has no gate to ask it, and a name can change. */
function WhoIsChoosing({ name, onName }: { name: string; onName: (n: string) => void }) {
  const g = useT(gateCopy)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(name)
  if (name && !editing)
    return (
      <p className="mt-2 flex flex-wrap items-center gap-2 text-[13px] text-ink/60">
        <Icon name="users" size={14} />
        {fill(g.choosingAs, { name })}
        <button type="button" onClick={() => { setDraft(name); setEditing(true) }} className="inline-flex min-h-11 cursor-pointer items-center font-medium text-[var(--accent-vis-text)] underline-offset-2 hover:underline">
          {g.whoChange}
        </button>
      </p>
    )
  const save = () => {
    onName(draft)
    setEditing(false)
  }
  return (
    <form className="mt-3 flex max-w-sm items-end gap-2" onSubmit={e => { e.preventDefault(); save() }}>
      <label className="min-w-0 flex-1">
        <span className="text-[12.5px] font-medium text-ink/70">{g.whoLabel}</span>
        <input
          value={draft}
          onChange={e => setDraft(e.target.value)}
          placeholder={g.whoPlaceholder}
          maxLength={40}
          autoComplete="given-name"
          className="mt-1 block h-11 w-full rounded-[12px] border border-ink/12 bg-[#111111] px-3 text-[16px] placeholder:text-ink/35 focus:border-[var(--accent-vis)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-vis-ring)]"
        />
      </label>
      <button type="submit" disabled={!draft.trim()} className="h-11 shrink-0 cursor-pointer rounded-full bg-[#f2f2f2] px-4 text-[14px] font-medium text-[#0a0a0a] disabled:opacity-40">
        {g.whoSave}
      </button>
    </form>
  )
}
