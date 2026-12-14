import { useEffect, useRef, type ButtonHTMLAttributes, type CSSProperties, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Icon, type IconName } from '../../components/Icon'
import { EASE } from '../../components/motion'
import { useLang, type Lang } from '../../lib/i18n'
import { useStore } from '../../lib/store'
import { useProofSrc } from '../blobs'
import type { Proof } from '../types'
import { StudioMark } from '../theme'
import { gateCopy } from './copy'

/** Small building blocks of the client gallery, all in the studio's accent (never TTC ruby). */

/** The one motion curve of the customer pages. */
export const CURVE = 'cubic-bezier(0.16,1,0.3,1)'

/**
 * The studio's stage: always dark (#0a0a0a), lit at the top in the studio's own
 * colour (--accent-glow from accentVars). Local on purpose: customer pages carry
 * the studio's brand only, so nothing here comes from the product's brand kit.
 */
export function Stage({ children, className = '', style }: { children: ReactNode; className?: string; style?: CSSProperties }) {
  return (
    <div
      className={`relative isolate min-h-[100svh] bg-[#0a0a0a] text-ink ${className}`}
      style={{ backgroundImage: 'radial-gradient(120% 70% at 50% 0%, var(--accent-glow, rgba(255,255,255,0.08)), transparent 62%)', backgroundRepeat: 'no-repeat', ...style }}
    >
      {children}
    </div>
  )
}

/** Studio logo + name, the white-label chip at the top of every customer screen. */
export function StudioChip({ studio, size = 32 }: { studio: { name: string; accent: string; logoUrl?: string }; size?: number }) {
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      <StudioMark studio={studio} size={size} className="rounded-full" />
      <span className="truncate font-display text-[16px] leading-none md:text-[17px]">{studio.name}</span>
    </span>
  )
}

/**
 * "♥ 24 / 60": always-visible count against the album quota. `reached` fills it
 * with the studio colour; `over` turns it amber (the only warning hue here).
 */
export function CountPill({ count, quota, kind, label }: { count: number; quota: number; kind: 'left' | 'reached' | 'over'; label?: string }) {
  const look =
    kind === 'over'
      ? 'border-amber-400/60 bg-amber-400 text-[#1a1203]'
      : kind === 'reached'
        ? 'border-transparent bg-[var(--accent-vis)] text-[var(--accent-vis-ink)]'
        : 'border-[var(--accent-vis-ring)] bg-[rgba(10,10,10,0.6)] text-ink'
  return (
    <span
      role="status"
      aria-label={label}
      className={`inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-[14px] font-medium tabular-nums backdrop-blur transition-colors duration-200 ${look}`}
      style={{ transitionTimingFunction: CURVE }}
    >
      <Icon name="heart" size={14} strokeWidth={2} className={kind === 'left' ? 'fill-[var(--accent-vis)] text-[var(--accent-vis)]' : 'fill-current'} />
      <AnimatedCount value={count} />
      <span className="opacity-60">/ {quota}</span>
    </span>
  )
}

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { icon?: IconName; variant?: 'accent' | 'outline' | 'ghost-dark'; children: ReactNode }

export function AccentButton({ icon, variant = 'accent', className = '', children, type = 'button', ...rest }: BtnProps) {
  const look =
    variant === 'accent'
      ? 'bg-[var(--accent)] text-[var(--accent-ink)] ring-1 ring-inset ring-[var(--accent-vis-ring)] shadow-[0_10px_30px_-12px_var(--accent-glow)] hover:brightness-110'
      : variant === 'outline'
        ? 'border border-ink/15 text-ink hover:bg-fg/[0.06]'
        : 'border border-[rgba(255,255,255,0.2)] text-[#fff] hover:bg-[rgba(255,255,255,0.1)]'
  return (
    <button
      type={type}
      className={`inline-flex h-12 items-center justify-center gap-2 rounded-full px-6 text-[15px] font-medium transition duration-200 [transition-timing-function:cubic-bezier(0.16,1,0.3,1)] active:scale-[0.98] motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-vis)] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0a0a0a] disabled:cursor-default disabled:opacity-40 cursor-pointer ${look} ${className}`}
      {...rest}
    >
      {children}
      {icon && <Icon name={icon} size={17} />}
    </button>
  )
}

/** Proof image with soft protection: no right-click save, no drag, no iOS long-press callout. */
export function ProofImg({ proof, size = 'thumb', className = '', alt = '' }: { proof: Proof; size?: 'thumb' | 'full'; className?: string; alt?: string }) {
  const src = useProofSrc(proof, size)
  // Full-size views show the (already downloaded) thumbnail underneath until the big photo arrives.
  const thumb = useProofSrc(proof, 'thumb')
  const under = size === 'full' && thumb && thumb !== src ? thumb : undefined
  if (!src) {
    if (under) return <img src={under} alt={alt} width={proof.w} height={proof.h} draggable={false} onContextMenu={e => e.preventDefault()} style={{ WebkitTouchCallout: 'none' }} className={`select-none ${className}`} />
    return <span className={`block animate-pulse bg-fg/[0.06] ${className}`} aria-hidden="true" />
  }
  return (
    <img
      key={src}
      src={src}
      alt={alt}
      width={size === 'full' ? proof.w : undefined}
      height={size === 'full' ? proof.h : undefined}
      loading={size === 'thumb' ? 'lazy' : 'eager'}
      decoding="async"
      draggable={false}
      onContextMenu={e => e.preventDefault()}
      onDragStart={e => e.preventDefault()}
      style={{
        WebkitTouchCallout: 'none',
        ...(under && {
          backgroundImage: `url("${under}")`,
          backgroundSize: className.includes('object-cover') ? 'cover' : 'contain',
          backgroundPosition: 'center',
          backgroundRepeat: 'no-repeat',
        }),
      }}
      className={`select-none ${className}`}
    />
  )
}

export function Heart({ selected, onToggle, label, size = 36, disabled = false }: { selected: boolean; onToggle: () => void; label: string; size?: number; disabled?: boolean }) {
  return (
    <motion.button
      type="button"
      disabled={disabled}
      onClick={e => {
        e.stopPropagation()
        onToggle()
      }}
      whileTap={{ scale: 0.86 }}
      aria-pressed={selected}
      aria-label={label}
      className={`relative flex items-center justify-center rounded-full transition-colors duration-200 cursor-pointer before:absolute before:-inset-1.5 before:content-[''] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-vis)] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0a0a0a] disabled:cursor-default ${
        selected ? 'bg-[var(--accent-vis)] text-[var(--accent-vis-ink)] shadow-[0_6px_18px_-6px_var(--accent-glow)]' : 'bg-[rgba(10,10,10,0.5)] text-[#fff] ring-1 ring-inset ring-[rgba(255,255,255,0.35)] backdrop-blur hover:bg-[rgba(10,10,10,0.7)]'
      }`}
      style={{ width: size, height: size }}
    >
      <AnimatePresence>
        {selected && (
          <motion.span key="burst" className="absolute inset-0 rounded-full border-2 border-[var(--accent-vis)] motion-reduce:hidden" initial={{ scale: 1, opacity: 0.9 }} animate={{ scale: 1.9, opacity: 0 }} transition={{ duration: 0.6, ease: EASE }} />
        )}
      </AnimatePresence>
      <Icon name="heart" size={Math.round(size * 0.45)} strokeWidth={1.8} className={selected ? 'fill-current' : ''} />
    </motion.button>
  )
}

export function AnimatedCount({ value }: { value: number }) {
  return (
    <span className="relative inline-flex overflow-hidden align-bottom tabular-nums">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span key={value} initial={{ y: '100%', opacity: 0 }} animate={{ y: '0%', opacity: 1 }} exit={{ y: '-100%', opacity: 0 }} transition={{ duration: 0.35, ease: EASE }} className="inline-block">
          {value}
        </motion.span>
      </AnimatePresence>
    </span>
  )
}

/** Album quota as a ring in the studio accent; dashed amber when over quota. */
export function QuotaRing({ ratio, over, size = 56, dark = false, children }: { ratio: number; over: boolean; size?: number; dark?: boolean; children?: ReactNode }) {
  const stroke = Math.max(4, Math.round(size / 14))
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="currentColor" strokeWidth={stroke} className={dark ? 'text-[rgba(255,255,255,0.1)]' : 'text-ink/10'} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={over ? '#f59e0b' : 'var(--accent-vis)'}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - Math.min(1, ratio)) }}
          transition={{ duration: 0.6, ease: EASE }}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">{children}</div>
    </div>
  )
}

/**
 * EN / TA switch. Calls the shared language setter directly (not requestLang),
 * so the TTC language curtain never plays over a studio's gallery.
 */
export function LangToggle({ onPick, dark = false }: { onPick?: (l: Lang) => void; dark?: boolean }) {
  const lang = useLang()
  const set = (l: Lang) => {
    useStore.getState().setLang(l)
    onPick?.(l)
  }
  return (
    <div role="group" aria-label={gateCopy.language[lang]} className={`inline-flex rounded-full p-1 text-[12.5px] font-semibold ${dark ? 'bg-white/10' : 'bg-fg/[0.05]'}`}>
      {(['en', 'ta'] as const).map(l => (
        <button
          key={l}
          type="button"
          onClick={() => set(l)}
          aria-pressed={lang === l}
          lang={l}
          className={`h-8 rounded-full px-3 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ring)] ${
            lang === l ? (dark ? 'bg-white text-ink' : 'bg-white text-ink shadow-sm') : dark ? 'text-white/60 hover:text-white' : 'text-ink/55 hover:text-ink'
          }`}
        >
          {l === 'en' ? 'EN' : 'தமிழ்'}
        </button>
      ))}
    </div>
  )
}

/** One centred card on the stage: icon, one headline, one sentence, optional action. `icon` may be left out (not found). */
export function Notice({ icon, title, body, children }: { icon?: IconName; title: string; body?: string; children?: ReactNode }) {
  return (
    <div className="mx-5 my-10 flex w-full max-w-md flex-col items-center rounded-[20px] border border-ink/10 bg-[#111111] px-6 py-10 text-center md:px-10 md:py-12">
      {icon && (
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[var(--accent-vis-soft)] text-[var(--accent-vis-text)]">
          <Icon name={icon} size={24} />
        </span>
      )}
      <h1 className={`${icon ? 'mt-6' : ''} text-balance font-display text-[26px] font-normal leading-tight tracking-[-0.01em] md:text-[30px]`}>{title}</h1>
      {body && <p className="mt-3 text-[15px] leading-relaxed text-ink/60">{body}</p>}
      {children && <div className="mt-7 flex flex-wrap justify-center gap-2.5">{children}</div>}
    </div>
  )
}

/** How long a single tap waits for a second one before it counts as a single tap. */
export const DOUBLE_TAP_MS = 260

/**
 * One handler for a target that does one thing on a tap and another on a double tap
 * (open vs like). The single tap waits DOUBLE_TAP_MS so a second tap can claim it.
 */
export function useTapOrDoubleTap(onSingle: () => void, onDouble: () => void) {
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const single = useRef(onSingle)
  single.current = onSingle
  useEffect(() => () => clearTimeout(timer.current), [])
  return () => {
    if (timer.current) {
      clearTimeout(timer.current)
      timer.current = undefined
      onDouble()
      return
    }
    timer.current = setTimeout(() => {
      timer.current = undefined
      single.current()
    }, DOUBLE_TAP_MS)
  }
}

/** The big heart that pops over a photo on a double tap. Bump `n` to play it again. */
export function HeartBurst({ n, size = 96 }: { n: number; size?: number }) {
  if (!n) return null
  return (
    <span key={n} aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
      <motion.span
        initial={{ scale: 0.4, opacity: 0 }}
        animate={{ scale: [0.4, 1.15, 1, 1], opacity: [0, 1, 1, 0] }}
        transition={{ duration: 0.9, times: [0, 0.3, 0.6, 1], ease: EASE }}
        className="text-[var(--accent-vis)] drop-shadow-[0_6px_22px_rgba(0,0,0,0.5)]"
      >
        <Icon name="heart" size={size} strokeWidth={1.4} fill="currentColor" />
      </motion.span>
    </span>
  )
}
