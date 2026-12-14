import type { ReactNode } from 'react'
import { Icon, type IconName } from '../../components/Icon'
import { useT } from '../../lib/i18n'
import { formatBytes } from '../usage'
import type { Drive } from '../types'
import { DRV } from './copy'
import { isStale, nf, notSeen } from './data'

/**
 * Shotcut look for Files & Backup (docs/shotcut-design-plan.md 3 and 5.5): white, ink and one crimson,
 * amber only for a real warning (a missing drive), hairline cards with no shadow, one motion curve.
 */
export const EASE_CLS = 'ease-[cubic-bezier(0.16,1,0.3,1)]'
/** Card: radius 20, 1 px hairline, no shadow. */
export const CARD = 'rounded-[20px] border border-ink/[0.08] bg-white'
/** Card that is a link or a button. */
export const CARD_LINK = `${CARD} transition-[border-color,background-color] duration-200 ${EASE_CLS} hover:border-ink/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ruby`
/** Inline note box inside a card or modal: radius 12. */
export const NOTE_BOX = 'rounded-xl border border-ink/[0.08] bg-mist px-4 py-3'
/** Amber box, only for a real warning. */
export const WARN_BOX = 'rounded-xl border border-amber-500/30 bg-amber-50 px-4 py-3 text-amber-900 dark:bg-amber-400/10 dark:text-amber-200'

const PILL = 'inline-flex h-6 items-center gap-1 whitespace-nowrap rounded-full border px-2.5 text-[11.5px] font-medium leading-none'

/** Page head: small tracked eyebrow, Lora title with one phrase in crimson italic, DM Sans line under it. */
export function DrvHeader({ eyebrow, title, em, subtitle, actions, children }: { eyebrow?: string; title: string; em?: string; subtitle?: ReactNode; actions?: ReactNode; children?: ReactNode }) {
  return (
    <header className="mb-7 flex flex-col gap-5 md:mb-9 md:flex-row md:items-end md:justify-between">
      <div className="min-w-0">
        {eyebrow && <p className="t-label text-ink/45">{eyebrow}</p>}
        <h1 className="mt-2 break-words font-display text-[26px] font-normal leading-[1.1] tracking-[-0.01em] text-ink md:text-[36px]">
          {title}
          {em && (
            <>
              {' '}
              <em className="text-ruby">{em}</em>
            </>
          )}
        </h1>
        {subtitle && <div className="mt-3 max-w-2xl text-[15px] leading-[1.6] text-ink/60">{subtitle}</div>}
        {children}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
    </header>
  )
}

/** Small uppercase tracked label above a block. */
export function Eyebrow({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <p className={`t-label text-ink/45 ${className}`}>{children}</p>
}

/** Calm full-width note: neutral fill, an icon, no warning colour. */
export function CalmNote({ icon = 'pendrive', children, className = '' }: { icon?: IconName; children: ReactNode; className?: string }) {
  return (
    <div className={`flex items-start gap-3 ${CARD} bg-mist px-4 py-3.5 text-[13.5px] leading-relaxed text-ink/65 ${className}`}>
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-ink/[0.08] bg-white text-ink/60">
        <Icon name={icon} size={16} />
      </span>
      <div className="min-w-0 pt-1">{children}</div>
    </div>
  )
}

export function StatusTag({ drive }: { drive: Drive }) {
  const t = useT(DRV)
  if (drive.status === 'ok')
    return (
      <span className={`${PILL} border-ink/20 text-ink`}>
        <Icon name="check" size={11} strokeWidth={2.2} />
        {t.status_ok}
      </span>
    )
  if (drive.status === 'missing') return <span className={`${PILL} border-amber-500/40 bg-amber-50 text-amber-900 dark:bg-amber-400/10 dark:text-amber-200`}>{t.status_missing}</span>
  return <span className={`${PILL} border-dashed border-ink/25 text-ink/50`}>{t.status_retired}</span>
}

export function StaleTag({ drive }: { drive: Drive }) {
  const t = useT(DRV)
  if (!isStale(drive)) return null
  return (
    <span className={`${PILL} border-ink/30 text-ink/80`}>
      <Icon name="clock" size={11} />
      {drive.lastScanAt ? t.stale : t.neverScanned}
    </span>
  )
}

/** In use but not plugged in for 30 days. Not shown when the 6-month stale tag already says more. */
export function NotSeenTag({ drive }: { drive: Drive }) {
  const t = useT(DRV)
  if (!notSeen(drive) || isStale(drive)) return null
  return (
    <span className={`${PILL} border-ink/30 text-ink/80`}>
      <Icon name="clock" size={11} />
      {t.notSeen}
    </span>
  )
}

export function OffsiteTag({ drive }: { drive: Drive }) {
  const t = useT(DRV)
  if (!drive.offsite) return null
  return (
    <span className={`${PILL} border-ink/15 text-ink/60`}>
      <Icon name="home" size={11} />
      {t.offsiteTag}
    </span>
  )
}

/** Used vs capacity. Capacity is typed in by the photographer; browsers cannot read it. Crimson above 90%. */
export function CapacityBar({ drive }: { drive: Drive }) {
  const t = useT(DRV)
  if (!drive.capacityBytes) return <p className="text-[12.5px] tabular-nums text-ink/50">{formatBytes(drive.usedBytes)} {t.used}</p>
  const v = Math.min(1, drive.usedBytes / drive.capacityBytes)
  const full = v > 0.9
  return (
    <div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-fg/[0.08]" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(v * 100)} aria-label={t.used}>
        <div className={`h-full rounded-full transition-[width] duration-700 ${EASE_CLS} ${full ? 'bg-ruby' : 'bg-ink'}`} style={{ width: `${v * 100}%` }} />
      </div>
      <p className="mt-1.5 flex items-baseline justify-between gap-2 text-[12.5px] tabular-nums text-ink/50">
        <span className="truncate">
          {formatBytes(drive.usedBytes)} {t.of} {formatBytes(drive.capacityBytes)}
        </span>
        <span className={full ? 'font-medium text-ruby' : ''}>{Math.round(v * 100)}%</span>
      </p>
    </div>
  )
}

export function Counts({ drive }: { drive: Pick<Drive, 'fileCount' | 'photoCount' | 'rawCount' | 'videoCount'> }) {
  const t = useT(DRV)
  const items: [number, string][] = [
    [drive.fileCount, t.files],
    [drive.rawCount, t.raws],
    [drive.photoCount, t.photos],
    [drive.videoCount, t.videos],
  ]
  return (
    <dl className="grid grid-cols-4 gap-2">
      {items.map(([v, l]) => (
        <div key={l} className="flex min-w-0 flex-col-reverse">
          <dt className="truncate text-[11.5px] text-ink/45">{l}</dt>
          <dd className="truncate font-display text-[19px] leading-tight tabular-nums tracking-tight text-ink">{nf(v)}</dd>
        </div>
      ))}
    </dl>
  )
}

/** 3-2-1 as three small boxes: copies, drives, offsite. A box is filled when that part of the rule is met. */
export function RuleBoxes({ copies, drives, offsite }: { copies: number; drives: number; offsite: number }) {
  const t = useT(DRV)
  const boxes: { n: string; label: string; met: boolean; v: number }[] = [
    { n: '3', label: t.box_copies, met: copies >= 3, v: copies },
    { n: '2', label: t.box_drives, met: drives >= 2, v: drives },
    { n: '1', label: t.box_offsite, met: offsite >= 1, v: offsite },
  ]
  return (
    <ul className="flex gap-1.5" aria-label="3-2-1">
      {boxes.map(b => (
        <li
          key={b.label}
          title={`${b.label}: ${b.v}`}
          className={`flex h-11 w-[58px] flex-col items-center justify-center rounded-xl border text-center leading-none transition-colors duration-200 ${EASE_CLS} ${b.met ? 'border-ink bg-ink text-white' : 'border-ink/20 text-ink/55'}`}
        >
          <span className="flex items-center gap-0.5 font-display text-[16px] tabular-nums">
            {b.met && <Icon name="check" size={11} strokeWidth={2.4} />}
            {b.v}
            <span className={b.met ? 'text-white/55' : 'text-ink/35'}>/{b.n}</span>
          </span>
          <span className={`mt-1 text-[9.5px] font-medium uppercase tracking-[0.12em] ${b.met ? 'text-white/70' : 'text-ink/45'}`}>{b.label}</span>
        </li>
      ))}
    </ul>
  )
}

/** The four stops of a scan, numbered: done stops are ticked, the current one is ink, the rest wait. */
export function StopHeader({ steps, current }: { steps: string[]; current: number }) {
  return (
    <ol className="grid gap-2" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}>
      {steps.map((s, i) => {
        const done = i < current
        const now = i === current
        return (
          <li key={s} className="min-w-0" aria-current={now ? 'step' : undefined}>
            <span className={`block h-[3px] rounded-full transition-colors duration-300 ${EASE_CLS} ${done || now ? 'bg-ink' : 'bg-ink/10'}`} />
            <span className={`mt-2 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.12em] ${now ? 'text-ink' : done ? 'text-ink/60' : 'text-ink/35'}`}>
              {done ? <Icon name="check" size={11} strokeWidth={2.4} className="shrink-0" /> : <span className="tabular-nums">{i + 1}</span>}
              <span className="truncate">{s}</span>
            </span>
          </li>
        )
      })}
    </ol>
  )
}
