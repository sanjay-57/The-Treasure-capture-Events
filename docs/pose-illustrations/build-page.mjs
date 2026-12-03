// Builds docs/pose-illustrations/index.html: every pose in src/lib/poses.ts
// with its traced illustration (sketch/<id>.jpg), the how-to-pose steps as
// plain text in English and Tamil, and the reference photo credit.
//
//   node --experimental-strip-types docs/pose-illustrations/build-page.mjs

import { readFileSync, writeFileSync } from 'node:fs'
import { POSES, WHO, FAITHS } from '../../src/lib/poses.ts'

const here = new URL('./', import.meta.url)

const refs = new Map(
  readFileSync(new URL('refs.tsv', here), 'utf8')
    .trim()
    .split('\n')
    .map(line => {
      const [id, photo, author, slug, match] = line.split('\t')
      return [id, { photo, author, slug, approx: match === 'approx' }]
    }),
)

const GROUPS = [
  ['wed', 'Wedding', 'திருமணம்'],
  ['eng', 'Engagement', 'நிச்சயதார்த்தம்'],
  ['rec', 'Reception', 'வரவேற்பு'],
  ['pre', 'Pre-wedding', 'திருமணத்திற்கு முன்'],
  ['pub', 'Puberty ceremony', 'மஞ்சள் நீராட்டு விழா'],
  ['ear', 'Ear piercing', 'காது குத்து'],
  ['nam', 'Naming ceremony', 'பெயர் சூட்டு விழா'],
  ['bs', 'Baby shower', 'வளைகாப்பு'],
  ['baby', 'Baby shoot', 'குழந்தை புகைப்படம்'],
  ['bday', 'Birthday', 'பிறந்தநாள்'],
  ['out', 'Outdoor', 'வெளிப்புறம்'],
  ['model', 'Model shoot', 'மாடல் புகைப்படம்'],
  ['corp', 'Corporate', 'நிறுவன நிகழ்வு'],
]

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const bi = (b, tag = 'span') => `<${tag} lang="en">${esc(b.en)}</${tag}><${tag} lang="ta">${esc(b.ta)}</${tag}>`
const faithLabel = Object.fromEntries(FAITHS.map(f => [f.key, f.label]))

let missing = 0
function card(p) {
  const r = refs.get(p.id)
  if (!r) missing++
  const steps = p.steps
    .map(s => `<li><b>${bi(WHO[s.who])}</b> ${bi(s.text)}</li>`)
    .join('')
  return `<article class="card" id="${esc(p.id)}">
  <div class="frame"><img src="sketch/${esc(p.id)}.jpg" alt="${esc(p.title.en)}" loading="lazy" decoding="async"><img class="old" src="../../public/poses/${esc(p.id)}.svg" alt="" loading="lazy" decoding="async"></div>
  <div class="body">
    <h3>${bi(p.title)}</h3>
    ${p.faith ? `<p class="tag">${bi(faithLabel[p.faith])}</p>` : ''}
    <ol class="steps">${steps}</ol>
    ${p.props ? `<p class="props"><b><span lang="en">Keep ready:</span><span lang="ta">தயாராக வைக்கவும்:</span></b> ${bi(p.props)}</p>` : ''}
    ${r ? `<p class="credit">${r.approx ? '<span class="near">Near match</span> ' : ''}Reference: <a href="https://unsplash.com/photos/${esc(r.slug)}">${esc(r.author)}</a>, Unsplash</p>` : ''}
  </div>
</article>`
}

const sections = GROUPS.map(([prefix, en, ta]) => {
  const list = POSES.filter(p => p.id.split('-')[0] === prefix)
  if (!list.length) return ''
  return `<section id="g-${prefix}">
  <h2>${bi({ en, ta })} <span class="count">${list.length}</span></h2>
  <div class="grid">${list.map(card).join('\n')}</div>
</section>`
}).join('\n')

const nav = GROUPS.map(([prefix, en, ta]) => `<a href="#g-${prefix}">${bi({ en, ta })}</a>`).join('')
const approxCount = [...refs.values()].filter(r => r.approx).length

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Pose Guide Illustrations</title>
<style>
  :root { --bg:#f6f1e7; --card:#fffdf8; --ink:#221a16; --muted:#6f625a; --line:#e4d9c8; --accent:#b3123a; --chip:#efe6d6; }
  @media (prefers-color-scheme: dark) {
    :root { --bg:#171210; --card:#211a17; --ink:#f3e9dc; --muted:#a8998c; --line:#382d27; --accent:#ef6f8a; --chip:#2b221e; }
  }
  * { box-sizing: border-box; }
  html { scroll-behavior: smooth; scroll-padding-top: 120px; }
  @media (prefers-reduced-motion: reduce) { html { scroll-behavior: auto; } }
  body { margin: 0; background: var(--bg); color: var(--ink); font: 16px/1.55 system-ui, -apple-system, "Segoe UI", "Noto Sans Tamil", sans-serif; }
  body:not(.ta) [lang="ta"], body.ta [lang="en"] { display: none; }
  header.top { position: sticky; top: 0; z-index: 5; background: color-mix(in srgb, var(--bg) 92%, transparent); backdrop-filter: blur(8px); border-bottom: 1px solid var(--line); }
  .wrap { max-width: 1180px; margin: 0 auto; padding: 0 16px; }
  .bar { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; padding: 12px 0; }
  .bar h1 { margin: 0 auto 0 0; font-size: 20px; line-height: 1.2; }
  .toggle { display: inline-flex; padding: 3px; border: 1px solid var(--line); border-radius: 999px; background: var(--card); }
  .toggle button { height: 34px; padding: 0 14px; border: 0; border-radius: 999px; background: none; color: var(--muted); font: inherit; font-size: 14px; font-weight: 600; cursor: pointer; }
  .toggle button[aria-pressed="true"] { background: var(--ink); color: var(--bg); }
  nav.groups { display: flex; gap: 6px; overflow-x: auto; padding: 0 0 12px; scrollbar-width: none; }
  nav.groups a { flex: none; padding: 6px 12px; border-radius: 999px; background: var(--chip); color: var(--ink); font-size: 14px; text-decoration: none; }
  nav.groups a:hover { background: var(--line); }
  .lede { margin: 24px 0 8px; max-width: 70ch; color: var(--muted); }
  section { margin: 36px 0; }
  h2 { margin: 0 0 16px; font-size: 22px; }
  .count { font-size: 14px; font-weight: 500; color: var(--muted); }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(270px, 1fr)); gap: 20px; }
  .card { display: flex; flex-direction: column; overflow: hidden; border: 1px solid var(--line); border-radius: 18px; background: var(--card); }
  .frame { position: relative; aspect-ratio: 3 / 4; background: var(--line); }
  .frame img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; display: block; }
  .frame .old { opacity: 0; transition: opacity .2s ease; }
  body.show-old .frame .old { opacity: 1; }
  .body { padding: 14px 16px 16px; }
  h3 { margin: 0; font-size: 17px; line-height: 1.3; }
  .tag { display: inline-block; margin: 6px 0 0; padding: 2px 8px; border-radius: 6px; background: var(--chip); color: var(--muted); font-size: 12px; }
  .steps { margin: 10px 0 0; padding: 0; list-style: none; display: grid; gap: 8px; }
  .steps li { font-size: 14.5px; line-height: 1.5; }
  .steps b { display: block; font-size: 12px; font-weight: 650; letter-spacing: .02em; color: var(--accent); }
  .props { margin: 10px 0 0; font-size: 14px; color: var(--muted); }
  .props b { color: var(--ink); font-weight: 600; }
  .credit { margin: 12px 0 0; padding-top: 10px; border-top: 1px solid var(--line); font-size: 12px; color: var(--muted); }
  .credit a { color: inherit; }
  .near { padding: 1px 6px; border-radius: 4px; background: var(--chip); font-weight: 600; }
  footer { margin: 48px 0 64px; font-size: 13px; color: var(--muted); max-width: 75ch; }
  @media (prefers-reduced-motion: reduce) { .frame .old { transition: none; } }
</style>
</head>
<body>
<header class="top">
  <div class="wrap">
    <div class="bar">
      <h1><span lang="en">Pose guide</span><span lang="ta">போஸ் வழிகாட்டி</span></h1>
      <div class="toggle" role="group" aria-label="Language">
        <button type="button" data-lang="en" aria-pressed="true">English</button>
        <button type="button" data-lang="ta" aria-pressed="false">தமிழ்</button>
      </div>
      <div class="toggle" role="group" aria-label="Which picture to show">
        <button type="button" data-view="new" aria-pressed="true">Illustration</button>
        <button type="button" data-view="old" aria-pressed="false">Old card</button>
      </div>
    </div>
    <nav class="groups" aria-label="Events">${nav}</nav>
  </div>
</header>
<main class="wrap">
  <p class="lede"><span lang="en">${POSES.length} poses, each drawn from a real reference photo so heads and hands keep true proportions. The steps under each picture are what the client reads.</span><span lang="ta">${POSES.length} போஸ்கள். ஒவ்வொரு படத்தின் கீழும் உள்ள வழிமுறைகளை வாடிக்கையாளர் படிப்பார்.</span></p>
${sections}
  <footer>Reference photos are from Unsplash (Unsplash License: free to use and adapt), drawn as coloured pencil sketches with every face blurred. ${approxCount} poses marked "Near match" use the closest photo available; the studio's own shoot photos would fit those better.</footer>
</main>
<script>
  const set = (attr, val) => {
    document.querySelectorAll('[data-' + attr + ']').forEach(b => b.setAttribute('aria-pressed', String(b.dataset[attr] === val)))
  }
  document.querySelectorAll('[data-lang]').forEach(b => b.onclick = () => {
    document.body.classList.toggle('ta', b.dataset.lang === 'ta')
    document.documentElement.lang = b.dataset.lang
    set('lang', b.dataset.lang)
  })
  document.querySelectorAll('[data-view]').forEach(b => b.onclick = () => {
    document.body.classList.toggle('show-old', b.dataset.view === 'old')
    set('view', b.dataset.view)
  })
  document.querySelectorAll('img.old').forEach(img => img.onerror = () => img.remove())
</script>
</body>
</html>
`

writeFileSync(new URL('index.html', here), html)
console.log(`index.html: ${POSES.length} poses, ${missing} without a reference, ${approxCount} near matches`)
