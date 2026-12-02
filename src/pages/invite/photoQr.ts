import QRCode from 'qrcode'

/*
 * Photo QR: the couple's picture woven into a QR code that still scans.
 *
 * Each module of the code is drawn as a 3 × 3 block. Its centre dot carries the
 * code's own black or white; the eight dots round it carry the photo, pushed
 * dark or light by error-diffusion dithering so the picture shows through. The
 * finder squares, timing and format bits are drawn solid, and the code uses the
 * highest error correction that fits the link, so the photo's dots read as
 * damage the scanner can repair. The photo stays on the device; only the PNG
 * leaves it.
 */

export type PhotoQrKind = 'card' | 'stamp'

interface Grid { n: number; dark: (x: number, y: number) => boolean; fixed: (x: number, y: number) => boolean; level: 'H' | 'Q' | 'M' }

/** The QR grid at the strongest error correction the text fits in. */
export function photoQrGrid(text: string): Grid {
  for (const level of ['H', 'Q', 'M'] as const) {
    try {
      const { modules } = QRCode.create(text, { errorCorrectionLevel: level })
      const m = modules as unknown as { size: number; get: (r: number, c: number) => number; isReserved: (r: number, c: number) => boolean }
      return { n: m.size, dark: (x, y) => !!m.get(y, x), fixed: (x, y) => !!m.isReserved(y, x), level }
    } catch { /* too long for this level; try the next */ }
  }
  throw new Error('link too long for a QR code')
}

export function loadPhoto(file: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => { URL.revokeObjectURL(url); resolve(img) }
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('not an image')) }
    img.src = url
  })
}

const mix = (a: number, b: number, k: number) => Math.round(a + (b - a) * k)

/** Draws the photo QR (quiet zone included) onto a square canvas `px` wide. */
export function drawPhotoQr(img: HTMLImageElement, text: string, px: number): HTMLCanvasElement {
  const g = photoQrGrid(text)
  const quiet = 4
  const total = g.n + quiet * 2
  const sub = g.n * 3

  // The photo, centre-cropped to a square, one pixel per dot.
  const src = document.createElement('canvas')
  src.width = src.height = sub
  const sg = src.getContext('2d', { willReadFrequently: true })!
  const side = Math.min(img.naturalWidth, img.naturalHeight)
  sg.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, sub, sub)
  const rgb = sg.getImageData(0, 0, sub, sub).data

  // Floyd–Steinberg on brightness decides which dots go dark.
  const lum = new Float32Array(sub * sub)
  for (let i = 0; i < sub * sub; i++) lum[i] = (0.2126 * rgb[i * 4] + 0.7152 * rgb[i * 4 + 1] + 0.0722 * rgb[i * 4 + 2]) / 255
  const darkDot = new Uint8Array(sub * sub)
  for (let y = 0; y < sub; y++) {
    for (let x = 0; x < sub; x++) {
      const i = y * sub + x
      const v = lum[i]
      const on = v < 0.5 ? 1 : 0
      darkDot[i] = on
      const e = v - (on ? 0 : 1)
      if (x + 1 < sub) lum[i + 1] += (e * 7) / 16
      if (y + 1 < sub) {
        if (x > 0) lum[i + sub - 1] += (e * 3) / 16
        lum[i + sub] += (e * 5) / 16
        if (x + 1 < sub) lum[i + sub + 1] += e / 16
      }
    }
  }

  const out = document.createElement('canvas')
  out.width = out.height = px
  const o = out.getContext('2d')!
  const cell = px / total
  const dot = cell / 3
  o.fillStyle = '#ffffff'
  o.fillRect(0, 0, px, px)
  for (let my = 0; my < g.n; my++) {
    for (let mx = 0; mx < g.n; mx++) {
      const x0 = (mx + quiet) * cell
      const y0 = (my + quiet) * cell
      if (g.fixed(mx, my)) {
        if (g.dark(mx, my)) { o.fillStyle = '#111111'; o.fillRect(x0, y0, cell + 0.5, cell + 0.5) }
        continue
      }
      for (let sy = 0; sy < 3; sy++) {
        for (let sx = 0; sx < 3; sx++) {
          if (sx === 1 && sy === 1) {
            o.fillStyle = g.dark(mx, my) ? '#111111' : '#ffffff'
          } else {
            // The photo's own colour, taken well dark or well light so the dots read.
            const i = (my * 3 + sy) * sub + mx * 3 + sx
            const [r, gg, b] = [rgb[i * 4], rgb[i * 4 + 1], rgb[i * 4 + 2]]
            o.fillStyle = darkDot[i] ? `rgb(${mix(r, 0, 0.6)},${mix(gg, 0, 0.6)},${mix(b, 0, 0.6)})` : `rgb(${mix(r, 255, 0.72)},${mix(gg, 255, 0.72)},${mix(b, 255, 0.72)})`
          }
          o.fillRect(x0 + sx * dot, y0 + sy * dot, dot + 0.5, dot + 0.5)
        }
      }
    }
  }
  return out
}

const toBlob = (c: HTMLCanvasElement) => new Promise<Blob>((res, rej) => c.toBlob(b => (b ? res(b) : rej(new Error('empty image'))), 'image/png'))

/**
 * The finished PNG. `card`: the code on cream paper with the names above and a
 * line under it, for printing on the invitation. `stamp`: the code inside a
 * perforated postage-stamp edge, for stickers and favours.
 */
export async function photoQrImage(img: HTMLImageElement, text: string, kind: PhotoQrKind, o: { names: string; line: string; accent: string; font: string }): Promise<Blob> {
  const W = 1200
  const c = document.createElement('canvas')
  const g = c.getContext('2d')!
  if (kind === 'stamp') {
    c.width = c.height = W
    const r = 26
    const step = (W - 2 * r) / Math.round((W - 2 * r) / (r * 2.6))
    g.fillStyle = '#ffffff'
    g.fillRect(0, 0, W, W)
    // Perforations: half-circles bitten out of every edge.
    g.globalCompositeOperation = 'destination-out'
    for (let t = r; t <= W - r + 0.1; t += step) {
      for (const [x, y] of [[t, 0], [t, W], [0, t], [W, t]]) { g.beginPath(); g.arc(x, y, r * 0.62, 0, Math.PI * 2); g.fill() }
    }
    g.globalCompositeOperation = 'source-over'
    g.strokeStyle = o.accent
    g.lineWidth = 6
    g.strokeRect(70, 70, W - 140, W - 140)
    g.drawImage(drawPhotoQr(img, text, W - 220), 110, 110)
    return toBlob(c)
  }
  c.width = W
  c.height = 1600
  g.fillStyle = '#fbf6ec'
  g.fillRect(0, 0, W, c.height)
  g.strokeStyle = o.accent
  g.lineWidth = 4
  g.strokeRect(40, 40, W - 80, c.height - 80)
  g.textAlign = 'center'
  g.fillStyle = o.accent
  g.font = `400 92px ${o.font}, serif`
  g.fillText(o.names, W / 2, 210, W - 160)
  const q = 900
  g.drawImage(drawPhotoQr(img, text, q), (W - q) / 2, 300)
  g.fillStyle = '#3a2a1a'
  g.font = `500 44px ${o.font}, serif`
  g.fillText(o.line, W / 2, 300 + q + 110, W - 160)
  return toBlob(c)
}
