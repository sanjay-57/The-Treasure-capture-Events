// Turns the AI pose pictures (saved from the Gemini app, or made by scripts/pose-ai.mjs)
// into the site's pose photos: finds Gemini's sparkle mark near the bottom-right corner,
// patches it with the best-matching texture nearby, and writes public/poses/photos/<id>.webp
// at 900x1200. A corner crop of each goes to the check folder to eyeball the patch.
// Name each picture <pose id>.png (the Gemini app's <id>.png.png is fine too).
// Then list the new ids in POSE_PHOTOS in src/lib/poses.ts.
//
//   node scripts/pose-photos.mjs [source folder] [check folder]
//     defaults: ../pose-photos and ../pose-photos/check
//
// Uses Chrome through playwright-core, which is not a project dependency:
//   npm i --no-save playwright-core
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const { chromium } = await import('playwright-core').catch(() => {
  console.error('playwright-core is missing: run  npm i --no-save playwright-core')
  process.exit(1)
})
const root = fileURLToPath(new URL('../', import.meta.url))
const src = path.resolve(process.argv[2] ?? path.join(root, '..', 'pose-photos'))
const check = path.resolve(process.argv[3] ?? path.join(src, 'check'))
const out = path.join(root, 'public/poses/photos')
fs.mkdirSync(out, { recursive: true }); fs.mkdirSync(check, { recursive: true })
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' })
const page = await browser.newPage()
for (const f of fs.readdirSync(src).filter(f => /\.(png|jpe?g|webp)$/i.test(f)).sort()) {
  const id = f.replace(/(\.(png|jpe?g|webp))+$/i, '')
  const res = await page.evaluate(async src => {
    const img = new Image(); img.src = src; await img.decode()
    const W = img.width, H = img.height
    const c = document.createElement('canvas'); c.width = W; c.height = H
    const x = c.getContext('2d'); x.drawImage(img, 0, 0)
    // Search the corner for a small bright blob brighter than its ring.
    const R0 = 260, ox = W - R0, oy = H - R0
    const d = x.getImageData(ox, oy, R0, R0).data
    const L = new Float32Array(R0 * R0)
    for (let i = 0; i < R0 * R0; i++) L[i] = 0.3 * d[i * 4] + 0.59 * d[i * 4 + 1] + 0.11 * d[i * 4 + 2]
    const ri = Math.round(W * 0.007), ro = Math.round(W * 0.02)
    const mean = (cx, cy, a, b) => { let s = 0, n = 0; for (let yy = -b; yy <= b; yy += 2) for (let xx = -b; xx <= b; xx += 2) { const r = Math.hypot(xx, yy); if (r < a || r > b) continue; s += L[(cy + yy) * R0 + cx + xx]; n++ } return s / n }
    let best = -1e9, bx = 0, by = 0
    const e = W > 1500 ? 121 : W < 900 ? 128 : 0
    if (!e) best = 0
    else for (let cy = R0 - e - 20; cy <= R0 - e + 20; cy += 1) for (let cx = R0 - e - 20; cx <= R0 - e + 20; cx += 1) {
      const v = mean(cx, cy, 0, ri) - mean(cx, cy, ri * 2.2, ro)
      if (v > best) { best = v; bx = cx; by = cy }
    }
    const cx = ox + bx, cy = oy + by
    const found = best > 6
    if (found) {
      const r = W < 900 ? 36 : Math.round(W * 0.022 + 8)
      const t = document.createElement('canvas'); t.width = t.height = 2 * r
      const tx = t.getContext('2d')
      // Try several source spots; keep the one whose ring best matches the ring round the mark.
      const ring = (sx, sy) => x.getImageData(sx - r, sy - r, 2 * r, 2 * r).data
      const target = ring(cx, cy)
      let pick = null, low = 1e9
      for (const [dx, dy] of [[-2.4, 0], [0, -2.4], [-1.7, -1.7], [-3.4, 0], [0, -3.4], [-2.6, -2.6], [1.7, -1.7], [1.9, 0], [0, 1.9], [1.5, 1.2]]) {
        const sx = Math.round(cx + dx * r), sy = Math.round(cy + dy * r)
        if (sx - r < 0 || sy - r < 0 || sx + r > W || sy + r > H) continue
        const p = ring(sx, sy); let diff = 0, n = 0
        for (let yy = 0; yy < 2 * r; yy++) for (let xx = 0; xx < 2 * r; xx++) {
          const q = Math.hypot(xx - r, yy - r) / r; if (q < 0.65 || q > 1) continue
          const i = (yy * 2 * r + xx) * 4; diff += Math.abs(p[i] - target[i]) + Math.abs(p[i + 1] - target[i + 1]) + Math.abs(p[i + 2] - target[i + 2]); n++
        }
        if (diff / n < low) { low = diff / n; pick = [sx, sy] }
      }
      tx.drawImage(c, pick[0] - r, pick[1] - r, 2 * r, 2 * r, 0, 0, 2 * r, 2 * r)
      tx.globalCompositeOperation = 'destination-in'
      const g = tx.createRadialGradient(r, r, 0, r, r, r); g.addColorStop(0, '#000'); g.addColorStop(0.65, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)')
      tx.fillStyle = g; tx.fillRect(0, 0, 2 * r, 2 * r)
      x.drawImage(t, cx - r, cy - r)
    }
    const o = document.createElement('canvas'); o.width = 900; o.height = 1200
    o.getContext('2d').drawImage(c, 0, 0, 900, 1200)
    const k = document.createElement('canvas'); k.width = k.height = 240
    k.getContext('2d').drawImage(c, W - 240, H - 240, 240, 240, 0, 0, 240, 240)
    return { found, score: Math.round(best), at: [W - cx, H - cy], W, webp: o.toDataURL('image/webp', 0.8), corner: k.toDataURL('image/jpeg', 0.85) }
  }, 'data:image/' + (/\.jpe?g$/i.test(f) ? 'jpeg' : /\.webp$/i.test(f) ? 'webp' : 'png') + ';base64,' + fs.readFileSync(path.join(src, f)).toString('base64'))
  const buf = Buffer.from(res.webp.split(',')[1], 'base64')
  fs.writeFileSync(path.join(out, id + '.webp'), buf)
  fs.writeFileSync(path.join(check, id + '.jpg'), Buffer.from(res.corner.split(',')[1], 'base64'))
  console.log(id.padEnd(14), res.W, res.found ? `mark at -${res.at.join(',-')} (score ${res.score})` : `no mark (score ${res.score})`, (buf.length / 1024).toFixed(0) + ' KB')
}
await browser.close()
