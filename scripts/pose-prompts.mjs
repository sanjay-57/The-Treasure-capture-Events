// Writes a page of copy-ready prompts for making the AI pose photos by hand in the
// Gemini app (gemini.google.com), free, instead of through the paid API.
//
//   node scripts/pose-prompts.mjs [output folder]     default: ../pose-photos
//
// Save each picture into that folder under the pose id the page shows (e.g. wed-thaali.png).

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { POSES, STYLE } from './pose-ai.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const outDir = path.resolve(process.argv[2] ?? path.join(root, '..', 'pose-photos'))
const src = readFileSync(path.join(root, 'src/lib/poses.ts'), 'utf8')
const title = id => src.match(new RegExp(`id: '${id}'[^\\n]*\\n\\s*title: bi\\('([^']*)'`))?.[1] ?? id

const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const ids = Object.keys(POSES)
const groups = [
  ['Wedding poses', ids.filter(id => id.startsWith('wed-'))],
  ['Couple poses', ids.filter(id => !id.startsWith('wed-'))],
]
let n = 0
const card = id => {
  n++
  const prompt = `Create a photo: ${POSES[id]} ${STYLE}`
  return `<article data-id="${id}">
  <header><span class="num">${n}</span><h3>${esc(title(id))}</h3><label class="done"><input type="checkbox"> Saved</label></header>
  <p class="prompt">${esc(prompt)}</p>
  <div class="row"><button data-copy="${esc(prompt)}">Copy prompt</button><span class="save">Save as <code>${id}.png</code></span><button class="ghost" data-copy="${id}">Copy file name</button></div>
</article>`
}

const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Pose photo prompts</title>
<style>
  body{font:15px/1.5 system-ui,sans-serif;margin:0;background:#faf6f1;color:#2a1a1a}
  main{max-width:860px;margin:0 auto;padding:28px 20px 80px}
  h1{font-size:26px;margin:0 0 6px} h2{margin:36px 0 12px;font-size:19px;color:#8b1e3f}
  ol.how{background:#fff;border:1px solid #eadfd3;border-radius:12px;padding:14px 18px 14px 36px}
  ol.how li{margin:4px 0}
  .bar{position:sticky;top:0;background:#faf6f1;padding:10px 0;border-bottom:1px solid #eadfd3;font-weight:600;z-index:1}
  article{background:#fff;border:1px solid #eadfd3;border-radius:12px;padding:14px 16px;margin:12px 0}
  article.is-done{opacity:.55}
  article header{display:flex;align-items:center;gap:10px}
  .num{background:#8b1e3f;color:#fff;border-radius:999px;min-width:28px;height:28px;display:grid;place-items:center;font-size:13px}
  h3{margin:0;font-size:16px;flex:1} .done{font-size:13px;white-space:nowrap}
  .prompt{background:#f6f0e8;border-radius:8px;padding:10px 12px;margin:10px 0;font-size:14px}
  .row{display:flex;flex-wrap:wrap;gap:10px;align-items:center}
  button{border:0;border-radius:999px;padding:7px 14px;background:#8b1e3f;color:#fff;font:inherit;font-size:14px;cursor:pointer}
  button.ghost{background:#fff;color:#8b1e3f;border:1px solid #8b1e3f}
  button.ok{background:#2f7f6f;border-color:#2f7f6f;color:#fff}
  code{background:#f6f0e8;padding:1px 6px;border-radius:5px}
</style></head><body><main>
<h1>Pose photo prompts</h1>
<p>${ids.length} prompts for the wedding and couple pose pictures, to make free in the Gemini app.</p>
<ol class="how">
  <li>Open <b>gemini.google.com</b> signed in to your Google account. Start a new chat for each picture so it doesn't copy the last one.</li>
  <li>Press <b>Copy prompt</b>, paste it into Gemini and send.</li>
  <li>If the picture looks right (real hands, the pose as described), download it. If not, ask Gemini to try again.</li>
  <li>Save it into this folder (<code>${esc(outDir)}</code>) with the name shown, e.g. <code>wed-thaali.png</code>. <b>Copy file name</b> helps; any image type is fine.</li>
  <li>Tick <b>Saved</b> to keep your place. If Gemini says you've reached the daily limit, carry on tomorrow.</li>
</ol>
<div class="bar"><span id="count">0</span> of ${ids.length} saved</div>
${groups.map(([h, list]) => `<h2>${h}</h2>\n${list.map(card).join('\n')}`).join('\n')}
</main>
<script>
const KEY = 'pose-prompts-done'
const done = new Set(JSON.parse(localStorage.getItem(KEY) || '[]'))
const count = document.getElementById('count')
const sync = () => { count.textContent = done.size; localStorage.setItem(KEY, JSON.stringify([...done])) }
for (const a of document.querySelectorAll('article')) {
  const box = a.querySelector('input'), id = a.dataset.id
  box.checked = done.has(id); a.classList.toggle('is-done', box.checked)
  box.onchange = () => { box.checked ? done.add(id) : done.delete(id); a.classList.toggle('is-done', box.checked); sync() }
}
document.addEventListener('click', async e => {
  const b = e.target.closest('button[data-copy]'); if (!b) return
  await navigator.clipboard.writeText(b.dataset.copy)
  const t = b.textContent; b.textContent = 'Copied'; b.classList.add('ok')
  setTimeout(() => { b.textContent = t; b.classList.remove('ok') }, 1200)
})
sync()
</script></body></html>
`

mkdirSync(outDir, { recursive: true })
writeFileSync(path.join(outDir, 'prompts.html'), html)
console.log(`${ids.length} prompts → ${path.join(outDir, 'prompts.html')}`)
