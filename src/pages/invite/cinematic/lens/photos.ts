/*
 * The film's photographs. A couple's own photo is used exactly as supplied: fitted, never
 * stretched, never altered. Every other picture is a neutral still life painted here, with
 * no people and no faces: candlelight, rings, jasmine, drapery, an arch at dusk, petals,
 * a bouquet, warm bokeh. Nothing here contains text.
 */

export type Painter = (c: CanvasRenderingContext2D, w: number, h: number, rnd: () => number) => void

/** A small deterministic generator, so every guest sees the same pictures. */
export function seeded(seed: number) {
  let s = seed >>> 0 || 1
  return () => {
    s ^= s << 13
    s ^= s >>> 17
    s ^= s << 5
    return (s >>> 0) / 4294967296
  }
}

const glow = (c: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, alpha = 1) => {
  const g = c.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, color)
  g.addColorStop(1, "rgba(0,0,0,0)")
  c.globalAlpha = alpha
  c.fillStyle = g
  c.fillRect(x - r, y - r, r * 2, r * 2)
  c.globalAlpha = 1
}

const fill = (c: CanvasRenderingContext2D, w: number, h: number, stops: [number, string][], vertical = true) => {
  const g = vertical ? c.createLinearGradient(0, 0, 0, h) : c.createLinearGradient(0, 0, w, 0)
  for (const [o, col] of stops) g.addColorStop(o, col)
  c.fillStyle = g
  c.fillRect(0, 0, w, h)
}

/** Out-of-focus lights: soft discs with a slightly brighter rim, as a fast lens renders them. */
function bokeh(c: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, alpha: number) {
  c.save()
  c.globalCompositeOperation = "lighter"
  c.globalAlpha = alpha
  const g = c.createRadialGradient(x, y, r * 0.1, x, y, r)
  g.addColorStop(0, color)
  g.addColorStop(0.82, color)
  g.addColorStop(0.93, "rgba(255,255,255,0.9)")
  g.addColorStop(1, "rgba(0,0,0,0)")
  c.fillStyle = g
  c.beginPath()
  c.arc(x, y, r, 0, Math.PI * 2)
  c.fill()
  c.restore()
}

const candles: Painter = (c, w, h, rnd) => {
  fill(c, w, h, [[0, "#150d08"], [0.6, "#2a1a10"], [1, "#100a07"]])
  for (let i = 0; i < 26; i++) bokeh(c, rnd() * w, rnd() * h * 0.55, 8 + rnd() * 26, rnd() < 0.7 ? "rgba(255,190,110,0.5)" : "rgba(255,226,170,0.45)", 0.5)
  const xs = [0.3, 0.52, 0.72]
  xs.forEach((fx, i) => {
    const x = fx * w
    const top = h * (0.5 + i * 0.05 - (i === 1 ? 0.1 : 0))
    glow(c, x, top - h * 0.04, h * 0.42, "rgba(255,170,80,0.55)")
    const body = c.createLinearGradient(x - w * 0.05, 0, x + w * 0.05, 0)
    body.addColorStop(0, "#8c7660")
    body.addColorStop(0.45, "#f6e9d4")
    body.addColorStop(1, "#6b5642")
    c.fillStyle = body
    c.fillRect(x - w * 0.045, top, w * 0.09, h - top)
    c.fillStyle = "rgba(255,240,215,0.85)"
    c.beginPath()
    c.ellipse(x, top, w * 0.045, h * 0.012, 0, 0, Math.PI * 2)
    c.fill()
    glow(c, x, top - h * 0.055, h * 0.06, "rgba(255,250,235,1)")
    c.fillStyle = "rgba(255,236,190,0.95)"
    c.beginPath()
    c.ellipse(x, top - h * 0.05, w * 0.008, h * 0.035, 0, 0, Math.PI * 2)
    c.fill()
  })
}

const rings: Painter = (c, w, h, rnd) => {
  fill(c, w, h, [[0, "#2b2420"], [1, "#0f0c0b"]])
  glow(c, w * 0.5, h * 0.52, w * 0.55, "rgba(196,150,110,0.32)")
  for (let i = 0; i < 18; i++) bokeh(c, rnd() * w, rnd() * h * 0.35, 6 + rnd() * 18, "rgba(255,214,160,0.4)", 0.35)
  const ring = (x: number, y: number, r: number, tilt: number, tone: [string, string, string]) => {
    c.save()
    c.translate(x, y)
    c.scale(1, tilt)
    c.lineWidth = r * 0.2
    const g = c.createLinearGradient(-r, -r, r, r)
    g.addColorStop(0, tone[0])
    g.addColorStop(0.4, tone[1])
    g.addColorStop(0.55, "#fff6dc")
    g.addColorStop(0.7, tone[1])
    g.addColorStop(1, tone[2])
    c.strokeStyle = g
    c.beginPath()
    c.arc(0, 0, r, 0, Math.PI * 2)
    c.stroke()
    c.restore()
  }
  ring(w * 0.44, h * 0.56, h * 0.17, 0.42, ["#6e4a1e", "#d9a650", "#5a3a14"])
  ring(w * 0.58, h * 0.6, h * 0.14, 0.46, ["#6b6b6b", "#e4e2dc", "#4a4a4a"])
  glow(c, w * 0.6, h * 0.53, h * 0.03, "rgba(255,255,255,1)")
  glow(c, w * 0.42, h * 0.49, h * 0.025, "rgba(255,240,200,1)")
}

const jasmine: Painter = (c, w, h, rnd) => {
  fill(c, w, h, [[0, "#1b2a1f"], [1, "#0b130d"]])
  for (let s = 0; s < 7; s++) {
    const x0 = (s + 0.5) * (w / 7) + (rnd() - 0.5) * 30
    const sway = (rnd() - 0.5) * 40
    for (let y = -10; y < h + 10; y += 9 + rnd() * 5) {
      const x = x0 + Math.sin(y / 60 + s) * 10 + (sway * y) / h
      const r = 4 + rnd() * 4
      const blur = Math.abs(s - 3) > 2 ? 0.5 : 1
      c.globalAlpha = blur
      const g = c.createRadialGradient(x - r * 0.3, y - r * 0.3, 0, x, y, r)
      g.addColorStop(0, "#ffffff")
      g.addColorStop(0.6, "#efeadb")
      g.addColorStop(1, "rgba(180,190,170,0)")
      c.fillStyle = g
      c.beginPath()
      c.ellipse(x, y, r * 0.8, r, rnd() * 3, 0, Math.PI * 2)
      c.fill()
      if (rnd() < 0.15) {
        c.fillStyle = "#5c7a4c"
        c.beginPath()
        c.ellipse(x + 6, y + 3, 6, 2.2, rnd() * 3, 0, Math.PI * 2)
        c.fill()
      }
    }
  }
  c.globalAlpha = 1
  glow(c, w * 0.7, h * 0.2, w * 0.5, "rgba(255,220,170,0.18)")
}

const drapery: Painter = (c, w, h, rnd) => {
  fill(c, w, h, [[0, "#efe4d2"], [1, "#c9b496"]], false)
  const folds = 9
  for (let i = 0; i < w; i += 2) {
    const v = 0.5 + 0.5 * Math.sin((i / w) * Math.PI * folds + Math.sin(i / 90) * 1.4)
    c.fillStyle = `rgba(${90 + v * 160},${74 + v * 150},${58 + v * 130},0.55)`
    c.fillRect(i, 0, 2, h)
  }
  glow(c, w * 0.78, h * 0.2, w * 0.6, "rgba(255,244,222,0.55)")
  for (let i = 0; i < 6; i++) bokeh(c, w * (0.6 + rnd() * 0.4), h * rnd() * 0.5, 10 + rnd() * 20, "rgba(255,240,210,0.35)", 0.4)
}

const dusk: Painter = (c, w, h) => {
  fill(c, w, h, [[0, "#3c4a6b"], [0.45, "#c98a6a"], [0.62, "#f2c28a"], [1, "#2a1d18"]])
  glow(c, w * 0.5, h * 0.62, w * 0.45, "rgba(255,214,150,0.6)")
  c.fillStyle = "#1d1512"
  // A plain colonnade of rounded arches in silhouette: no particular building.
  const base = h * 0.66
  c.fillRect(0, base, w, h - base)
  const n = 5
  const aw = w / n
  for (let i = 0; i < n; i++) {
    const x = i * aw
    c.beginPath()
    c.moveTo(x, base)
    c.lineTo(x, h * 0.34)
    c.lineTo(x + aw, h * 0.34)
    c.lineTo(x + aw, base)
    c.lineTo(x + aw * 0.86, base)
    c.lineTo(x + aw * 0.86, h * 0.5)
    c.arc(x + aw / 2, h * 0.5, aw * 0.36, 0, Math.PI, true)
    c.lineTo(x + aw * 0.14, base)
    c.closePath()
    c.fill()
  }
  c.fillRect(0, h * 0.28, w, h * 0.07)
}

const petals: Painter = (c, w, h, rnd) => {
  fill(c, w, h, [[0, "#f5efe5"], [1, "#e4d8c4"]])
  for (let i = 0; i < 70; i++) {
    const x = rnd() * w
    const y = rnd() * h
    const r = 10 + rnd() * 22
    const hue = rnd()
    const col = hue < 0.45 ? "#b8323c" : hue < 0.7 ? "#e38c2d" : hue < 0.85 ? "#f2c0b4" : "#ffffff"
    c.save()
    c.translate(x, y)
    c.rotate(rnd() * Math.PI * 2)
    c.shadowColor = "rgba(60,40,30,0.25)"
    c.shadowBlur = 8
    c.shadowOffsetY = 4
    const g = c.createRadialGradient(-r * 0.2, -r * 0.2, 0, 0, 0, r)
    g.addColorStop(0, col)
    g.addColorStop(1, "rgba(0,0,0,0.15)")
    c.fillStyle = g
    c.beginPath()
    c.ellipse(0, 0, r, r * 0.62, 0, 0, Math.PI * 2)
    c.fill()
    c.restore()
  }
  glow(c, w * 0.25, h * 0.2, w * 0.5, "rgba(255,250,240,0.4)")
}

const bouquet: Painter = (c, w, h, rnd) => {
  fill(c, w, h, [[0, "#e9e2d6"], [1, "#b9a993"]])
  glow(c, w * 0.5, h * 0.45, w * 0.5, "rgba(255,250,240,0.6)")
  for (let i = 0; i < 26; i++) {
    const a = rnd() * Math.PI * 2
    const d = Math.sqrt(rnd()) * h * 0.3
    const x = w * 0.5 + Math.cos(a) * d * 1.2
    const y = h * 0.45 + Math.sin(a) * d
    const r = 26 + rnd() * 26
    const leaf = rnd() < 0.3
    c.save()
    c.translate(x, y)
    if (leaf) {
      c.rotate(a)
      c.fillStyle = rnd() < 0.5 ? "#6f8a68" : "#8aa486"
      c.beginPath()
      c.ellipse(r * 0.6, 0, r * 0.7, r * 0.22, 0, 0, Math.PI * 2)
      c.fill()
    } else {
      const tone = rnd() < 0.5 ? ["#fffaf3", "#e6d7c7"] : ["#f3d1c6", "#c98d84"]
      for (let k = 0; k < 7; k++) {
        const g = c.createRadialGradient(0, 0, r * 0.1, 0, 0, r * (1 - k * 0.11))
        g.addColorStop(0, tone[0])
        g.addColorStop(1, tone[1])
        c.fillStyle = g
        c.beginPath()
        c.arc(Math.cos(k) * 3, Math.sin(k) * 3, r * (1 - k * 0.12), 0, Math.PI * 2)
        c.fill()
      }
    }
    c.restore()
  }
}

const lights: Painter = (c, w, h, rnd) => {
  fill(c, w, h, [[0, "#120d0a"], [1, "#241812"]])
  for (let i = 0; i < 60; i++) {
    const r = 8 + rnd() * 40
    bokeh(c, rnd() * w, rnd() * h, r, rnd() < 0.8 ? "rgba(255,196,120,0.55)" : "rgba(255,236,200,0.5)", 0.25 + rnd() * 0.35)
  }
}

/** Neutral pictures, in the order they are handed out. */
export const PAINTERS: readonly Painter[] = [candles, rings, jasmine, dusk, drapery, petals, bouquet, lights]

/** Film-like finish: a gentle warm grade, vignette and fine grain. Mutates the canvas. */
export function finish(c: CanvasRenderingContext2D, w: number, h: number, rnd: () => number, grain = 10) {
  const g = c.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.hypot(w, h) * 0.6)
  g.addColorStop(0, "rgba(0,0,0,0)")
  g.addColorStop(1, "rgba(10,6,4,0.45)")
  c.fillStyle = g
  c.fillRect(0, 0, w, h)
  const img = c.getImageData(0, 0, w, h)
  const d = img.data
  for (let i = 0; i < d.length; i += 4) {
    const n = (rnd() - 0.5) * grain
    d[i] = Math.min(255, Math.max(0, d[i] * 1.02 + n + 2))
    d[i + 1] = Math.min(255, Math.max(0, d[i + 1] + n))
    d[i + 2] = Math.min(255, Math.max(0, d[i + 2] * 0.97 + n))
  }
  c.putImageData(img, 0, 0)
}

/** A painted picture on its own canvas. */
export function paint(index: number, w: number, h: number) {
  const canvas = document.createElement("canvas")
  canvas.width = w
  canvas.height = h
  const c = canvas.getContext("2d")!
  const rnd = seeded(7919 * (index + 1))
  PAINTERS[index % PAINTERS.length](c, w, h, rnd)
  finish(c, w, h, rnd)
  return canvas
}

/** Any drawable image source with its natural size. */
export type Picture = HTMLCanvasElement | HTMLImageElement
export const sizeOf = (p: Picture) => (p instanceof HTMLImageElement ? { w: p.naturalWidth || 1, h: p.naturalHeight || 1 } : { w: p.width, h: p.height })

/** Draws a picture to cover a box (cropping, never stretching), centred. */
export function drawCover(c: CanvasRenderingContext2D, p: Picture, x: number, y: number, w: number, h: number) {
  const s = sizeOf(p)
  const k = Math.max(w / s.w, h / s.h)
  const sw = w / k
  const sh = h / k
  c.drawImage(p, (s.w - sw) / 2, (s.h - sh) / 2, sw, sh, x, y, w, h)
}

/** Draws a picture to fit inside a box (whole, never cropped), centred. Returns the drawn box. */
export function drawContain(c: CanvasRenderingContext2D, p: Picture, x: number, y: number, w: number, h: number) {
  const s = sizeOf(p)
  const k = Math.min(w / s.w, h / s.h)
  const dw = s.w * k
  const dh = s.h * k
  const dx = x + (w - dw) / 2
  const dy = y + (h - dh) / 2
  c.drawImage(p, dx, dy, dw, dh)
  return { x: dx, y: dy, w: dw, h: dh }
}

/** Loads the couple's photos. Failures are skipped, so a broken link simply means a neutral picture. */
export function loadPhotos(urls: readonly string[]): Promise<HTMLImageElement[]> {
  return Promise.all(
    urls.map(
      url =>
        new Promise<HTMLImageElement | null>(resolve => {
          const img = new Image()
          if (url.startsWith("http")) img.crossOrigin = "anonymous"
          img.decoding = "async"
          img.onload = () => resolve(img)
          img.onerror = () => resolve(null)
          img.src = url
        }),
    ),
  ).then(list => list.filter((x): x is HTMLImageElement => !!x))
}
