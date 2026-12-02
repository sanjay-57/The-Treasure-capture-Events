// Restyles the pose cards in public/poses/*.svg as flat, grainy pop-art prints:
// a warm cream ground, one big flat disc and a floor band in the card's event
// colours, the soft glows and shading taken out, the main colours made bolder,
// and a paper grain over everything. Figures and scenes keep their drawing
// (still faceless). Runs once per file: a marker comment makes it skip cards
// it has already done. The originals are in git (before 2 Dec 2026).
//
//   node scripts/pose-popart.mjs

import { readFileSync, readdirSync, writeFileSync } from 'node:fs'

const DIR = new URL('../public/poses/', import.meta.url)
const MARK = '<!-- popart v1 -->'

const CREAM = '#f3e6cc'

// [disc, floor] per event prefix of the pose id.
const SCHEME = {
  wed: ['#f2b33d', '#2f7f6f'],
  eng: ['#f29b8f', '#34558c'],
  rec: ['#4a78bd', '#f2b33d'],
  pre: ['#ef7d4d', '#2f7f6f'],
  nam: ['#8cc7b5', '#f29b8f'],
  baby: ['#8cc7b5', '#f2b33d'],
  bs: ['#f6c945', '#e46f63'],
  bday: ['#f6c945', '#e8553f'],
  ear: ['#f29b8f', '#2f7f6f'],
  pub: ['#f6c945', '#b3123a'],
  corp: ['#4a78bd', '#243049'],
  model: ['#e8553f', '#1d1512'],
  out: ['#8cc7b5', '#34558c'],
}

// Softer colours of the old cards → bolder flat ones.
const PUNCH = {
  '#d4a23f': '#e8a524',
  '#6ea47a': '#2f8f6b',
  '#3e7a4a': '#2a7a55',
  '#2f7d4a': '#2a7a55',
  '#e9a7b4': '#f0899a',
  '#e7a4b2': '#f0899a',
  '#f6dfe3': '#f8cdd2',
  '#f2a33a': '#f39424',
  '#e0707a': '#e6505e',
  '#92ba8e': '#3f9a6e',
}

// The disc sits a little left or right of centre, so the set does not look stamped.
const hash = s => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7)

const GRAIN = '<filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="4" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 .2  0 0 0 0 .14  0 0 0 0 .1  2.2 0 0 0 -.9"/></filter>'

function restyle(id, svg) {
  const [disc, floor] = SCHEME[id.split('-')[0]] ?? SCHEME.wed
  const h = hash(id)
  const cx = 150 + ((h % 3) - 1) * 26
  const cy = 150 + (h % 5) * 6
  let s = svg

  // Flat ground: cream, a big disc, a floor band.
  s = s.replace('<rect width="300" height="400" fill="url(#bg)"/>',
    `<rect width="300" height="400" fill="${CREAM}"/><circle cx="${cx}" cy="${cy}" r="${118 + (h % 4) * 6}" fill="${disc}"/><rect y="344" width="300" height="56" fill="${floor}"/>`)

  // Soft lamp glows and cheek blush go; flat prints have neither.
  s = s.replace(/<circle [^>]*fill="#ffe7a8" opacity="\.18"\/>/g, '')
  s = s.replace(/<circle [^>]*fill="#e0707a" opacity="\.22"\/>/g, '')
  // Faint shading overlays go too.
  s = s.replace(/<path [^>]*fill="#000" opacity="\.05"\/>/g, '')
  // Ground shadows become one hard shadow on the floor band.
  s = s.replace(/(<ellipse [^>]*)fill="#[0-9a-f]{6}" opacity="\.55"/g, '$1fill="#000" opacity=".22"')

  for (const [from, to] of Object.entries(PUNCH)) s = s.replaceAll(from, to)

  // Paper grain over the whole print.
  s = s.replace('</defs>', `${GRAIN}</defs>`)
  s = s.replace(/<\/g><\/svg>\s*$/, `<rect width="300" height="400" filter="url(#grain)" opacity=".5"/></g></svg>`)
  return `${s.trimEnd()}${MARK}\n`
}

let done = 0
for (const f of readdirSync(DIR).filter(f => f.endsWith('.svg'))) {
  const url = new URL(f, DIR)
  const svg = readFileSync(url, 'utf8')
  if (svg.includes(MARK)) continue
  if (!svg.includes('fill="url(#bg)"') || !/<\/g><\/svg>\s*$/.test(svg)) {
    console.warn(`skipped ${f}: not the expected card layout`)
    continue
  }
  writeFileSync(url, restyle(f.replace(/\.svg$/, ''), svg))
  done++
}
console.log(`restyled ${done} cards`)
