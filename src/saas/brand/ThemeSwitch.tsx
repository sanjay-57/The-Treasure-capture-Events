import { Icon } from '../../components/Icon'
import { useTheme } from '../../lib/theme'

/** Light / dark switch for the studio pages (light by default, remembered). Hidden where the page is fixed dark. */
export function ThemeSwitch({ className = '' }: { className?: string }) {
  const { dark, toggle, canSwitch } = useTheme()
  if (!canSwitch) return null
  const label = dark ? 'Switch to light theme' : 'Switch to dark theme'
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      title={label}
      className={`grid h-11 w-11 shrink-0 place-items-center rounded-full border border-ink/12 text-ink/75 transition-[color,border-color,background-color] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] hover:border-ink/30 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c80e2d] ${className}`}
    >
      <Icon name={dark ? 'sun' : 'moon'} size={18} />
    </button>
  )
}
