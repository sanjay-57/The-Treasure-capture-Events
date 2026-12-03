import { COLOR, CHOSEN_FRAME, REVEAL_FROM, ease, autofocus, fStop, frameCounter } from "./story"

/*
 * The viewfinder drawn over the pinned scene: corner brackets, rule-of-thirds lines, the
 * exposure readout, and an autofocus box that hunts, then locks onto the couple's names.
 * Every value is a pure function of story time and is written straight to the DOM, so
 * scrolling back rewinds it exactly. It is decoration: nothing here carries information
 * that is not also on the page, and the whole layer is hidden from assistive technology.
 */

const line = "absolute bg-white/90"
const corner = (pos: string, edges: string) => (
  <span aria-hidden="true" className={`absolute h-[26px] w-[26px] ${pos} ${edges}`} style={{ borderColor: "#fff" }} />
)

export function Hud() {
  return (
    <div data-hud="root" aria-hidden="true" className="pointer-events-none absolute inset-0 z-20 select-none text-white" style={{ opacity: 0, filter: "drop-shadow(0 0 2px rgba(0,0,0,0.75))" }}>
      <div data-hud="thirds" className="absolute inset-0">
        <span className={`${line} inset-y-0 left-1/3 w-px opacity-25`} />
        <span className={`${line} inset-y-0 left-2/3 w-px opacity-25`} />
        <span className={`${line} inset-x-0 top-1/3 h-px opacity-25`} />
        <span className={`${line} inset-x-0 top-2/3 h-px opacity-25`} />
      </div>
      <div data-hud="corners" className="absolute inset-[14px]">
        {corner("left-0 top-0", "border-l-[1.5px] border-t-[1.5px]")}
        {corner("right-0 top-0", "border-r-[1.5px] border-t-[1.5px]")}
        {corner("bottom-0 left-0", "border-b-[1.5px] border-l-[1.5px]")}
        {corner("bottom-0 right-0", "border-b-[1.5px] border-r-[1.5px]")}
      </div>
      {/* The autofocus box */}
      <div data-hud="af" className="absolute" style={{ left: 0, top: 0, width: 0, height: 0 }}>
        {(["left-0 top-0 border-l-2 border-t-2", "right-0 top-0 border-r-2 border-t-2", "bottom-0 left-0 border-b-2 border-l-2", "bottom-0 right-0 border-b-2 border-r-2"] as const).map(c => (
          <span key={c} data-hud="af-corner" className={`absolute h-3.5 w-3.5 ${c}`} style={{ borderColor: "#fff" }} />
        ))}
        <span data-hud="af-label" className="absolute -top-[22px] left-0 rounded bg-[#9b111e] px-1.5 py-px text-[10px] font-semibold tracking-[0.08em] text-white opacity-0">AF-S</span>
      </div>
      {/* The exposure readout */}
      <div data-hud="bar" className="absolute inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+16px)] flex justify-center px-3">
        <div className="flex max-w-full items-center gap-x-3 gap-y-1 rounded-full px-4 py-1.5 font-mono text-[11px] tracking-[0.04em] sm:text-[12px]" style={{ background: "rgba(10,10,11,0.66)", backdropFilter: "blur(6px)" }}>
          <span>1/250</span>
          <span data-hud="f" style={{ color: COLOR.goldBright }}>f/22</span>
          <span>ISO 100</span>
          <span className="relative hidden h-[7px] w-[54px] sm:block" style={{ background: "linear-gradient(90deg, rgba(255,255,255,0.35) 1px, transparent 1px) 0 0 / 9px 100%" }}>
            <span data-hud="ev" className="absolute -top-[3px] h-[13px] w-[2px]" style={{ left: "50%", background: COLOR.rubyBright }} />
          </span>
          <span data-hud="count">01/24</span>
        </div>
      </div>
    </div>
  )
}

export interface HudContext {
  /** The couple's names, in coordinates of the pinned stage. Null until the page has laid out. */
  names: () => { x: number; y: number; width: number; height: number } | null
  width: number
  height: number
}

/** Binds a HUD element once and returns the function that poses it for story time `t`. */
export function createHud(root: HTMLElement) {
  const q = <T extends HTMLElement>(k: string) => root.querySelector<T>(`[data-hud="${k}"]`)!
  const af = q("af")
  const corners = [...root.querySelectorAll<HTMLElement>('[data-hud="af-corner"]')]
  const label = q("af-label")
  const f = q("f")
  const count = q("count")
  const ev = q("ev")
  const thirds = q("thirds")
  const frame = q("corners")
  const bar = q("bar")
  let last = ""
  return (t: number, ctx: HudContext) => {
    // On screen from just after the title has lifted, and gone as the real letter takes over.
    const on = ease(t, 0.6, 1.5) * (1 - ease(t, REVEAL_FROM - 0.3, REVEAL_FROM + 0.4))
    root.style.opacity = String(on)
    const lock = autofocus(t)
    thirds.style.opacity = String(1 - ease(t, 19.2, 20))
    frame.style.opacity = String(1 - 0.4 * lock)
    bar.style.opacity = String(1 - ease(t, 20, 20.5))
    const key = `${fStop(t)}|${frameCounter(t)}`
    if (key !== last) {
      last = key
      f.textContent = `f/${fStop(t)}`
      count.textContent = `${String(frameCounter(t)).padStart(2, "0")}/24`
    }
    count.style.color = frameCounter(t) === CHOSEN_FRAME ? COLOR.rubyBright : "#fff"
    // The exposure needle drifts a little as the light changes, and settles at zero when focus is locked.
    ev.style.left = `${50 + (1 - lock) * Math.sin(t * 0.9) * 28}%`
    if (on <= 0.001) return
    // The autofocus box hunts about the middle, then closes on the names.
    const hunt = Math.min(ctx.width, ctx.height) * 0.2 * (1 + 0.28 * Math.sin(t * 1.4) * (1 - lock))
    const hx = ctx.width / 2 - hunt / 2 + Math.sin(t * 0.7) * 18 * (1 - lock)
    const hy = ctx.height / 2 - hunt / 2 + Math.cos(t * 0.9) * 12 * (1 - lock)
    const n = lock > 0 ? ctx.names() : null
    const pad = 10
    const tx = n ? n.x - pad : hx
    const ty = n ? n.y - pad : hy
    const tw = n ? n.width + pad * 2 : hunt
    const th = n ? n.height + pad * 2 : hunt
    const e = n ? lock : 0
    af.style.left = `${hx + (tx - hx) * e}px`
    af.style.top = `${hy + (ty - hy) * e}px`
    af.style.width = `${hunt + (tw - hunt) * e}px`
    af.style.height = `${hunt + (th - hunt) * e}px`
    const col = lock > 0.6 ? COLOR.rubyBright : "#fff"
    for (const c of corners) c.style.borderColor = col
    label.style.opacity = String(ease(lock, 0.6, 1))
  }
}
