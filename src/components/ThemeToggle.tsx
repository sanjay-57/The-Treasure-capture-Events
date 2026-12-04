import { useState } from 'react'
import { Diya } from './Lamp'
import { useLang } from '../lib/i18n'
import { useTheme } from '../lib/theme'

const label = {
  toDark: { en: 'Switch to dark mode', ta: 'இருண்ட நிறத்துக்கு மாற்று' },
  toLight: { en: 'Switch to light mode', ta: 'வெளிச்ச நிறத்துக்கு மாற்று' },
}

/**
 * A diya: lit in light mode, put out (with a curl of smoke) for dark mode, lit again to
 * bring the light back. `onDark` is for bars that sit over a dark hero or a dark panel.
 */
export function ThemeToggle({ onDark = false, className = '' }: { onDark?: boolean; className?: string }) {
  const lang = useLang()
  const { dark, toggle } = useTheme()
  const [touched, setTouched] = useState(false)
  const text = (dark ? label.toLight : label.toDark)[lang]
  return (
    <button
      type="button"
      onClick={() => { setTouched(true); toggle() }}
      aria-label={text}
      title={text}
      className={`flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.97] ${onDark ? 'text-white/85 hover:bg-white/10 hover:text-white' : 'text-ink/70 hover:bg-fg/[0.06] hover:text-ink'} ${className}`}
    >
      <Diya lit={!dark} smoke={touched} size={21} />
    </button>
  )
}
