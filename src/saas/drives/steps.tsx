import type { ReactNode } from 'react'
import { Icon } from '../../components/Icon'

/** done: ticked. now: the step to do. todo: not reachable yet. warn: done in part, needs a look. plain: a step in a how-to, with no progress to show. */
export type StepState = 'done' | 'now' | 'todo' | 'warn' | 'plain'

const DOT: Record<StepState, string> = {
  done: 'bg-ink text-white',
  now: 'border-[1.5px] border-ink text-ink',
  warn: 'border-[1.5px] border-ruby text-ruby',
  todo: 'bg-fg/[0.06] text-ink/40',
  plain: 'bg-fg/[0.06] text-ink',
}

/** Numbered steps joined by one line, so a guided task reads as a sequence. */
export function StepList({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <ol className={className}>{children}</ol>
}

export function Step({ n, state, title, note, children }: { n: number; state: StepState; title: string; note?: ReactNode; children?: ReactNode }) {
  return (
    <li className="relative flex gap-3.5 pb-7 last:pb-0 [&:last-child>span:first-child]:hidden" aria-current={state === 'now' ? 'step' : undefined}>
      <span className={`absolute bottom-0 left-[13.5px] top-8 w-px ${state === 'done' ? 'bg-ink/45' : 'bg-ink/10'}`} aria-hidden />
      <span className={`relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[12.5px] font-semibold tabular-nums ${DOT[state]}`}>
        {state === 'done' ? <Icon name="check" size={14} strokeWidth={2.2} /> : n}
      </span>
      <div className="min-w-0 flex-1 pt-[3px]">
        <p className={`text-[14.5px] font-semibold leading-snug ${state === 'todo' ? 'text-ink/45' : 'text-ink'}`}>{title}</p>
        {note && <div className="mt-0.5 text-[13px] leading-relaxed text-ink/55">{note}</div>}
        {children && <div className="mt-3 space-y-3">{children}</div>}
      </div>
    </li>
  )
}
