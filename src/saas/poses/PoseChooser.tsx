import { useEffect, useMemo, useRef, useState, type FormEvent, type PointerEvent as RPointerEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { motion } from 'motion/react'
import { isLan } from '../../api/mode'
import { checkPin, gateOpen } from '../../api/auth'
import { settled, useOutbox } from '../../api/outbox'
import { useParams } from 'react-router'
import { Icon } from '../../components/Icon'
import { useScrollLock } from '../../components/ui'
import { HowToPose, PoseImage } from '../../components/poses'
import { useLang, useT } from '../../lib/i18n'
import type { PoseDef } from '../../lib/poses'
import { toast } from '../../lib/ui'
import { GateFrame, NotEnabled, WaButton } from '../client/Gate'
import { gateCopy, pinCopy, pinMessage } from '../client/copy'
import { waLink } from '../client/logic'
import { AccentButton, AnimatedCount, CURVE, HeartBurst, Notice, Stage, StudioChip, useTapOrDoubleTap } from '../client/ui'
import { resolvePosesCode } from '../links'
import { useNeutralHead } from '../brand-head'
import { useOsStore } from '../os/store'
import type { PoseAnswer, PosePlan, Project } from '../os/types'
import { pinKey } from '../portal/helpers'
import { useStudioStore } from '../store'
import { StudioTheme, useBrandHead } from '../theme'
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
  const g = useT(gateCopy)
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

  useNeutralHead(!project || !studio ? 'Poses' : undefined)
  useBrandHead(project ? studio : undefined, project && studio ? `${t.title} · ${studio.name}` : t.title)

  if (!project || !studio)
    return (
      <StudioTheme studio={{ accent: '#3f3f46' }}>
        <GateFrame>
          <Notice title={t.notFoundTitle} body={t.notFoundBody} />
        </GateFrame>
      </StudioTheme>
    )

  const plan = project.poses

  return (
    <StudioTheme studio={studio}>
      {!linkOpen(studio, project) ? (
        <GateFrame studio={studio}>
          <Notice icon="pause" title={t.pausedTitle} body={t.pausedBody}>
            <WaButton href={waLink(studio.whatsapp, fill(t.pausedMsg, { title: project.name }))}>{g.contactStudio}</WaButton>
          </Notice>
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

/** "Choose your poses." with the last word in the studio colour, italic. */
export function AccentTitle({ text, className = '' }: { text: string; className?: string }) {
  const trimmed = text.trim()
  const dot = /[.!?]$/.test(trimmed) ? trimmed.slice(-1) : ''
  const body = dot ? trimmed.slice(0, -1) : trimmed
  const i = body.lastIndexOf(' ')
  return (
    <h1 className={`text-balance font-display font-normal leading-[1.08] tracking-[-0.01em] ${className}`}>
      {i > 0 ? body.slice(0, i + 1) : ''}
      <em className="text-[var(--accent-vis-text)]">{i > 0 ? body.slice(i + 1) : body}</em>
      {dot}
    </h1>
  )
}

const EYEBROW = 'text-[11px] font-medium uppercase tracking-[0.2em] text-ink/55'

export function PinGate({ studio, project, onOk, title, enter, kicker }: { studio: Studio; project: Project; onOk: () => void; title?: string; enter?: string; kicker?: string }) {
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
        <p className={EYEBROW}>{kicker ?? t.kicker}</p>
        <AccentTitle text={title ?? t.title} className="mt-3 text-[34px] md:text-[40px]" />
        <p className="mt-3 text-[15px] text-ink/70">{project.name}</p>
        <label className="mt-9 block">
          <span className={`block ${EYEBROW}`}>{t.pinLabel}</span>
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
            className={`mt-3 h-14 w-full rounded-[12px] border bg-[#111111] text-center font-display text-[26px] tracking-[0.5em] text-ink outline-none transition-colors duration-200 focus:border-[var(--accent-vis)] focus:ring-2 focus:ring-[var(--accent-vis-ring)] ${wrong ? 'border-amber-400/70' : 'border-ink/12'}`}
          />
          <span id="poses-pin-hint" className={`mt-3 block text-[13px] ${wrong ? 'text-amber-300' : 'text-ink/50'}`} role={wrong ? 'alert' : undefined}>
            {problem || t.pinHint}
          </span>
        </label>
        <AccentButton type="submit" icon="arrowRight" className="mt-7 w-full" disabled={pin.length < 4}>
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
  // Double tap only ever likes, never unlikes.
  const like = (id: string) => {
    if (plan.picks[id] !== 'yes') setPosePick(project.id, id, 'yes')
  }
  const liked = prog.yes
  const chosen = useMemo(() => shotList(plan), [plan])
  const [viewing, setViewing] = useState<number | null>(null)
  const viewList = done ? chosen : poses
  const waiting = useOutbox(s => s.offline && s.calls.some(c => c.tag === project.id))
  const submit = async () => {
    if (!liked) return
    // Answers still waiting on this phone go first; on the server the submit can also be refused.
    if (isLan() && !(await settled(project.id))) return toast(t.notSaved)
    const picks: Record<string, PoseAnswer> = Object.fromEntries(poses.map(p => [p.id, plan.picks[p.id] === 'yes' ? 'yes' : 'no']))
    await submitPoses(project.id, picks)
    if (!useOsStore.getState().projects.find(p => p.id === project.id)?.poses?.submittedAt) return
    toast(t.sentToast)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <Stage>
      <header className="mx-auto flex min-h-16 max-w-[1200px] items-center justify-between gap-3 px-5 py-4 sm:px-8">
        <StudioChip studio={studio} />
        {/* Tamil switched off for now: <LangToggle dark /> */}
      </header>

      <main className="mx-auto max-w-[1200px] px-5 pb-40 sm:px-8" style={{ ['--howto-accent' as string]: 'var(--accent-vis-text)', ['--howto-tip' as string]: 'rgba(255,255,255,0.7)' }}>
        <p className={`mt-4 ${EYEBROW}`}>{t.kicker}</p>
        <AccentTitle text={t.title} className="mt-3 text-[34px] md:text-[48px]" />
        <p className="mt-3 text-[15px] text-ink/70">
          {project.name}
          <span className="text-ink/45">
            {' · '}
            {prog.total} {t.poses}
          </span>
        </p>
        {!done && <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-ink/60">{t.intro}</p>}
        {!done && waiting && (
          <p className="mt-4 max-w-2xl rounded-[20px] border border-amber-400/40 bg-[rgba(245,158,11,0.08)] px-4 py-3 text-[13.5px] text-amber-200" role="status">
            {t.notSaved}
          </p>
        )}

        {done && (
          <section className="mt-8 rounded-[20px] border border-[var(--accent-vis-ring)] bg-[var(--accent-vis-soft)] p-6 md:p-8" role="status">
            <div className="flex items-start gap-4">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[var(--accent-vis)] text-[var(--accent-vis-ink)]">
                <Icon name="check" size={22} strokeWidth={2.2} />
              </span>
              <div>
                <h2 className="text-balance font-display text-[24px] font-normal leading-tight md:text-[28px]">{fill(t.thanksTitle, { studio: studio.name })}</h2>
                <p className="mt-2 text-[15px] text-ink/65">{t.thanksBody}</p>
              </div>
            </div>
          </section>
        )}

        {done ? (
          <>
            <h2 className={`mb-4 mt-10 ${EYEBROW}`}>
              {t.yourYes} · {prog.yes}
            </h2>
            <PoseGrid poses={chosen} onOpen={setViewing} />
          </>
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
            {poses.map((p, i) => (
              <PoseCard key={p.id} pose={p} liked={plan.picks[p.id] === 'yes'} onToggle={() => toggle(p.id)} onLike={() => like(p.id)} onOpen={() => setViewing(i)} />
            ))}
          </div>
        )}
      </main>

      <PoseViewer poses={viewList} index={viewing} onIndex={setViewing} picks={plan.picks} readOnly={done} onToggle={toggle} onLike={like} />

      {!done && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[rgba(255,255,255,0.08)] bg-[rgba(10,10,10,0.88)] px-5 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3 backdrop-blur sm:px-8">
          <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-4">
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-2 text-[15px] font-medium tabular-nums">
                <Icon name="heart" size={16} strokeWidth={2} className={liked ? 'fill-[var(--accent-vis)] text-[var(--accent-vis)]' : 'text-ink/50'} />
                <span aria-label={fill(t.likedCount, { n: liked, total: prog.total })}>
                  <AnimatedCount value={liked} /> <span className="text-ink/60">{fill(t.ofLiked, { total: prog.total })}</span>
                </span>
              </p>
              {!liked && <p className="mt-0.5 text-[12.5px] text-ink/45">{t.submitHint}</p>}
            </div>
            <AccentButton icon="arrowRight" disabled={!liked} onClick={submit}>
              {t.submit}
            </AccentButton>
          </div>
        </div>
      )}
    </Stage>
  )
}

/** Tap the photo to see it in full; double-tap it (or tap the heart) to like it. */
function PoseCard({ pose, liked, onToggle, onLike, onOpen }: { pose: PoseDef; liked: boolean; onToggle: () => void; onLike: () => void; onOpen: () => void }) {
  const t = useT(posesCopy)
  const lang = useLang()
  const hasHow = pose.steps.length > 0 || !!pose.props
  const [burst, setBurst] = useState(0)
  const tap = useTapOrDoubleTap(onOpen, () => {
    onLike()
    setBurst(b => b + 1)
  })
  return (
    <article>
      <div className="relative overflow-hidden rounded-[20px]">
        <button
          type="button"
          aria-label={`${t.view}: ${pose.title[lang]}`}
          onClick={tap}
          className="relative block w-full cursor-zoom-in touch-manipulation select-none overflow-hidden rounded-[20px] bg-[rgba(255,255,255,0.04)] transition-transform duration-200 [-webkit-tap-highlight-color:transparent] [transition-timing-function:cubic-bezier(0.16,1,0.3,1)] active:scale-[0.985] motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-vis)] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0a0a0a]"
        >
          <PoseImage pose={pose} />
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute inset-0 rounded-[20px] ring-inset transition-shadow duration-300 ${liked ? 'ring-[3px] ring-[var(--accent-vis)]' : 'ring-1 ring-[rgba(255,255,255,0.08)]'}`}
            style={{ transitionTimingFunction: CURVE }}
          />
          {liked && (
            <span aria-hidden="true" className="absolute bottom-3 left-3 inline-flex h-8 items-center gap-1.5 rounded-full bg-[var(--accent-vis)] px-3 text-[12.5px] font-medium text-[var(--accent-vis-ink)]">
              <Icon name="heart" size={12} strokeWidth={2} fill="currentColor" />
              {t.liked}
            </span>
          )}
        </button>
        <HeartBurst n={burst} size={88} />
        <LikeButton liked={liked} onToggle={onToggle} label={`${liked ? t.unlike : t.like}: ${pose.title[lang]}`} className="absolute right-3 top-3 z-20" />
      </div>
      <div className="px-1 pt-3">
        <h3 className="font-display text-[19px] font-normal leading-snug">{pose.title[lang]}</h3>
        {hasHow && <HowDisclosure pose={pose} label={t.how} />}
      </div>
    </article>
  )
}

function LikeButton({ liked, onToggle, label, className = '', size = 44 }: { liked: boolean; onToggle: () => void; label: string; className?: string; size?: number }) {
  return (
    <button
      type="button"
      aria-pressed={liked}
      aria-label={label}
      onClick={onToggle}
      className={`flex cursor-pointer touch-manipulation items-center justify-center rounded-full transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-vis)] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0a0a0a] ${liked ? 'bg-[var(--accent-vis)] text-[var(--accent-vis-ink)]' : 'bg-[rgba(10,10,10,0.5)] text-[#fff] ring-1 ring-inset ring-[rgba(255,255,255,0.35)] backdrop-blur'} ${className}`}
      style={{ width: size, height: size }}
    >
      <Icon name="heart" size={Math.round(size * 0.45)} strokeWidth={1.9} fill={liked ? 'currentColor' : 'none'} />
    </button>
  )
}

/**
 * Full-screen pose, like the gallery's photo view: swipe or arrows to move, Esc to close,
 * double-tap the picture to like it. Read-only after the choices are sent.
 */
function PoseViewer({ poses, index, onIndex, picks, readOnly, onToggle, onLike }: { poses: PoseDef[]; index: number | null; onIndex: (i: number | null) => void; picks: Record<string, PoseAnswer | undefined>; readOnly: boolean; onToggle: (id: string) => void; onLike: (id: string) => void }) {
  const t = useT(posesCopy)
  const lang = useLang()
  const open = index !== null && index < poses.length
  useScrollLock(open)
  const [burst, setBurst] = useState(0)
  const swipe = useRef<{ x: number; y: number } | null>(null)
  const lastTap = useRef(0)
  const [dragX, setDragX] = useState(0)
  const pose = open ? poses[index] : undefined
  const go = (d: number) => {
    if (index === null) return
    const n = index + d
    if (n >= 0 && n < poses.length) onIndex(n)
  }

  useEffect(() => {
    if (!open) return
    const h = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onIndex(null)
      else if (e.key === 'ArrowRight') go(1)
      else if (e.key === 'ArrowLeft') go(-1)
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  })

  if (!pose || index === null) return null
  const liked = picks[pose.id] === 'yes'

  const onDown = (e: RPointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    swipe.current = { x: e.clientX, y: e.clientY }
  }
  const onMove = (e: RPointerEvent<HTMLDivElement>) => {
    if (swipe.current) setDragX(e.clientX - swipe.current.x)
  }
  const onUp = (e: RPointerEvent<HTMLDivElement>) => {
    const s0 = swipe.current
    swipe.current = null
    setDragX(0)
    if (!s0) return
    const dx = e.clientX - s0.x
    const dy = e.clientY - s0.y
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy)) return go(dx < 0 ? 1 : -1)
    if (Math.abs(dx) + Math.abs(dy) > 10) return
    const now = Date.now()
    if (now - lastTap.current < 300) {
      lastTap.current = 0
      if (readOnly) return
      onLike(pose.id)
      setBurst(b => b + 1)
    } else lastTap.current = now
  }

  const round = 'flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[rgba(255,255,255,0.08)] text-[#f2f2f2] transition-colors hover:bg-[rgba(255,255,255,0.16)] disabled:cursor-default disabled:opacity-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-vis)]'

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={pose.title[lang]} className="fixed inset-0 z-[60] flex flex-col bg-[#050505] text-[#f2f2f2]">
      <div className="flex items-center justify-between gap-3 px-4 pb-2 pt-[calc(12px+env(safe-area-inset-top))] sm:px-6">
        <div className="min-w-0">
          <p className="text-[12px] tabular-nums text-[rgba(242,242,242,0.55)]">
            {index + 1} / {poses.length}
          </p>
          <h2 className="truncate font-display text-[19px] font-normal leading-snug md:text-[22px]">{pose.title[lang]}</h2>
        </div>
        <button type="button" aria-label={t.close} onClick={() => onIndex(null)} className={round}>
          <Icon name="x" size={20} />
        </button>
      </div>

      <div
        className="relative flex min-h-0 flex-1 touch-none select-none items-center justify-center overflow-hidden px-3"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={() => {
          swipe.current = null
          setDragX(0)
        }}
      >
        <motion.div
          key={pose.id}
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          className="relative h-full max-h-full"
          style={{ aspectRatio: '3 / 4', maxWidth: '100%', x: dragX }}
        >
          <PoseImage pose={pose} eager className={`pointer-events-none h-full! w-full! rounded-[12px] object-contain! ${liked ? 'shadow-[0_0_0_3px_var(--accent-vis)]' : ''}`} />
        </motion.div>
        <HeartBurst n={burst} size={120} />
        <button type="button" aria-label={t.prev} onClick={() => go(-1)} disabled={index === 0} className={`${round} absolute left-4 top-1/2 hidden -translate-y-1/2 md:flex`}>
          <Icon name="chevronLeft" size={22} />
        </button>
        <button type="button" aria-label={t.next} onClick={() => go(1)} disabled={index === poses.length - 1} className={`${round} absolute right-4 top-1/2 hidden -translate-y-1/2 md:flex`}>
          <Icon name="chevronRight" size={22} />
        </button>
      </div>

      <div className="flex items-center justify-center gap-4 px-4 pb-[calc(16px+env(safe-area-inset-bottom))] pt-3">
        <button type="button" aria-label={t.prev} onClick={() => go(-1)} disabled={index === 0} className={`${round} md:hidden`}>
          <Icon name="chevronLeft" size={22} />
        </button>
        {readOnly ? (
          liked && (
            <span className="inline-flex h-12 items-center gap-2 rounded-full bg-[var(--accent-vis)] px-5 text-[14px] font-medium text-[var(--accent-vis-ink)]">
              <Icon name="heart" size={16} strokeWidth={2} fill="currentColor" />
              {t.liked}
            </span>
          )
        ) : (
          <div className="flex flex-col items-center gap-1.5">
            <LikeButton liked={liked} onToggle={() => onToggle(pose.id)} label={`${liked ? t.unlike : t.like}: ${pose.title[lang]}`} size={56} />
            <p className="text-[12px] text-[rgba(242,242,242,0.5)]">{t.viewerHint}</p>
          </div>
        )}
        <button type="button" aria-label={t.next} onClick={() => go(1)} disabled={index === poses.length - 1} className={`${round} md:hidden`}>
          <Icon name="chevronRight" size={22} />
        </button>
      </div>
    </div>,
    document.body,
  )
}

/** "How to pose" opens in place, under the title. */
export function HowDisclosure({ pose, label, children }: { pose: PoseDef; label: string; children?: ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="mt-1">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(o => !o)}
        className="-ml-1 inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full px-1 text-[13.5px] font-medium text-[var(--accent-vis-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-vis)]"
      >
        {label}
        <Icon name="chevronDown" size={15} className={`transition-transform duration-300 motion-reduce:transition-none ${open ? 'rotate-180' : ''}`} style={{ transitionTimingFunction: CURVE }} />
      </button>
      {open && (
        <div className="mt-2 rounded-[20px] border border-ink/10 bg-[#111111] p-4">
          <HowToPose pose={pose} compact />
          {children}
        </div>
      )}
    </div>
  )
}

function PoseGrid({ poses, onOpen }: { poses: PoseDef[]; onOpen: (i: number) => void }) {
  const t = useT(posesCopy)
  const lang = useLang()
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {poses.map((p, i) => (
        <figure key={p.id} className="overflow-hidden rounded-[20px] border border-[var(--accent-vis-ring)] bg-[#111111]">
          <button type="button" aria-label={`${t.view}: ${p.title[lang]}`} onClick={() => onOpen(i)} className="block w-full cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--accent-vis)]">
            <PoseImage pose={p} />
          </button>
          <figcaption className="flex items-center gap-2 p-3 text-[14px]">
            <Icon name="heart" size={13} strokeWidth={2} className="shrink-0 fill-[var(--accent-vis)] text-[var(--accent-vis)]" />
            <span className="min-w-0 truncate">{p.title[lang]}</span>
          </figcaption>
        </figure>
      ))}
    </div>
  )
}
