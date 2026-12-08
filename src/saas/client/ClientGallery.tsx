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
import { StudioMark, StudioTheme, useBrandHead } from '../theme'
import type { Pick as ProofPick, PickerVersion, Proof, Studio, StudioEvent } from '../types'
import { graceLeftDays, linkOpen } from '../usage'
import { fill, galleryCopy, gateCopy, submitCopy } from './copy'
import { Gallery } from './Gallery'
import { Archived, Gate, NotEnabled, NotFound, NotReady, Paused } from './Gate'
import { useSelectionSync } from './hooks'
import { LightTable } from './LightTable'
import { quotaText } from './logic'
import { useClientSession } from './session'
import { PickerChips, SaveIndicator, SubmitBar, SubmitModal, Submitted } from './SubmitBar'
import { LangToggle } from './ui'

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
        toast(s.waitOnline, 'ruby')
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
    <div className={embedded ? 'text-ink' : 'min-h-[100svh] bg-white text-ink'}>
      {!embedded && (
        <header className="mx-auto flex max-w-[1400px] items-center justify-between gap-3 px-4 py-4 md:px-8">
          <span className="flex min-w-0 items-center gap-3">
            <StudioMark studio={studio} size={36} />
            <span className="truncate font-display text-[17px] font-medium">{studio.name}</span>
          </span>
          <LangToggle onPick={onLang} />
        </header>
      )}

      <main className={embedded ? 'pb-36' : 'mx-auto max-w-[1400px] px-4 pb-36 md:px-8'}>
        <div className="flex flex-col gap-3 pb-2 pt-2 md:flex-row md:items-end md:justify-between">
          <div className="min-w-0">
            <h1 className="text-balance font-display text-[28px] font-medium leading-[1.1] md:text-[40px]">{event.title}</h1>
            {project?.theme && <p className="mt-1 text-[14px] font-medium text-[var(--accent)]">{project.theme}</p>}
            <p className="mt-1.5 text-[13.5px] text-ink/55">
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
              <PickerChips picks={livePicks} />
              {canChoose && (
                <span className="sm:hidden">
                  <SaveIndicator state={sync} />
                </span>
              )}
            </div>
          </div>
          {swipe && canChoose && proofs.length > 0 && (
            <div role="group" aria-label={t.gallery} className="inline-flex shrink-0 self-start rounded-full bg-fg/[0.05] p-1 text-[13px] font-medium md:self-auto">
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
                  className={`flex h-9 items-center gap-1.5 rounded-full px-3.5 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ring)] ${mode === k ? 'bg-white text-ink shadow-sm' : 'text-ink/55 hover:text-ink'}`}
                >
                  <Icon name={icon} size={15} />
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>

        {canChoose && sync === 'offline' && (
          <p className="mt-3 rounded-2xl bg-amber-50 px-4 py-3 text-[13px] text-amber-950" role="status">
            {s.notSavedHint}
          </p>
        )}
        {event.status === 'submitted' && <Submitted studio={studio} event={event} count={count} />}
        {event.status === 'closed' && (
          <div className="mt-4 flex items-start gap-3 rounded-2xl bg-fg/[0.04] p-4 text-[13.5px] text-ink/65" role="status">
            <Icon name="lock" size={16} className="mt-0.5 shrink-0" />
            <span>
              <strong className="font-semibold text-ink">{g.closedTitle}.</strong> {g.closedBody}
            </span>
          </div>
        )}

        {swipe && mode === 'table' && canChoose ? (
          <LightTable event={event} proofs={proofs} picked={picked} quotaText={status} onToggle={toggle} onSubmit={() => setConfirm(true)} />
        ) : (
          <Gallery event={event} proofs={proofs} picks={livePicks} picked={picked} readOnly={!canChoose} onToggle={toggle} onNote={note} />
        )}
      </main>

      {!embedded && <div className="pb-28" />}

      {canChoose && <SubmitBar count={count} quota={event.quota} status={status} sync={sync} onSubmit={() => setConfirm(true)} inPortal={embedded} />}
      <SubmitModal open={confirm} onClose={() => setConfirm(false)} onConfirm={submit} picks={livePicks} proofs={byId} quota={event.quota} status={status} />
    </div>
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
        <button type="button" onClick={() => { setDraft(name); setEditing(true) }} className="cursor-pointer font-medium text-[var(--accent)] underline-offset-2 hover:underline">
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
          className="mt-1 block h-10 w-full rounded-xl border border-ink/15 bg-white px-3 text-[14px] focus:border-[var(--accent)] focus:outline-none focus:ring-4 focus:ring-[var(--accent-ring)]"
        />
      </label>
      <button type="submit" disabled={!draft.trim()} className="h-10 shrink-0 cursor-pointer rounded-full bg-[var(--accent)] px-4 text-[13px] font-semibold text-[var(--accent-ink)] disabled:opacity-40">
        {g.whoSave}
      </button>
    </form>
  )
}
