import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { AnimatePresence, motion, useInView, useReducedMotion } from 'motion/react'
import { Icon } from '../../../components/Icon'
import { Stage, ToolTile } from '@/saas/brand/index'
import { BEAT, EASE, HOLD, usePageVisible } from './motion'
import { LANDING_TOOLS, toolHref, type LandingTool } from './tools'

/** The dark page's stage: a hairline and its crimson glow so it reads as a panel on #070707. */
export const DARK_STAGE = 'ring-1 ring-[#262626] shadow-[0_40px_120px_-48px_rgba(200,14,45,0.55)]'

/**
 * "in one place." (films 4 and 5), the one layout in both themes: the numbered
 * list on the left, a pinned dark Stage on the right playing the open row's demo.
 * One row open at a time; autoplay walks the rows until the visitor touches one,
 * then stops for good. Phones: the stage opens inside the row. Dark is the same
 * page in dark colours.
 */
export function ToolList({ dark }: { dark: boolean }) {
  const [open, setOpen] = useState(0)
  const [auto, setAuto] = useState(true)
  const list = useRef<HTMLElement>(null)
  const inView = useInView(list, { amount: 0.3 })
  const visible = usePageVisible()
  const reduce = !!useReducedMotion()
  const playing = auto && inView && visible && !reduce

  useEffect(() => {
    if (!playing) return
    const id = window.setTimeout(() => setOpen(o => (o + 1) % LANDING_TOOLS.length), HOLD)
    return () => window.clearTimeout(id)
  }, [open, playing])

  const pick = (i: number) => {
    setAuto(false)
    setOpen(o => (o === i ? o : i))
  }

  const tool = LANDING_TOOLS[open]
  const ruby = dark ? 'text-[#ec2a4e]' : 'text-[#c80e2d]'

  return (
    <main ref={list} id="tools" className="mx-auto max-w-[1760px] scroll-mt-28 px-5 pt-10 sm:px-8 lg:grid lg:grid-cols-12 lg:gap-x-8 lg:pt-14 xl:px-[6.25vw]">
      <div className="lg:col-span-5">
        <p className={`flex items-center gap-3 text-[11px] font-medium tracking-[0.3em] lg:text-[12px] ${ruby}`}>
          <span aria-hidden="true" className="h-px w-6 bg-current" />THE SHOTCUT
        </p>
        <h1 className={`mt-4 font-display text-[30px] font-normal leading-[1.15] tracking-[-0.01em] sm:text-[34px] lg:text-[clamp(34px,2.6vw,50px)] ${dark ? 'text-[#f2f2f2]' : 'text-[#0a0a0a]'}`}>
          Everything after the shoot, <em className={ruby}>in one place.</em>
        </h1>

        <ol className={`mt-8 border-t lg:mt-10 ${dark ? 'border-[#1c1c1c]' : 'border-[#ececec]'}`}>
          {LANDING_TOOLS.map((t, i) => (
            <Row key={t.n} t={t} dark={dark} open={open === i} playing={playing && open === i} reduce={reduce} onPick={() => pick(i)} />
          ))}
        </ol>
      </div>

      {/* Desktop: the pinned stage. */}
      <div className="hidden lg:col-span-6 lg:col-start-7 lg:block">
        <div className="sticky top-[124px] pb-10">
          <Stage caption={tool.caption} className={`mx-auto aspect-square w-full max-w-[700px] ${dark ? DARK_STAGE : ''}`}>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={tool.n} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0, transition: { duration: BEAT, ease: EASE } }} exit={{ opacity: 0, y: -8, transition: { duration: BEAT * 0.6, ease: EASE } }} className="flex h-full flex-col px-8 pb-8 pt-12 xl:px-12 xl:pb-12 xl:pt-16">
                <tool.Demo active={!reduce && inView && visible} />
              </motion.div>
            </AnimatePresence>
          </Stage>
        </div>
      </div>
    </main>
  )
}

function Row({ t, dark, open, playing, reduce, onPick }: { t: LandingTool; dark: boolean; open: boolean; playing: boolean; reduce: boolean; onPick: () => void }) {
  const href = toolHref(t)
  const id = `tool-${t.n}`
  const ruby = dark ? 'text-[#ec2a4e]' : 'text-[#c80e2d]'
  const ink = dark ? 'text-[#f2f2f2]' : 'text-[#0a0a0a]'
  return (
    <li className={`border-b ${dark ? 'border-[#1c1c1c]' : 'border-[#ececec]'}`}>
      <h3 className="m-0">
        <button
          type="button"
          onClick={onPick}
          aria-expanded={open}
          aria-controls={id}
          className="group flex min-h-[60px] w-full items-center gap-3 py-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c80e2d] lg:min-h-[64px]"
        >
          <span className={`w-7 shrink-0 text-[11px] font-medium tracking-[0.18em] lg:text-[13px] ${ruby}`}>{t.n}</span>
          {t.tile ? <ToolTile tool={t.tile} size={28} active={open} showLabel={false} className="shrink-0" /> : <span aria-hidden="true" className="h-7 w-7 shrink-0" />}
          <span className={`min-w-0 flex-1 font-display text-[20px] leading-tight transition-colors duration-200 lg:text-[22px] ${open ? ruby : `${ink} ${dark ? 'group-hover:text-[#ec2a4e]' : 'group-hover:text-[#c80e2d]'}`}`}>{t.title}</span>
          <span
            aria-hidden="true"
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors duration-200 ${open ? 'bg-[#c80e2d] text-white' : dark ? 'border border-[#2a2a2a] text-[#f2f2f2] group-hover:border-[#4a4a4a]' : 'border border-[#0a0a0a]/15 text-[#0a0a0a] group-hover:border-[#0a0a0a]/40'}`}
          >
            <Icon name={open ? 'minus' : 'plus'} size={14} />
          </span>
        </button>
      </h3>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={id}
            key="body"
            initial={reduce ? false : { height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: BEAT, ease: EASE }}
            className="overflow-hidden"
          >
            <div className="pb-5 pl-10 lg:pl-[76px]">
              <p className={`max-w-[46ch] text-[15px] leading-[1.6] lg:text-[16px] ${dark ? 'text-[#f2f2f2]/60' : 'text-[#0a0a0a]/60'}`}>{t.body}</p>
              {href && (
                <Link to={href} className={`mt-3 inline-flex min-h-[44px] items-center gap-1.5 text-[14px] font-medium underline-offset-4 hover:underline ${ink}`}>
                  How it works <Icon name="arrowRight" size={14} />
                </Link>
              )}
              {/* Phones: the stage opens inside the row. */}
              <Stage caption={t.caption} className={`mt-4 aspect-[1/1.1] w-full lg:hidden ${dark ? DARK_STAGE : ''}`}>
                <div className="flex h-full flex-col px-5 pb-5 pt-10">
                  <t.Demo active={!reduce} />
                </div>
              </Stage>
            </div>
            <div className="relative h-[2px] bg-transparent">
              {playing && (
                <motion.span
                  key="line"
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ duration: HOLD / 1000, ease: 'linear' }}
                  className={`absolute inset-0 origin-left ${dark ? 'bg-[#ec2a4e]' : 'bg-[#c80e2d]'}`}
                />
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </li>
  )
}
