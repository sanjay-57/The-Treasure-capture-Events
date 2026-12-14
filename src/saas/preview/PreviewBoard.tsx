import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { Icon } from '../../components/Icon'
import { useTheme } from '../../lib/theme'
import { useTitle } from '../../lib/ui'
import { CRIMSON_BOARD, ShotcutLogo, ThemeSwitch, ToolTile, TOOL_ORDER, type Tone } from '@/saas/brand/index'
import { useOsStore } from '../os/store'
import { useStudioStore } from '../store'
import { GROUPS, type PreviewState } from './states'

/**
 * /studio/preview (docs/shotcut-design-plan.md 7.1): dev builds or VITE_PREVIEW=true, browser-only
 * backend. Every link first sets the demo data through the real store actions (./states.ts), then
 * opens the real screen. The Brand group is the only drawn part, and it draws the real components.
 */
const title = { en: 'Preview', ta: 'Preview' }
const TONES: Tone[] = ['white', 'black', 'crimson']
const TONE_BG: Record<Tone, string> = { white: '#ffffff', black: '#0a0a0a', crimson: CRIMSON_BOARD }

export default function PreviewBoard() {
  useTitle(title)
  const { dark } = useTheme()
  const navigate = useNavigate()
  const open = (s: PreviewState) => {
    s.run()
    navigate(s.to)
  }
  const accent = dark ? 'text-[#ec2a4e]' : 'text-[#c80e2d]'
  const card = dark ? 'border-[#1c1c1c] bg-[#111111]' : 'border-[#ececec] bg-white'
  const muted = dark ? 'text-[#9a9a9a]' : 'text-[#0a0a0a]/55'

  return (
    <div className={`min-h-[100svh] font-sans ${dark ? 'bg-[#070707] text-[#f2f2f2]' : 'bg-white text-[#0a0a0a]'}`}>
      <header className={`border-b ${dark ? 'border-[#181818]' : 'border-[#ececec]'}`}>
        <div className="mx-auto flex h-[68px] max-w-[1400px] items-center gap-4 px-5 sm:px-8">
          <ShotcutLogo variant="header" tone={dark ? 'black' : 'white'} />
          <ThemeSwitch className="ml-auto" />
        </div>
      </header>

      <main className="mx-auto max-w-[1400px] px-5 py-14 sm:px-8 lg:py-20">
        <Eyebrow className={accent}>PREVIEW BOARD</Eyebrow>
        <h1 className="mt-4 font-display text-[30px] font-normal leading-[1.15] tracking-[-0.01em] lg:text-[44px]">
          Every state, on the <em className={accent}>real screens.</em>
        </h1>
        <p className={`mt-4 max-w-[60ch] text-[15px] leading-relaxed ${muted}`}>
          Each link resets the demo data, sets the state with the app's own actions, then opens the page. Studio sign-in +91 90000 11111.
        </p>

        <Brand dark={dark} card={card} muted={muted} accent={accent} />

        {GROUPS.map(g => (
          <section key={g.key} aria-labelledby={`pv-${g.key}`} className="mt-14">
            <Eyebrow className={accent}>{g.title.toUpperCase()}</Eyebrow>
            <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3" id={`pv-${g.key}`}>
              {g.states.map(s => (
                <li key={s.label}>
                  <button
                    type="button"
                    onClick={() => open(s)}
                    className={`group flex min-h-[64px] w-full items-center gap-3 rounded-[20px] border px-5 py-4 text-left transition-[border-color] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] hover:border-[#c80e2d] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c80e2d] ${card}`}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] font-medium">{s.label}</span>
                      <span className={`mt-0.5 block truncate text-[12.5px] ${muted}`}>
                        {s.to}
                        {s.note ? ` · ${s.note}` : ''}
                      </span>
                    </span>
                    <Icon name="arrowRight" size={16} />
                  </button>
                </li>
              ))}
            </ul>
            {g.gaps && (
              <div className={`mt-4 rounded-[20px] border border-dashed px-5 py-4 ${dark ? 'border-[#2a2a2a]' : 'border-[#dcdcdc]'}`}>
                <p className={`text-[11px] font-medium tracking-[0.2em] ${muted}`}>NOT REACHABLE YET</p>
                <ul className="mt-2 space-y-1.5 text-[13.5px]">
                  {g.gaps.map(x => (
                    <li key={x.label}>
                      <span className="font-medium">{x.label}</span> <span className={muted}>· {x.why}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        ))}

        <section aria-label="Reset" className="mt-14">
          <Eyebrow className={accent}>RESET</Eyebrow>
          <button
            type="button"
            onClick={() => {
              useStudioStore.getState().resetStudioDemo()
              useOsStore.getState().resetOsDemo()
            }}
            className="mt-5 inline-flex h-11 items-center gap-2 rounded-full bg-[#c80e2d] px-5 text-[15px] font-medium text-white transition-colors duration-200 hover:bg-[#e0193f] active:bg-[#8e0a21]"
          >
            Reset demo
          </button>
        </section>
      </main>
    </div>
  )
}

function Eyebrow({ className = '', children }: { className?: string; children: ReactNode }) {
  return (
    <p className={`flex items-center gap-3 text-[11px] font-medium tracking-[0.3em] lg:text-[12px] ${className}`}>
      <span aria-hidden="true" className="h-px w-6 bg-current" />
      {children}
    </p>
  )
}

/** The only drawn group: the real logo and tile components in every colourway and state. */
function Brand({ dark, card, muted, accent }: { dark: boolean; card: string; muted: string; accent: string }) {
  const [replay, setReplay] = useState(0)
  return (
    <section aria-labelledby="pv-brand" className="mt-14">
      <Eyebrow className={accent}>BRAND</Eyebrow>
      <h2 id="pv-brand" className="sr-only">Brand</h2>

      <div className="mt-5 grid gap-3 lg:grid-cols-3">
        {TONES.map(t => (
          <div key={t} className={`overflow-hidden rounded-[20px] border ${card}`}>
            <div className="flex flex-col items-center gap-8 px-6 py-8" style={{ background: TONE_BG[t] }}>
              <ShotcutLogo variant="board" tone={t} className="w-full" />
              <ShotcutLogo variant="header" tone={t} />
              <ShotcutLogo variant="mark" tone={t} className="h-12 w-12" />
            </div>
            <p className={`border-t px-5 py-3 text-[12.5px] ${muted} ${dark ? 'border-[#1c1c1c]' : 'border-[#ececec]'}`}>{t} · board, header, mark</p>
          </div>
        ))}
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-2">
        <div className={`rounded-[20px] border px-6 py-7 ${card}`}>
          <p className={`text-[11px] font-medium tracking-[0.2em] ${muted}`}>TOOLS · NORMAL / ACTIVE</p>
          <div className="mt-5 flex flex-wrap gap-8">
            {TOOL_ORDER.map(k => (
              <div key={k} className="flex gap-4">
                <ToolTile tool={k} size={56} />
                <ToolTile tool={k} size={56} active />
              </div>
            ))}
          </div>
        </div>
        <div className={`rounded-[20px] border px-6 py-7 ${card}`}>
          <div className="flex items-center gap-3">
            <p className={`text-[11px] font-medium tracking-[0.2em] ${muted}`}>LOGO ENTRANCE</p>
            <button
              type="button"
              onClick={() => setReplay(n => n + 1)}
              className={`ml-auto inline-flex h-11 items-center rounded-full border px-4 text-[14px] transition-colors duration-200 hover:border-[#c80e2d] ${dark ? 'border-[#2a2a2a]' : 'border-[#dcdcdc]'}`}
            >
              Replay
            </button>
          </div>
          <ShotcutLogo key={replay} variant="board" animate tagline className="mt-4 w-full" />
        </div>
      </div>
    </section>
  )
}
