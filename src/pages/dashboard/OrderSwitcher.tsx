import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { AnimatePresence, motion } from 'motion/react'
import { Icon } from '../../components/Icon'
import { EASE } from '../../components/motion'
import { formatDate, useLang, useT } from '../../lib/i18n'
import { eventByKey, statusName } from '../../lib/data'
import { normalizePhone, useStore, type Order } from '../../lib/store'
import { toast } from '../../lib/ui'

const copy = {
  bookings: { en: 'Your bookings', ta: 'உங்கள் முன்பதிவுகள்' },
  switchTo: { en: 'Switch booking', ta: 'முன்பதிவை மாற்று' },
  showing: { en: 'Showing', ta: 'காட்டுவது:' },
  current: { en: 'Open now', ta: 'இப்போது திறந்துள்ளது' },
  cancelled: { en: 'Cancelled', ta: 'ரத்து செய்யப்பட்டது' },
  lost: { en: 'Closed', ta: 'மூடப்பட்டது' },
  tbc: { en: 'Date to be confirmed', ta: 'தேதி உறுதியாகவில்லை' },
}

/** Every booking this login may open: the server's list in LAN mode, the same phone number in the demo. */
export function useMyOrders(): Order[] {
  const session = useStore(s => s.session)
  const orders = useStore(s => s.orders)
  return useMemo(() => {
    if (session?.role !== 'client') return []
    const n = normalizePhone(session.contact)
    return orders.filter(o => (session.orderIds ? session.orderIds.includes(o.id) : normalizePhone(o.client.contact) === n))
  }, [session, orders])
}

/** C2: a phone with several bookings picks which one the dashboard shows. Hidden with one booking. */
export function OrderSwitcher({ order }: { order: Order }) {
  const t = useT(copy)
  const lang = useLang()
  const mine = useMyOrders()
  const switchOrder = useStore(s => s.switchOrder)
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  if (mine.length < 2) return null

  const pick = (o: Order) => {
    setOpen(false)
    if (o.id === order.id) return
    switchOrder(o.id)
    navigate('/dashboard')
    toast(`${t.showing} ${eventByKey(o.eventType)?.name[lang] ?? o.eventType} · ${o.id}`)
  }

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        onClick={() => setOpen(v => !v)}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label={`${t.switchTo} (${mine.length})`}
        className="inline-flex h-10 items-center gap-2 rounded-md border border-ink/15 bg-white/70 px-3.5 text-[13px] font-medium text-ink/80 transition hover:border-ink/35 hover:text-ink cursor-pointer md:h-9"
      >
        <Icon name="rows" size={15} className="shrink-0 text-ruby" />
        {t.bookings}
        <span className="rounded-full bg-fg/[0.07] px-1.5 text-[11px] font-semibold tabular-nums text-ink/60">{mine.length}</span>
        <Icon name="chevronDown" size={14} className={`shrink-0 text-ink/40 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      <AnimatePresence>
        {open && (
          <motion.ul
            role="listbox"
            aria-label={t.bookings}
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.18, ease: EASE }}
            className="glass-strong absolute left-0 top-full z-40 mt-2 w-[min(320px,calc(100vw-2rem))] origin-top-left rounded-2xl p-1.5 md:left-auto md:right-0 md:origin-top-right"
          >
            {mine.map(o => {
              const ev = eventByKey(o.eventType)
              const on = o.id === order.id
              return (
                <li key={o.id} role="option" aria-selected={on}>
                  <button
                    type="button"
                    onClick={() => pick(o)}
                    className={`flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left transition cursor-pointer ${on ? 'bg-white' : 'hover:bg-white/70'}`}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px] font-medium text-ink">{ev?.name[lang] ?? o.eventType}</span>
                      <span className="block truncate text-[12px] text-ink/55">
                        {o.date ? formatDate(o.date, lang, { day: 'numeric', month: 'short', year: 'numeric' }) : t.tbc} · <span className="font-mono">{o.id}</span>
                      </span>
                      <span className={`mt-0.5 block text-[11.5px] ${o.closed ? 'text-ink/40' : 'text-ruby'}`}>
                        {o.closed ? (o.closed.kind === 'cancelled' ? t.cancelled : t.lost) : statusName(o.status, o.eventType, lang)}
                      </span>
                    </span>
                    {on && <Icon name="check" size={15} strokeWidth={2.4} className="mt-1 shrink-0 text-ruby" aria-label={t.current} />}
                  </button>
                </li>
              )
            })}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  )
}
