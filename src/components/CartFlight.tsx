import { useEffect, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, animate, motion } from 'motion/react'
import { create } from 'zustand'
import { Icon } from './Icon'
import { EASE } from './motion'
import { formatINR } from '../lib/i18n'

/*
 * Cart feedback. When a family adds or removes an option, the live total
 * bumps and, on phones, a chip says what changed. Any element wrapped in
 * <CartTarget> reacts, so the desktop panel, the phone dock and the tablet
 * bar all work without wiring. With reduced motion nothing moves.
 */

export type FlightDirection = 'in' | 'out'

/** What the phone chip says once an option lands. */
export interface Receipt {
  label: string
  amount?: number
  direction: FlightDirection
}

interface FlightStore {
  /** Bumps once per change so targets can react. */
  pulse: number
  kind: FlightDirection
  /** Latest change, for the phone chip; n bumps per change. */
  last: (Receipt & { n: number }) | null
}

export const useCartFlight = create<FlightStore>(() => ({
  pulse: 0,
  kind: 'in',
  last: null,
}))

const reduced = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

const visible = (el: Element) => {
  const r = el.getBoundingClientRect()
  return r.width > 0 && r.height > 0
}

export interface FlyOptions {
  /** Catalogue id of the option that changed. */
  id: string
  direction?: FlightDirection
  /** Name and price for the phone chip. */
  label?: string
  amount?: number
}

/** Tells the cart total an option went in (or out): the total bumps and the phone chip shows it. */
export function flyToCart({ direction = 'in', label, amount }: FlyOptions) {
  const receipt: Receipt | undefined = label ? { label, amount, direction } : undefined
  useCartFlight.setState(s => ({ pulse: s.pulse + 1, kind: direction, last: receipt ? { ...receipt, n: s.pulse + 1 } : s.last }))
}

/** A whole package going in at once: one bump, one chip. */
export function pourIntoCart(ids: string[], label?: string) {
  if (ids.length) flyToCart({ id: ids[0], label })
}

// ─── The landing spot ────────────────────────────────────────────────────────

const SPARKS = Array.from({ length: 8 }, (_, i) => (i / 8) * Math.PI * 2 - Math.PI / 2)

export function Burst({ kind, badge = true }: { kind: FlightDirection; badge?: boolean }) {
  const inward = kind === 'in'
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-0">
      <motion.span
        className={`absolute -inset-1.5 rounded-2xl border-2 ${inward ? 'border-ruby/60' : 'border-ink/25'}`}
        initial={{ scale: 0.92, opacity: 0.8 }}
        animate={{ scale: 1.3, opacity: 0 }}
        transition={{ duration: 0.7, ease: EASE }}
      />
      {inward &&
        SPARKS.map((a, i) => (
          <motion.span
            key={i}
            className={`absolute left-1/2 top-1/2 h-1.5 w-1.5 rounded-full ${i % 2 ? 'bg-gold' : 'bg-ruby'}`}
            initial={{ x: -3, y: -3, scale: 0, opacity: 1 }}
            animate={{ x: -3 + Math.cos(a) * (36 + (i % 3) * 10), y: -3 + Math.sin(a) * (24 + (i % 2) * 10), scale: [0, 1.3, 0], opacity: [1, 1, 0] }}
            transition={{ duration: 0.75, ease: EASE, delay: 0.015 * i }}
          />
        ))}
      {badge && <motion.span
        className={`absolute -top-2 right-0 rounded-full px-1.5 py-0.5 font-sans text-[11px] font-bold leading-none text-white ${inward ? 'bg-ruby shadow-ruby' : 'bg-ink/60'}`}
        initial={{ y: 6, opacity: 0, scale: 0.6 }}
        animate={{ y: [6, -14, -22], opacity: [0, 1, 0], scale: [0.6, 1, 1] }}
        transition={{ duration: 1.05, ease: EASE }}
      >
        {inward ? '+1' : '−1'}
      </motion.span>}
    </span>
  )
}

/** Wraps a cart total so it bumps when an option goes in or out. */
export function CartTarget({ children, className = '' }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const pulse = useCartFlight(s => s.pulse)
  const kind = useCartFlight(s => s.kind)
  const seen = useRef(pulse)

  useEffect(() => {
    if (pulse === seen.current) return
    seen.current = pulse
    const el = ref.current
    if (!el || !visible(el)) return
    if (!reduced()) animate(el, { scale: kind === 'in' ? [1, 1.12, 0.96, 1] : [1, 0.92, 1.03, 1] }, { duration: 0.6, ease: EASE })
  }, [pulse, kind])

  return (
    <div ref={ref} data-cart-target className={`relative ${className}`}>
      {children}
    </div>
  )
}

// ─── Card feedback ───────────────────────────────────────────────────────────

/** Squeezes a thumbnail when its count rises (plucked) or falls (put back). */
export function usePluck<T extends HTMLElement>(count: number, depth = 0.84) {
  const ref = useRef<T>(null)
  const prev = useRef(count)
  useEffect(() => {
    const was = prev.current
    prev.current = count
    const el = ref.current
    if (!el || was === count || reduced()) return
    animate(el, count > was ? { scale: [1, depth, 1.06, 1], rotate: [0, -4, 2, 0] } : { scale: [1, 1.05, 0.95, 1] }, { duration: 0.55, ease: EASE })
  }, [count, depth])
  return ref
}

export function Pluck({ n, depth, className = '', children }: { n: number; depth?: number; className?: string; children: ReactNode }) {
  const ref = usePluck<HTMLSpanElement>(n, depth)
  return (
    <span ref={ref} className={className}>
      {children}
    </span>
  )
}

// ─── Phone receipt chip ──────────────────────────────────────────────────────

/** "+ Drone · ₹5,000" above the phone dock for a moment after each landing. */
export function CartToast({ className = '' }: { className?: string }) {
  const last = useCartFlight(s => s.last)
  const [shown, setShown] = useState<typeof last>(null)
  useEffect(() => {
    if (!last) return
    setShown(last)
    const t = window.setTimeout(() => setShown(null), 2200)
    return () => window.clearTimeout(t)
  }, [last])
  return (
    <div className={`pointer-events-none flex justify-center ${className}`} aria-live="polite">
      <AnimatePresence>
        {shown && (
          <motion.p
            key={shown.n}
            initial={{ y: 12, opacity: 0, scale: 0.95 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: -6, opacity: 0 }}
            transition={{ duration: 0.4, ease: EASE }}
            className="glass-strong inline-flex max-w-full items-center gap-2 rounded-full py-1.5 pl-1.5 pr-3.5 text-[12.5px] font-medium text-ink"
          >
            <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-white ${shown.direction === 'in' ? 'bg-ruby' : 'bg-ink/45'}`}>
              <Icon name={shown.direction === 'in' ? 'plus' : 'minus'} size={13} strokeWidth={2.6} />
            </span>
            <span className={`truncate ${shown.direction === 'out' ? 'text-ink/55 line-through decoration-ink/25' : ''}`}>{shown.label}</span>
            {shown.direction === 'in' && shown.amount ? <span className="shrink-0 font-semibold tabular-nums text-ruby">{formatINR(shown.amount)}</span> : null}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  )
}
