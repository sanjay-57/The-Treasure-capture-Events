import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Diya } from './Lamp'
import { useLang } from '../lib/i18n'
import { useTheme } from '../lib/theme'

/** What a tap does (the button's name), and the tooltip that says what is on now. */
const copy = {
  toDark: { en: 'Switch to dark mode', ta: 'இருண்ட தோற்றத்துக்கு மாற்று' },
  toLight: { en: 'Switch to light mode', ta: 'வெளிச்சத் தோற்றத்துக்கு மாற்று' },
  tipLight: { en: 'Dark mode available: put out the lamp', ta: 'இருண்ட தோற்றமும் உண்டு: விளக்கை அணையுங்கள்' },
  tipDark: { en: 'Dark mode is on: light the lamp for light mode', ta: 'இருண்ட தோற்றம்: வெளிச்சத்துக்கு விளக்கை ஏற்றுங்கள்' },
}

const HINT_KEY = 'ttc-theme-hint'

/**
 * The vilakku: lit in light mode (the default), put out (with a curl of smoke) for dark
 * mode, lit again to bring the light back. The tooltip always says which mode is on, so
 * the lamp never reads backwards; on a first visit it shows once by itself so people
 * know dark mode exists. `onDark` is for bars that sit over a dark hero or a dark panel.
 */
export function ThemeToggle({ onDark = false, className = '' }: { onDark?: boolean; className?: string }) {
  const lang = useLang()
  const { dark, toggle } = useTheme()
  const [touched, setTouched] = useState(false)
  const [tip, setTip] = useState(false)
  const action = (dark ? copy.toLight : copy.toDark)[lang]
  const state = (dark ? copy.tipDark : copy.tipLight)[lang]

  // First visit: show the hint for a few seconds, once per device.
  useEffect(() => {
    try {
      if (localStorage.getItem(HINT_KEY)) return
      localStorage.setItem(HINT_KEY, '1')
    } catch {
      return
    }
    const on = window.setTimeout(() => setTip(true), 2600)
    const off = window.setTimeout(() => setTip(false), 7600)
    return () => { window.clearTimeout(on); window.clearTimeout(off) }
  }, [])

  return (
    <div className={`relative ${className}`} onPointerEnter={e => e.pointerType === 'mouse' && setTip(true)} onPointerLeave={() => setTip(false)}>
      <button
        type="button"
        onClick={() => { setTouched(true); setTip(false); toggle() }}
        onFocus={() => setTip(true)}
        onBlur={() => setTip(false)}
        aria-label={action}
        aria-pressed={dark}
        className={`flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.97] ${onDark ? 'text-white/85 hover:bg-white/10 hover:text-white' : 'text-ink/70 hover:bg-fg/[0.06] hover:text-ink'}`}
      >
        <Diya lit={!dark} smoke={touched} size={21} />
      </button>
      <AnimatePresence>
        {tip && (
          <motion.span
            role="tooltip"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18 }}
            className="theme-fixed pointer-events-none absolute right-0 top-[calc(100%+8px)] z-50 w-max max-w-[230px] rounded-xl bg-[#1c1a18] px-3 py-2 text-[12.5px] font-medium leading-snug text-white shadow-[0_12px_30px_-12px_rgba(0,0,0,0.5)]"
          >
            {state}
          </motion.span>
        )}
      </AnimatePresence>
    </div>
  )
}
