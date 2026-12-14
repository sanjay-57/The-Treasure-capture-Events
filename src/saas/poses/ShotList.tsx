import { useEffect, useRef, useState, type PointerEvent as RPE } from 'react'
import { useParams } from 'react-router'
import { isLan } from '../../api/mode'
import { gateOpen } from '../../api/auth'
import { Icon } from '../../components/Icon'
import { HowToPose, PoseImage } from '../../components/poses'
import { formatDate, useLang, useT } from '../../lib/i18n'
import { GateFrame, NotEnabled } from '../client/Gate'
import { Notice } from '../client/ui'
import { resolvePosesCode } from '../links'
import { useOsStore } from '../os/store'
import { pinKey } from '../portal/helpers'
import { useStudioStore } from '../store'
import { StudioMark, StudioTheme, useBrandHead } from '../theme'
import type { Studio } from '../types'
import { linkOpen } from '../usage'
import { fill, posesCopy } from './copy'
import { PinGate } from './PoseChooser'
import { shotList } from './logic'

/**
 * /shots/:code — the shot list (poses the customer said yes to), for the studio
 * and its team on the day. Built for a phone: one pose per screen, swipe to the
 * next. Same project PIN as the customer pages.
 */

const copy = {
  title: { en: 'Shot list', ta: 'படப் பட்டியல்' },
  open: { en: 'Open shot list', ta: 'படப் பட்டியலைத் திற' },
  notReadyTitle: { en: 'No shot list yet', ta: 'இன்னும் படப் பட்டியல் இல்லை' },
  notReadyBody: { en: 'It appears here once the customer sends their pose choices.', ta: 'வாடிக்கையாளர் போஸ் தேர்வுகளை அனுப்பியதும் இங்கே தெரியும்.' },
  of: { en: '{n} of {total}', ta: '{total}-ல் {n}' },
  prev: { en: 'Previous pose', ta: 'முந்தைய போஸ்' },
  next: { en: 'Next pose', ta: 'அடுத்த போஸ்' },
  swipe: { en: 'Swipe for the next pose', ta: 'அடுத்த போஸுக்கு ஸ்வைப் செய்யுங்கள்' },
  allPoses: { en: 'See all poses', ta: 'எல்லா போஸ்களையும் பார்' },
  oneByOne: { en: 'One at a time', ta: 'ஒவ்வொன்றாகப் பார்' },
  jump: { en: 'Go to pose {n}', ta: 'போஸ் {n}-க்குச் செல்' },
}

const ssGet = (k: string) => {
  try {
    return window.sessionStorage.getItem(k)
  } catch {
    return null
  }
}
const ssSet = (k: string, v: string) => {
  try {
    window.sessionStorage.setItem(k, v)
  } catch {
    /* private mode: ask again next time */
  }
}

export default function ShotList() {
  const { code = '' } = useParams()
  const lc = code.toLowerCase()
  const t = useT(copy)
  const pt = useT(posesCopy)
  const project = useOsStore(s => resolvePosesCode(lc, s.projects))
  const studio = useStudioStore(s => (project ? s.studios.find(x => x.id === project.studioId) : undefined))
  const isOpen = () => (project ? (isLan() ? gateOpen('project', project.id) : ssGet(pinKey(lc)) === project.pin) : false)
  const [unlocked, setUnlocked] = useState(isOpen)

  useEffect(() => setUnlocked(isOpen()), [lc, project?.pin]) // eslint-disable-line react-hooks/exhaustive-deps

  // Without the LAN server, pick up the studio tab's changes from this browser's storage.
  useEffect(() => {
    if (isLan()) return
    const on = (e: StorageEvent) => {
      if (e.key === useOsStore.persist.getOptions().name) void useOsStore.persist.rehydrate()
    }
    window.addEventListener('storage', on)
    return () => window.removeEventListener('storage', on)
  }, [])

  useBrandHead(project ? studio : undefined, project && studio ? `${t.title} · ${project.name}` : t.title)

  if (!project || !studio)
    return (
      <StudioTheme studio={{ accent: '#3f3f46' }}>
        <GateFrame>
          <Notice icon="search" title={pt.notFoundTitle} body={pt.notFoundBody} />
        </GateFrame>
      </StudioTheme>
    )

  const plan = project.poses
  const poses = plan?.submittedAt ? shotList(plan) : []

  return (
    <StudioTheme studio={studio}>
      {!linkOpen(studio, project) ? (
        <GateFrame studio={studio}>
          <Notice icon="pause" title={pt.pausedTitle} body={pt.pausedBody} />
        </GateFrame>
      ) : project.features?.poses === false ? (
        <NotEnabled studio={studio} />
      ) : !unlocked ? (
        <PinGate
          studio={studio}
          project={project}
          title={t.title}
          enter={t.open}
          onOk={() => {
            ssSet(pinKey(lc), project.pin)
            setUnlocked(true)
          }}
        />
      ) : !poses.length ? (
        <GateFrame studio={studio}>
          <Notice icon="camera" title={t.notReadyTitle} body={t.notReadyBody} />
        </GateFrame>
      ) : (
        <Deck studio={studio} projectName={project.name} date={project.events[0]?.date} poses={poses} />
      )}
    </StudioTheme>
  )
}

function Deck({ studio, projectName, date, poses }: { studio: Studio; projectName: string; date?: string; poses: ReturnType<typeof shotList> }) {
  const t = useT(copy)
  const lang = useLang()
  const track = useRef<HTMLDivElement>(null)
  const thumbs = useRef<HTMLDivElement>(null)
  const [i, setI] = useState(0)
  const [grid, setGrid] = useState(false)
  // Opening a pose from the grid lands on it without animating through the others.
  const jumpTo = useRef<number | null>(null)
  const total = poses.length
  const at = Math.min(i, total - 1)

  const go = (n: number) => {
    const el = track.current
    if (!el) return
    const k = Math.max(0, Math.min(total - 1, n))
    el.scrollTo({ left: k * el.clientWidth, behavior: 'smooth' })
  }

  const openFromGrid = (k: number) => {
    jumpTo.current = k
    setI(k)
    setGrid(false)
  }

  useEffect(() => {
    const el = track.current
    if (grid || !el || jumpTo.current === null) return
    el.scrollTo({ left: jumpTo.current * el.clientWidth })
    jumpTo.current = null
    window.scrollTo({ top: 0 })
  }, [grid])

  // Phones swipe natively (scroll-snap). A mouse can't, so a left/right drag does the same.
  const drag = useRef<number | null>(null)
  const onPointerDown = (e: RPE) => {
    if (e.pointerType === 'mouse' && e.button === 0) drag.current = e.clientX
  }
  const onPointerUp = (e: RPE) => {
    if (drag.current === null) return
    const dx = e.clientX - drag.current
    drag.current = null
    if (Math.abs(dx) > 40) go(dx < 0 ? at + 1 : at - 1)
  }

  // The slide in view decides the counter, whatever moved it (swipe, buttons, keys).
  const onScroll = () => {
    const el = track.current
    if (el && el.clientWidth) setI(Math.round(el.scrollLeft / el.clientWidth))
  }

  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (grid) return
      if (e.key === 'ArrowRight') go(at + 1)
      if (e.key === 'ArrowLeft') go(at - 1)
    }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  })

  // Keep the current thumbnail in view.
  useEffect(() => {
    if (grid) return
    const b = thumbs.current?.children[at] as HTMLElement | undefined
    b?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' })
  }, [at, grid])

  return (
    <div className="flex min-h-[100svh] flex-col bg-white text-ink">
      <header className="sticky top-0 z-20 border-b border-ink/[0.06] bg-white/95 px-4 pb-2.5 pt-[calc(10px+env(safe-area-inset-top))] backdrop-blur">
        <div className="mx-auto flex max-w-[560px] items-center gap-3">
          <StudioMark studio={studio} size={32} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[14.5px] font-semibold leading-tight">{t.title} · {projectName}</p>
            <p className="truncate text-[12px] text-ink/50">
              {studio.name}
              {date ? ` · ${formatDate(date, lang)}` : ''}
            </p>
          </div>
          <span className="shrink-0 rounded-full bg-fg/[0.05] px-2.5 py-1 font-mono text-[12.5px] font-medium tabular-nums text-ink/70" aria-live="polite">
            {grid ? total : `${at + 1}/${total}`}
          </span>
          <button
            type="button"
            onClick={() => (grid ? openFromGrid(at) : setGrid(true))}
            aria-label={grid ? t.oneByOne : t.allPoses}
            title={grid ? t.oneByOne : t.allPoses}
            className="flex h-10 w-10 shrink-0 cursor-pointer touch-manipulation items-center justify-center rounded-full border border-ink/10 text-ink/75 [-webkit-tap-highlight-color:transparent]"
          >
            <Icon name={grid ? 'image' : 'grid'} size={18} />
          </button>
        </div>
        {!grid && <div ref={thumbs} data-lenis-prevent className="mx-auto mt-2.5 flex max-w-[560px] gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {poses.map((p, k) => (
            <button
              key={p.id}
              type="button"
              onClick={() => go(k)}
              aria-label={fill(t.jump, { n: k + 1 })}
              aria-current={k === at ? 'true' : undefined}
              className={`relative w-10 shrink-0 cursor-pointer touch-manipulation overflow-hidden rounded-lg transition-opacity [-webkit-tap-highlight-color:transparent] ${k === at ? 'opacity-100 ring-2 ring-[var(--accent)]' : 'opacity-55'}`}
            >
              <PoseImage pose={p} />
            </button>
          ))}
        </div>}
      </header>

      {grid ? (
        <main className="mx-auto w-full max-w-[1100px] px-3 pb-[calc(24px+env(safe-area-inset-bottom))] pt-3 sm:px-4">
          <ol className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
            {poses.map((p, k) => (
              <li key={p.id}>
                <button type="button" onClick={() => openFromGrid(k)} className="block w-full cursor-pointer touch-manipulation text-left [-webkit-tap-highlight-color:transparent] active:scale-[0.985] transition-transform duration-150">
                  <span className="relative block overflow-hidden rounded-2xl ring-1 ring-inset ring-ink/[0.06]">
                    <PoseImage pose={p} />
                    <span className="absolute left-2 top-2 rounded-full bg-ink/70 px-2 py-0.5 font-mono text-[11px] font-semibold text-white">{k + 1}</span>
                  </span>
                  <span className="mt-1.5 line-clamp-2 block px-0.5 text-[13px] font-medium leading-snug">{p.title[lang]}</span>
                </button>
              </li>
            ))}
          </ol>
        </main>
      ) : (<>

      <div
        ref={track}
        onScroll={onScroll}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerLeave={() => (drag.current = null)}
        data-lenis-prevent
        className="flex flex-1 snap-x snap-mandatory items-start overflow-x-auto overscroll-x-contain touch-pan-x touch-pan-y select-none md:cursor-grab [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {poses.map((p, k) => (
          <article key={p.id} className="w-full shrink-0 snap-center snap-always px-4 pb-[calc(96px+env(safe-area-inset-bottom))] pt-4" aria-roledescription="slide" aria-label={fill(t.of, { n: k + 1, total })}>
            <div className="mx-auto max-w-[460px]">
              <div className="overflow-hidden rounded-[22px] bg-fg/[0.04] ring-1 ring-inset ring-ink/[0.06]">
                <PoseImage pose={p} eager={Math.abs(k - at) <= 1} className="max-h-[62svh] object-contain" />
              </div>
              <h2 className="mt-4 font-display text-[22px] font-medium leading-snug">
                <span className="mr-2 text-[var(--accent)]">{k + 1}.</span>
                {p.title[lang]}
              </h2>
              <div className="mt-3">
                <HowToPose pose={p} compact />
              </div>
            </div>
          </article>
        ))}
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-ink/[0.08] bg-white/95 px-4 pb-[calc(10px+env(safe-area-inset-bottom))] pt-2.5 backdrop-blur">
        <div className="mx-auto flex max-w-[560px] items-center gap-3">
          <button type="button" onClick={() => go(at - 1)} disabled={at === 0} aria-label={t.prev} className="flex h-12 w-12 shrink-0 cursor-pointer touch-manipulation items-center justify-center rounded-full border border-ink/10 text-ink/75 disabled:cursor-default disabled:opacity-30">
            <Icon name="chevronLeft" size={20} />
          </button>
          <p className="min-w-0 flex-1 text-center text-[12.5px] text-ink/50">{at + 1 < total ? t.swipe : fill(t.of, { n: total, total })}</p>
          <button type="button" onClick={() => go(at + 1)} disabled={at === total - 1} aria-label={t.next} className="flex h-12 w-12 shrink-0 cursor-pointer touch-manipulation items-center justify-center rounded-full bg-[var(--accent)] text-[var(--accent-ink)] disabled:cursor-default disabled:opacity-30">
            <Icon name="chevronRight" size={20} />
          </button>
        </div>
      </nav>
      </>)}
    </div>
  )
}
