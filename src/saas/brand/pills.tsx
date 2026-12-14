import { Icon } from '../../components/Icon'
import { useLang } from '../../lib/i18n'
import { STATUS_LABEL } from '../studio/shared'
import type { EventStatus } from '../types'

/**
 * Gallery status without a second hue (plan 3.1): pills differ by fill, outline and icon.
 * Submitted is the one the studio must act on, so it alone is crimson.
 */
const STYLE: Record<EventStatus, string> = {
  draft: 'border border-dashed border-ink/30 text-ink/55',
  uploading: 'border border-ink/25 text-ink/80',
  open: 'border border-ink/45 text-ink',
  submitted: 'border border-[#c80e2d] bg-[#c80e2d] text-white',
  closed: 'border border-[#0a0a0a] bg-[#0a0a0a] text-white dark:border-[#f2f2f2] dark:bg-[#f2f2f2] dark:text-[#0a0a0a]',
  archived: 'border border-transparent text-ink/40',
}

const base = 'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-[3px] text-[11.5px] font-medium leading-[1.4]'

export function StatusPill({ status, className = '' }: { status: EventStatus; className?: string }) {
  const lang = useLang()
  return (
    <span className={`${base} ${STYLE[status]} ${className}`}>
      {status === 'uploading' && <span aria-hidden="true" className="h-2.5 w-2.5 animate-spin rounded-full border-[1.5px] border-current border-r-transparent motion-reduce:animate-none" />}
      {status === 'submitted' && <Icon name="heart" size={11} strokeWidth={1.6} fill="currentColor" />}
      {status === 'closed' && <Icon name="lock" size={11} strokeWidth={2} />}
      {STATUS_LABEL[status][lang]}
    </span>
  )
}

/** The "♥ 24 / 60" pill: hearts chosen, out of the quota when there is one. */
export function CountPill({ count, quota, className = '' }: { count: number; quota?: number; className?: string }) {
  const over = quota !== undefined && count > quota
  return (
    <span className={`${base} border border-ink/15 tabular-nums text-ink ${over ? 'border-[#c80e2d]' : ''} ${className}`}>
      <Icon name="heart" size={12} strokeWidth={1.6} fill="currentColor" className="text-ruby" />
      <span>
        {count}
        {quota !== undefined && <span className="text-ink/50"> / {quota}</span>}
      </span>
    </span>
  )
}
