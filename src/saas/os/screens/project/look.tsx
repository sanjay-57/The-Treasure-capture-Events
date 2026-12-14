import type { ReactNode } from 'react'
import { Icon } from '../../../../components/Icon'
import { WORK_STAGES, type WorkStage } from '../../types'

/**
 * Local Shotcut look pieces for the Events, Event, Poses, How it works and Profile screens
 * (plan 3 and 5.5). Skin tokens only (text-ink, bg-white, border-ink/…), so light and dark both work.
 */

export const EASE_CLS = 'ease-[cubic-bezier(0.16,1,0.3,1)]'

/** Small uppercase tracked label. */
export function Eyebrow({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <p className={`text-[11px] font-medium uppercase tracking-[0.22em] text-ink/50 sm:text-[12px] ${className}`}>{children}</p>
}

/** Page header: eyebrow, Lora 400 title with one phrase in crimson italic, optional sub line and actions. */
export function ScreenHeader({ eyebrow, title, em, sub, actions }: { eyebrow?: ReactNode; title: ReactNode; em?: ReactNode; sub?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="mb-7 flex flex-col gap-5 md:mb-9 md:flex-row md:items-end md:justify-between">
      <div className="min-w-0">
        {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
        <h1 className="mt-2 break-words font-display text-[26px] font-normal leading-[1.12] tracking-[-0.01em] text-ink md:text-[36px]">
          {title}
          {em && <> <em className="text-ruby">{em}</em></>}
        </h1>
        {sub && <p className="mt-2 max-w-[60ch] text-[15px] leading-[1.6] text-ink/60 md:text-[16px]">{sub}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  )
}

/** Card: radius 20, 1px hairline, no shadow. */
export function Card({ children, className = '', title, action }: { children: ReactNode; className?: string; title?: ReactNode; action?: ReactNode }) {
  return (
    <section className={`rounded-[20px] border border-ink/[0.08] bg-white ${className}`}>
      {title && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink/[0.06] px-5 py-4 md:px-6">
          <h2 className="text-[11px] font-medium uppercase tracking-[0.22em] text-ink/55 sm:text-[12px]">{title}</h2>
          {action}
        </div>
      )}
      <div className={title ? 'p-5 md:p-6' : ''}>{children}</div>
    </section>
  )
}

/** Numbered step dot: crimson tick when done, outline number otherwise. */
export function StepNo({ n, done, on }: { n: number; done?: boolean; on?: boolean }) {
  return (
    <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-medium tabular-nums transition-colors duration-200 ${EASE_CLS} ${done ? 'bg-ruby text-white' : on ? 'border border-ink bg-ink text-white' : 'border border-ink/20 text-ink/60'}`}>
      {done ? <Icon name="check" size={12} strokeWidth={2.6} /> : n}
    </span>
  )
}

/** The eight work stages as small dots, crimson up to the current one. */
export function StageDots({ stage = 'booked', label }: { stage?: WorkStage; label: string }) {
  const at = Math.max(0, WORK_STAGES.indexOf(stage))
  return (
    <span className="flex min-w-0 items-center gap-2" title={label}>
      <span aria-hidden className="flex shrink-0 items-center gap-[3px]">
        {WORK_STAGES.map((s, i) => (
          <span key={s} className={`h-1.5 w-1.5 rounded-full ${i <= at ? 'bg-ruby' : 'bg-fg/15'} ${i === at ? 'ring-2 ring-ruby/25' : ''}`} />
        ))}
      </span>
      <span className="truncate text-[12.5px] text-ink/60">{label}</span>
    </span>
  )
}

/**
 * The large 8-step work line for the Event screen: a numbered track, crimson up to the current
 * stage. Each step is a 44px button when `onSet` is given.
 */
export function WorkLine({ stage, labels, onSet }: { stage: WorkStage; labels: Record<WorkStage, string>; onSet?: (s: WorkStage) => void }) {
  const at = Math.max(0, WORK_STAGES.indexOf(stage))
  const pct = (at / (WORK_STAGES.length - 1)) * 100
  return (
    <div className="no-scrollbar -mx-1 overflow-x-auto px-1 pb-1" data-lenis-prevent>
      <ol className="relative grid min-w-[640px] grid-cols-8">
        <span aria-hidden className="absolute left-[6.25%] right-[6.25%] top-[21px] h-[2px] bg-fg/10" />
        <span aria-hidden className={`absolute left-[6.25%] top-[21px] h-[2px] bg-ruby transition-[width] duration-700 ${EASE_CLS}`} style={{ width: `calc(${pct}% * 0.875)` }} />
        {WORK_STAGES.map((s, i) => {
          const done = i < at
          const on = i === at
          const dot = (
            <>
              <span className={`relative z-[1] flex h-11 w-11 items-center justify-center rounded-full text-[13px] font-medium tabular-nums transition-colors duration-200 ${EASE_CLS} ${done ? 'bg-ruby text-white' : on ? 'bg-ruby text-white ring-4 ring-ruby/20' : 'border border-ink/15 bg-white text-ink/55'}`}>
                {done ? <Icon name="check" size={15} strokeWidth={2.4} /> : String(i + 1).padStart(2, '0')}
              </span>
              <span className={`mt-2.5 block px-1 text-center text-[12px] leading-snug ${on ? 'font-medium text-ink' : done ? 'text-ink/70' : 'text-ink/45'}`}>{labels[s]}</span>
            </>
          )
          return (
            <li key={s} className="flex flex-col items-center">
              {onSet ? (
                <button type="button" aria-current={on ? 'step' : undefined} onClick={() => onSet(s)} className="flex cursor-pointer flex-col items-center rounded-[12px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ruby">
                  {dot}
                </button>
              ) : (
                <span aria-current={on ? 'step' : undefined} className="flex flex-col items-center">{dot}</span>
              )}
            </li>
          )
        })}
      </ol>
    </div>
  )
}
