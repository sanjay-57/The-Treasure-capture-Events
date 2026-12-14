import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { isLan } from '../../api/mode'
import { checkPin, gateOpen } from '../../api/auth'
import { settled, useOutbox } from '../../api/outbox'
import { useParams } from 'react-router'
import { Icon } from '../../components/Icon'
import { HowToPose, PoseImage } from '../../components/poses'
import { useLang, useT } from '../../lib/i18n'
import type { PoseDef } from '../../lib/poses'
import { toast } from '../../lib/ui'
import { GateFrame, NotEnabled } from '../client/Gate'
import { pinCopy, pinMessage } from '../client/copy'
import { AccentButton, LangToggle, Notice } from '../client/ui'
import { resolvePosesCode } from '../links'
import { useOsStore } from '../os/store'
import type { PoseAnswer, PosePlan, Project } from '../os/types'
import { pinKey } from '../portal/helpers'
import { useStudioStore } from '../store'
import { StudioMark, StudioTheme, useBrandHead } from '../theme'
import type { Studio } from '../types'
import { linkOpen } from '../usage'
import { fill, posesCopy } from './copy'
import { planPoses, poseProgress, shotList } from './logic'

/**
 * /poses/:code — the photographer's customer rates the poses the studio sent
 * (Yes / No), before the shoot. White-labelled: studio name, logo and accent
 * only. Gated by the project's portal PIN; unlocking here or on the portal
 * unlocks both for the tab session. Answers save to the store as they go.
 */

const ss = () => (typeof window !== 'undefined' ? window.sessionStorage : undefined)
const ssGet = (k: string) => {
  try {
    return ss()?.getItem(k) ?? null
  } catch {
    return null
  }
}
const ssSet = (k: string, v: string) => {
  try {
    ss()?.setItem(k, v)
  } catch {
    /* private mode: ask again next time */
  }
}

export default function PoseChooser() {
  const { code = '' } = useParams()
  const lc = code.toLowerCase()
  const t = useT(posesCopy)
  const lang = useLang()
  const project = useOsStore(s => resolvePosesCode(lc, s.projects))
  const studio = useStudioStore(s => (project ? s.studios.find(x => x.id === project.studioId) : undefined))
  const [unlocked, setUnlocked] = useState(() => (project ? (isLan() ? gateOpen('project', project.id) : ssGet(pinKey(lc)) === project.pin) : false))

  useEffect(() => {
    setUnlocked(project ? (isLan() ? gateOpen('project', project.id) : ssGet(pinKey(lc)) === project.pin) : false)
  }, [lc, project?.pin]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])

  // Without the LAN server the studio's changes are in this browser's storage: pick them up from
  // the studio's tab (the live stream does this on the server).
  useEffect(() => {
    if (isLan()) return
    const on = (e: StorageEvent) => {
      if (e.key === useOsStore.persist.getOptions().name) void useOsStore.persist.rehydrate()
    }
    window.addEventListener('storage', on)
    return () => window.removeEventListener('storage', on)
  }, [])

  useBrandHead(project ? studio : undefined, project && studio ? `${t.title} · ${studio.name}` : t.title)

  if (!project || !studio)
    return (
      <StudioTheme studio={{ accent: '#3f3f46' }}>
        <GateFrame>
          <Notice icon="search" title={t.notFoundTitle} body={t.notFoundBody} />
        </GateFrame>
      </StudioTheme>
    )

  const plan = project.poses

  return (
    <StudioTheme studio={studio}>
      {!linkOpen(studio, project) ? (
        <GateFrame studio={studio}>
          <Notice icon="pause" title={t.pausedTitle} body={t.pausedBody} />
        </GateFrame>
      ) : project.features?.poses === false ? (
        <NotEnabled studio={studio} />
      ) : !unlocked ? (
        // PIN first, even before the poses are sent: an opened link follows the studio live, so
        // "not ready" turns into the poses the moment they are sent, without a reload.
        <PinGate
          studio={studio}
          project={project}
          onOk={() => {
            ssSet(pinKey(lc), project.pin)
            setUnlocked(true)
          }}
        />
      ) : !plan?.sentAt || !planPoses(plan).length ? (
        <GateFrame studio={studio}>
          <Notice icon="camera" title={t.notReadyTitle} body={fill(t.notReadyBody, { studio: studio.name })} />
        </GateFrame>
      ) : (
        <Chooser studio={studio} project={project} plan={plan} />
      )}
    </StudioTheme>
  )
}

export function PinGate({ studio, project, onOk, title, enter }: { studio: Studio; project: Project; onOk: () => void; title?: string; enter?: string }) {
  const t = useT(posesCopy)
  const pc = useT(pinCopy)
  const [pin, setPin] = useState('')
  const [problem, setProblem] = useState('')
  const wrong = !!problem
  const submit = (e: FormEvent) => {
    e.preventDefault()
    void checkPin(project.code, pin, project.pin).then(r => (r.ok ? onOk() : setProblem(r.why === 'wrong' ? t.pinWrong : pinMessage(r, pc))))
  }
  return (
    <GateFrame studio={studio}>
      <form onSubmit={submit} className="mx-auto w-full max-w-sm px-6 py-12 text-center">
        <p className="t-label text-[var(--accent)]">{t.kicker}</p>
        <h1 className="mt-2 text-balance font-display text-[32px] font-medium leading-[1.1]">{title ?? t.title}</h1>
        <p className="mt-2 text-[14px] text-ink/55">
          {project.name}
        </p>
        <label className="mt-8 block text-left">
          <span className="text-[13px] font-medium">{t.pinLabel}</span>
          <input
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={4}
            value={pin}
            onChange={e => {
              setPin(e.target.value.replace(/\D/g, '').slice(0, 4))
              setProblem('')
            }}
            aria-invalid={wrong}
            aria-describedby="poses-pin-hint"
            className="mt-1.5 h-14 w-full rounded-2xl border border-ink/15 bg-white text-center font-mono text-[24px] tracking-[0.4em] outline-none focus:border-[var(--accent)] focus:ring-4 focus:ring-[var(--accent-ring)]"
          />
          <span id="poses-pin-hint" className={`mt-1.5 block text-[12px] ${wrong ? 'text-red-600' : 'text-ink/45'}`} role={wrong ? 'alert' : undefined}>
            {problem || t.pinHint}
          </span>
        </label>
        <AccentButton type="submit" icon="arrowRight" className="mt-6 w-full" disabled={pin.length < 4}>
          {enter ?? t.enter}
        </AccentButton>
      </form>
    </GateFrame>
  )
}

function Chooser({ studio, project, plan }: { studio: Studio; project: Project; plan: PosePlan }) {
  const t = useT(posesCopy)
  const setPosePick = useOsStore(s => s.setPosePick)
  const submitPoses = useOsStore(s => s.submitPoses)
  const poses = useMemo(() => planPoses(plan), [plan])
  const prog = poseProgress(plan)
  const done = !!plan.submittedAt

  // Tap to like, tap again to undo. Poses scrolled past stay unanswered until the send marks them "no".
  const toggle = (id: string) => setPosePick(project.id, id, plan.picks[id] === 'yes' ? undefined : 'yes')
  const liked = prog.yes
  const waiting = useOutbox(s => s.offline && s.calls.some(c => c.tag === project.id))
  const submit = async () => {
    if (!liked) return
    // Answers still waiting on this phone go first; on the server the submit can also be refused.
    if (isLan() && !(await settled(project.id))) return toast(t.notSaved, 'ruby')
    const picks: Record<string, PoseAnswer> = Object.fromEntries(poses.map(p => [p.id, plan.picks[p.id] === 'yes' ? 'yes' : 'no']))
    await submitPoses(project.id, picks)
    if (!useOsStore.getState().projects.find(p => p.id === project.id)?.poses?.submittedAt) return
    toast(t.sentToast)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div className="min-h-[100svh] bg-white text-ink">
      <header className="mx-auto flex max-w-[1200px] items-center justify-between gap-3 px-4 py-4 md:px-8">
        <span className="flex min-w-0 items-center gap-3">
          <StudioMark studio={studio} size={36} />
          <span className="truncate font-display text-[17px] font-medium">{studio.name}</span>
        </span>
        {/* Tamil switched off for now: <LangToggle /> */}
      </header>

      <main className="mx-auto max-w-[1200px] px-4 pb-36 md:px-8">
        <p className="t-label text-[var(--accent)]">{t.kicker}</p>
        <h1 className="mt-1.5 text-balance font-display text-[28px] font-medium leading-[1.1] md:text-[40px]">{t.title}</h1>
        <p className="mt-1.5 text-[13.5px] text-ink/55">
          {project.name}
          {' · '}{prog.total} {t.poses}
        </p>
        {!done && <p className="mt-3 max-w-2xl text-[14px] leading-relaxed text-ink/65">{t.intro}</p>}
        {!done && waiting && (
          <p className="mt-3 max-w-2xl rounded-2xl bg-amber-50 px-4 py-3 text-[13px] text-amber-950" role="status">
            {t.notSaved}
          </p>
        )}

        {done && (
          <section className="mt-5 rounded-[24px] bg-[var(--accent-soft)] p-6 md:p-8" role="status">
            <div className="flex items-start gap-4">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--accent-ink)]">
                <Icon name="check" size={22} strokeWidth={2.2} />
              </span>
              <div>
                <h2 className="font-display text-[22px] font-medium leading-tight">{fill(t.thanksTitle, { studio: studio.name })}</h2>
                <p className="mt-1.5 text-[14px] text-ink/60">{t.thanksBody}</p>
              </div>
            </div>
          </section>
        )}

        {done ? (
          <>
            <h2 className="mb-3 mt-8 text-[15px] font-semibold">
              {t.yourYes} · {prog.yes}
            </h2>
            <PoseGrid poses={shotList(plan)} />
          </>
        ) : (
          <div className="mx-auto mt-6 grid max-w-[460px] grid-cols-1 gap-x-4 gap-y-7 sm:max-w-none sm:grid-cols-2 lg:grid-cols-3">
            {poses.map(p => (
              <PoseCard key={p.id} pose={p} liked={plan.picks[p.id] === 'yes'} onToggle={() => toggle(p.id)} />
            ))}
          </div>
        )}
      </main>

      {!done && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-ink/[0.08] bg-white/95 px-4 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3 backdrop-blur">
          <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-4">
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1.5 text-[14px] font-semibold">
                <Icon name="heart" size={16} fill={liked ? 'currentColor' : 'none'} className="text-[var(--accent)]" />
                {fill(t.likedCount, { n: liked, total: prog.total })}
              </p>
              {!liked && <p className="mt-0.5 text-[12px] text-ink/45">{t.submitHint}</p>}
            </div>
            <AccentButton icon="arrowRight" disabled={!liked} onClick={submit}>
              {t.submit}
            </AccentButton>
          </div>
        </div>
      )}
    </div>
  )
}

/** The whole photo is the button: tap to like, tap again to undo. */
function PoseCard({ pose, liked, onToggle }: { pose: PoseDef; liked: boolean; onToggle: () => void }) {
  const t = useT(posesCopy)
  const lang = useLang()
  const hasHow = pose.steps.length > 0 || !!pose.props
  return (
    <article>
      <button
        type="button"
        aria-pressed={liked}
        aria-label={`${t.like}: ${pose.title[lang]}`}
        onClick={onToggle}
        className="relative block w-full cursor-pointer touch-manipulation overflow-hidden rounded-[22px] bg-fg/[0.04] transition-transform duration-150 ease-out [-webkit-tap-highlight-color:transparent] active:scale-[0.985] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--accent-ring)]"
      >
        <PoseImage pose={pose} />
        <span aria-hidden="true" className={`pointer-events-none absolute inset-0 rounded-[22px] ring-inset transition-shadow duration-200 ${liked ? 'ring-4 ring-[var(--accent)]' : 'ring-1 ring-ink/[0.08]'}`} />
        <span
          aria-hidden="true"
          key={String(liked)}
          className={`absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-full shadow-[0_4px_14px_-6px_rgba(0,0,0,0.45)] ${liked ? 'bg-[var(--accent)] text-[var(--accent-ink)] motion-safe:animate-[heart-pop_320ms_cubic-bezier(0.2,0.9,0.3,1.3)]' : 'bg-white/90 text-ink/70 backdrop-blur'}`}
        >
          <Icon name="heart" size={21} strokeWidth={1.9} fill={liked ? 'currentColor' : 'none'} />
        </span>
        {liked && (
          <span aria-hidden="true" className="absolute bottom-3 left-3 rounded-full bg-[var(--accent)] px-3 py-1 text-[12.5px] font-semibold text-[var(--accent-ink)]">
            {t.liked}
          </span>
        )}
      </button>
      <div className="px-1 pt-2.5">
        <h3 className="font-display text-[18px] font-medium leading-snug">{pose.title[lang]}</h3>
        {hasHow && (
          <details className="mt-1.5">
            <summary className="cursor-pointer list-none text-[13px] font-medium text-[var(--accent)]">{t.how} →</summary>
            <div className="mt-3">
              <HowToPose pose={pose} compact />
            </div>
          </details>
        )}
      </div>
    </article>
  )
}

function PoseGrid({ poses }: { poses: PoseDef[] }) {
  const lang = useLang()
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {poses.map(p => (
        <figure key={p.id} className="overflow-hidden rounded-2xl border border-ink/[0.08] bg-white">
          <PoseImage pose={p} />
          <figcaption className="p-3 text-[13.5px] font-medium">{p.title[lang]}</figcaption>
        </figure>
      ))}
    </div>
  )
}
