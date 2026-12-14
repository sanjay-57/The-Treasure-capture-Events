import { type ReactNode } from 'react'
import { Navigate, useLocation, useNavigate, useOutlet } from 'react-router'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useLenis } from 'lenis/react'
import { useEffect, useRef } from 'react'
import { EASE } from '../motion'
import { Icon } from '../Icon'
import { useUi } from '../../lib/ui'
import { useStore } from '../../lib/store'
import { isAdminPath, useLang } from '../../lib/i18n'
import { langFromSearch, withLangParam } from '../../lib/seo'

/**
 * Outlet with page transitions. The outgoing page fades up and blurs out,
 * the page scrolls to top while hidden, then the new page rises in.
 * `groupBy` lets nested layouts (booking, dashboard) keep their chrome
 * mounted while only their inner outlet transitions.
 */
export function AnimatedOutlet({ groupBy, scrollTop = true, className = '' }: { groupBy?: (path: string) => string; scrollTop?: boolean; className?: string }) {
  const location = useLocation()
  const outlet = useOutlet()
  const lenis = useLenis()
  const reduce = useReducedMotion()
  const key = groupBy ? groupBy(location.pathname) : location.pathname

  return (
    <AnimatePresence
      mode="wait"
      initial={false}
      onExitComplete={() => {
        if (!scrollTop) return
        if (lenis) lenis.scrollTo(0, { immediate: true, force: true })
        else window.scrollTo(0, 0)
      }}
    >
      <motion.div
        key={key}
        className={className}
        // A focus pull: the new page arrives a touch large and soft, and racks sharp.
        style={{ transformOrigin: '50% 45vh' }}
        initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 1.035, filter: 'blur(10px)' }}
        // Clear filter/transform when done: both create a containing block that would trap position:fixed children.
        animate={{ opacity: 1, scale: 1, filter: 'blur(0px)', transition: { duration: 0.95, ease: EASE }, transitionEnd: { filter: 'none', transform: 'none' } }}
        exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.985, filter: 'blur(6px)', transition: { duration: 0.35, ease: [0.4, 0, 1, 1] } }}
      >
        {outlet}
      </motion.div>
    </AnimatePresence>
  )
}

/**
 * Keeps <html lang> in sync so the CSS font and type-scale switch with the
 * language, and ties the language to the URL on public pages: ?lang=ta or
 * ?lang=en on arrival sets it, and a toggle rewrites the URL (Tamil adds
 * ?lang=ta, English drops it). Internal links carry no param; the store remembers.
 */
export function LangSync() {
  const lang = useLang()
  const storeLang = useStore(s => s.lang)
  const location = useLocation()
  const navigate = useNavigate()
  const admin = isAdminPath(location.pathname)
  const prev = useRef(storeLang)

  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])

  // URL → store
  useEffect(() => {
    const want = langFromSearch(location.search)
    if (!admin && want && want !== useStore.getState().lang) useStore.getState().setLang(want)
  }, [location.search, admin])

  // store → URL, only when the language actually changes (a toggle)
  useEffect(() => {
    if (prev.current === storeLang) return
    prev.current = storeLang
    if (admin) return
    const search = withLangParam(location.search, storeLang)
    if (search !== location.search) navigate({ pathname: location.pathname, search, hash: location.hash }, { replace: true, preventScrollReset: true, state: location.state })
  }, [storeLang, admin, location, navigate])
  return null
}

/**
 * Notices arrive as Polaroids: the print slides up out of the camera at a slight tilt and
 * its picture (the message) develops from pale and warm to full contrast, with the
 * studio's mark written in the margin underneath.
 */
export function Toaster() {
  const toasts = useUi(s => s.toasts)
  const lang = useLang()
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(9.5rem+env(safe-area-inset-bottom))] z-[90] md:bottom-24 flex flex-col items-center gap-3 px-4">
      <AnimatePresence>
        {toasts.map((t, i) => (
          <motion.div
            key={t.id}
            layout
            role="status"
            initial={{ opacity: 0, y: 70, rotate: -7, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, rotate: i % 2 ? 1.4 : -1.6, scale: 1 }}
            exit={{ opacity: 0, y: 24, rotate: 4, scale: 0.96, transition: { duration: 0.3 } }}
            transition={{ type: 'spring', stiffness: 240, damping: 20 }}
            className="max-w-sm rounded-[3px] bg-[#fbf8f2] p-1.5 pb-0 shadow-[0_22px_40px_-18px_rgba(0,0,0,0.65)]"
          >
            <div className={`polaroid-develop flex items-center gap-2.5 rounded-[2px] px-4 py-3 text-sm font-medium text-white [&>svg]:shrink-0 ${t.tone === 'ruby' ? 'bg-ruby-deep' : 'bg-[#16141a]'}`}>
              <Icon name="check" size={16} strokeWidth={2.2} />
              {t.text}
            </div>
            <p className="px-1.5 py-1.5 text-right font-display text-[12px] italic leading-none text-[#4a3f37]/70">
              {lang === 'ta' ? 'Treasure Captures · இப்போது' : 'Treasure Captures · just now'}
            </p>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}

export function RequireAdmin({ children }: { children: ReactNode }) {
  const session = useStore(s => s.session)
  if (session?.role !== 'admin') return <Navigate to="/admin/login" replace />
  return <>{children}</>
}
