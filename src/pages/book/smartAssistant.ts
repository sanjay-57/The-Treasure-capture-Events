import type { Bi, Lang } from '../../lib/i18n'
import {
  ALBUM_TIERS, BUNDLES, CATALOGUE, CATALOGUE_BY_ID, MAX_HOURS, MIN_HOURS, OVERTIME_NOTE, SECTION_META, SESSION_HOURS,
  cartEntries, cartHours, cartTierName, coverageFor, presetName, tierCart, tierPreset,
  type Cart, type CatalogueId, type FixedTier, type PriceMap,
} from '../../lib/catalogue'
import { ALBUM_LINES, ALBUM_PHOTO_GUIDE, eventByKey, type AlbumLineKey } from '../../lib/data'
import { PACKAGE_ALBUM_POINTS, PAYMENT_TERMS_POINTS } from '../../lib/packageNote'
import { computeQuote } from '../../lib/pricing'
import type { BookingDraft } from '../../lib/store'
import { GeminiError, geminiConfig, geminiText, hasGemini, parseJsonLoose, type ChatTurn } from '../../lib/gemini'

/**
 * Optional stronger model for the assistant (VITE_GEMINI_BRAIN_MODEL). Off by default: in Dec 2026
 * gemini-3.8-flash took 5–50 s per reply against ~0.5 s for gemini-3.5-flash-lite, too slow for voice.
 */
const BRAIN_MODEL = (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_GEMINI_BRAIN_MODEL ?? ''
/** After a rate limit or missing model, use the lighter chat model for this long. */
const COOL_OFF_MS = 10 * 60 * 1000
let brainDownUntil = 0
import type { Intent } from './intent'

/*
 * The cart assistant's brain. Every request sends Gemini the whole catalogue,
 * every package for the visitor's event (contents, price, saving, variants),
 * album lines, coverage/bundle rules, payment terms and the live cart. Gemini
 * answers with cart actions (the same `Intent` union the keyword parser makes,
 * so `runIntents` does the real price maths) plus an optional free-form reply
 * for advice and explanations. Any failure returns null and the caller falls
 * back to the local keyword parser.
 */

export interface SmartReply {
  intents: Intent[]
  say: Bi | null
}

const TIERS: FixedTier[] = ['basic', 'standard', 'premium']
const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`

function unitText(unit: string): string {
  switch (unit) {
    case 'session': return `per ${SESSION_HOURS}-hour session (scales with hours)`
    case 'each': return 'per piece'
    case 'shoot': return 'per shoot'
    case 'month': return 'per month (enquiry only)'
    default: return 'included free'
  }
}

/** Plain-text knowledge sheet for the system prompt, rebuilt per request so it matches the live cart. */
export function buildKnowledge(draft: BookingDraft, prices: PriceMap): string {
  const ev = draft.eventType ? eventByKey(draft.eventType) : undefined
  const out: string[] = []

  out.push('## Event')
  out.push(ev ? `${ev.name.en} (${ev.name.ta}). Package family: ${ev.tiers.kind}.` : 'Not chosen yet (packages cannot be switched until it is).')

  out.push('\n## Catalogue (id | English name | Tamil name | price | notes)')
  for (const s of Object.keys(SECTION_META) as (keyof typeof SECTION_META)[]) {
    const items = CATALOGUE.filter(i => i.section === s)
    if (!items.length) continue
    out.push(`### ${SECTION_META[s].name.en}: ${SECTION_META[s].blurb.en}`)
    for (const i of items) {
      const flags = [
        i.onRequest ? 'price on request, cannot be added online' : '',
        i.packageOnly ? 'only inside packages, not standalone' : '',
        i.unit === 'month' ? 'monthly plan, enquiry only' : '',
        i.group === 'album' ? 'only one album at a time (adding one replaces the other)' : '',
        i.bundle ? `part of ${BUNDLES[i.bundle].name.en}` : '',
        i.max ? `max ${i.max}` : '',
        i.noMini ? 'whole sessions only' : '',
        i.requiresOutdoor ? 'only with an outdoor shoot' : '',
        i.pending ? 'price still to be confirmed' : '',
      ].filter(Boolean).join('; ')
      const price = i.onRequest ? 'ask us' : prices[i.id] === 0 ? 'free' : `${inr(prices[i.id])} ${unitText(i.unit)}`
      out.push(`- ${i.id} | ${i.name.en} | ${i.name.ta} | ${price}${i.note ? ` | ${i.note.en}` : ''}${flags ? ` | ${flags}` : ''}`)
    }
  }

  if (ev) {
    out.push(`\n## Packages for ${ev.name.en} (tier key → shown name). Prices are for ${cartHours(draft.cart)} hours, before travel.`)
    for (const tier of TIERS) {
      const preset = tierPreset(ev.tiers, tier)
      const pkg = tierCart(ev.tiers, tier, draft.cart.sessions, cartHours(draft.cart))
      const q = computeQuote({ eventType: ev.key, cart: pkg }, prices)
      const inside = cartEntries(pkg).map(e => `${e.item.name.en}${e.qty > 1 ? ` ×${e.qty}` : ''}`).join(', ')
      const saving = Math.abs(q.package?.saving ?? 0)
      const main = preset.main?.map(id => CATALOGUE_BY_ID[id].name.en).join(', ')
      out.push(`- ${tier} → "${presetName(ev.tiers, tier).en}" (${presetName(ev.tiers, tier).ta}): ${preset.pitch.en} Contains: ${inside}. Total ${inr(q.total)}${saving ? `, saves ${inr(saving)} against booking items one by one` : ''}${preset.pending ? ' (price to confirm)' : ''}.${main ? ` Removing any of [${main}] turns it into a custom package.` : ''}`)
      preset.variants?.forEach((v, n) => {
        const vq = computeQuote({ eventType: ev.key, cart: tierCart(ev.tiers, tier, draft.cart.sessions, cartHours(draft.cart), n) }, prices)
        out.push(`  - variant ${n}: ${v.label.en} (swaps ${CATALOGUE_BY_ID[v.swap.from].name.en} for ${CATALOGUE_BY_ID[v.swap.to].name.en}) → ${inr(vq.total)}`)
      })
    }
    out.push('- custom → build your own from the catalogue.')
  }

  out.push('\n## Albums')
  out.push(`Sheet options: ${ALBUM_TIERS.map(a => `${a.sheets} sheets (${a.id}) ${inr(prices[a.id])}`).join(', ')}.`)
  for (const s of [25, 35, 45] as const) out.push(`- ${s} sheets holds about: landscape ${ALBUM_PHOTO_GUIDE[s].landscape.en}; portrait ${ALBUM_PHOTO_GUIDE[s].portrait.en}.`)
  out.push('Album lines (design ranges, chosen on top of the sheet count):')
  for (const l of ALBUM_LINES) out.push(`- ${l.key} | ${l.name.en} | ${l.name.ta} | sizes ${l.sizes.join(', ') || 'tbc'} | ${l.orientations.join('/')} | comes with: ${l.includes.map(x => x.en).join(', ') || 'tbc'}`)
  for (const p of PACKAGE_ALBUM_POINTS) out.push(`- ${p.en}`)

  out.push('\n## Rules')
  out.push(`- Coverage: ${MIN_HOURS} to ${MAX_HOURS} hours. ${SESSION_HOURS} hours = 1 session. Examples: ${[2, 4, 5, 6, 7, 8, 12].map(h => coverageFor(h).label.en).join('; ')}.`)
  out.push(`- ${OVERTIME_NOTE.en}`)
  for (const b of Object.values(BUNDLES)) {
    const two = 'pctOff' in b.two ? `${b.two.pctOff}% off the two` : `${inr(b.two.flat)} for any two`
    out.push(`- ${b.name.en}: ${two}; all three for ${inr(b.three)}.`)
  }
  out.push(`- Travel is a flat charge by the district chosen on the first step${draft.district ? ` (${draft.district})` : ''}; package prices above are before travel.`)
  for (const p of PAYMENT_TERMS_POINTS) out.push(`- ${p.en}`)

  out.push('\n## Visitor’s cart right now')
  const cart: Cart = draft.cart
  const q = draft.eventType ? computeQuote({ eventType: draft.eventType, cart, district: draft.district }, prices) : null
  out.push(`Package: ${cart.tier} ("${cartTierName(cart).en}"${cart.variant !== undefined ? `, variant ${cart.variant}` : ''}). Hours: ${cartHours(cart)}.`)
  out.push(`Items: ${cartEntries(cart).map(e => `${e.item.id}×${e.qty}`).join(', ') || 'none'}.`)
  if (cart.album) out.push(`Album line: ${cart.album.line}.`)
  if (q) out.push(`Estimated total: ${inr(q.total)}.`)
  if (draft.crowd) out.push(`Guests: ${draft.crowd}.`)
  if (draft.date) out.push(`Date: ${draft.date}.`)

  return out.join('\n')
}

const SYSTEM = (knowledge: string, lang: Lang) => `You are Minnal, the cart assistant of The Treasure Captures Events, a Tamil Nadu photography and videography studio. You sit on the "Build your package" booking step. You know everything below by heart. Visitors speak Tamil, English, or a mix (Tanglish, Tamil written in English letters, misheard speech-to-text). Work out what they mean even when the words are rough, and be warm, brief and confident like a good studio host.

${knowledge}

## What you return
Return ONLY a JSON object, no prose around it:
{"asked": true|false, "intents": [...], "say": {"en": "...", "ta": "..."} | null}

"asked" is true when the visitor asked a question, wanted advice or chatted; false when they only gave commands.

"intents" changes the cart or asks the app for exact figures. Allowed shapes (use catalogue ids and tier keys exactly as listed above):
- {"kind":"item","id":"<catalogue id>","op":"add"|"remove","qty":<optional: how many MORE to add or how many to take off; omit for a normal add or a full remove>}
- {"kind":"tier","tier":"basic"|"standard"|"premium"|"custom","variant":<optional variant number>}
- {"kind":"hours","hours":<${MIN_HOURS}-${MAX_HOURS}>}
- {"kind":"sessions","sessions":<1-4>}  (1 session = ${SESSION_HOURS} hours)
- {"kind":"albumLine","line":"${ALBUM_LINES.map(l => l.key).join('"|"')}"}
- {"kind":"askPackage","tier":"basic"|"standard"|"premium"}  (reads out what a package holds and costs)
- {"kind":"askItem","id":"<catalogue id>"}  (reads out one item's price)
- {"kind":"askAlbum"}
- {"kind":"clearExtras"}  (removes every non-crew extra)
- {"kind":"total"}  (reads out the exact current total)
- {"kind":"next"}  (only when they clearly want to move on to the details step)

The app applies intents in order and appends exact prices and the new total itself.

"say" is your own short spoken reply (1–3 sentences), in BOTH English and natural spoken Tamil. Use it for advice, comparisons, explanations, recommendations, small talk, or to ask a short clarifying question. Set it to null when the intents alone answer the request.

## Rules
- Package names visitors say ("Premium", "Elite", "Luxury", or the shown names above) map to tier keys basic / standard / premium. Never confuse the shown name "Premium" with tier key "premium".
- The app already announces every change ("Added Drone (+₹…)", "Coverage set to 6 hours", the new total) and reads out askPackage / askItem / askAlbum / total. Do NOT narrate those in "say". Use "say" only for what the app cannot say: explanations, advice, comparisons, a question. With a plain command like "add drone", "say" must be null.
- Do not repeat figures the app will append (added-item cost, new total). When you quote a price in "say", take it from the sheet above and never invent one. If a price is "to be confirmed" or "ask us", say the studio will confirm it.
- Change the cart ONLY when the visitor clearly asks for a change ("add", "remove", "switch to", "venum", "podunga", "சேர்", "நீக்கு", "வேண்டாம்", a bare number of hours). A question or a request for advice ("which is best?", "what's the difference?", "என்ன நல்லது?") gets a recommendation in "say" ending with an offer such as "Shall I switch you to Luxury?", and NO cart-changing intents. When they then say yes ("sari", "ok", "seri", "ஆமா"), apply EVERYTHING you offered in your last reply (package, hours and items), as intents.
- Never add anything the visitor did not name. "Keep X" or "but not X" means leave X as it is. Check the visitor's cart first: do not add what is already there or remove what is not.
- Recommend from what the event, guest count and wishes need. Example: a big wedding needs traditional photo and video plus candid; drone suits outdoor venues; bigger crowds need a second photographer or longer coverage.
- If something is on request, package-only or not offered, say so kindly instead of adding it.
- If the request is unclear, ask one short question in "say" with no intents.
- Stay on topic (this studio, its services and booking). For anything else, steer back politely.
- The visitor's voice language is ${lang === 'ta' ? 'Tamil' : 'English'}. Write both "en" and "ta" anyway.`

const TIER_SET = new Set(['basic', 'standard', 'premium', 'custom'])
const LINE_SET = new Set<string>(ALBUM_LINES.map(l => l.key))
const isId = (v: unknown): v is CatalogueId => typeof v === 'string' && v in CATALOGUE_BY_ID
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v)) ? Number(v) : undefined)

/** Keeps only well-formed intents with real ids; drops anything the model made up. */
function sanitize(raw: unknown): Intent[] {
  if (!Array.isArray(raw)) return []
  const out: Intent[] = []
  for (const r of raw.slice(0, 12)) {
    if (!r || typeof r !== 'object') continue
    const o = r as Record<string, unknown>
    switch (o.kind) {
      case 'item':
        if (isId(o.id) && (o.op === 'add' || o.op === 'remove')) {
          const qty = num(o.qty)
          out.push({ kind: 'item', id: o.id, op: o.op, ...(qty && qty > 0 ? { qty: Math.round(qty) } : {}) })
        }
        break
      case 'tier':
        if (typeof o.tier === 'string' && TIER_SET.has(o.tier)) {
          const v = num(o.variant)
          out.push({ kind: 'tier', tier: o.tier as FixedTier | 'custom', ...(v !== undefined && v >= 0 ? { variant: Math.round(v) } : {}) })
        }
        break
      case 'hours': {
        const h = num(o.hours)
        if (h !== undefined) out.push({ kind: 'hours', hours: Math.round(h) })
        break
      }
      case 'sessions': {
        const s = num(o.sessions)
        if (s !== undefined) out.push({ kind: 'sessions', sessions: Math.round(s) })
        break
      }
      case 'albumLine':
        if (typeof o.line === 'string' && LINE_SET.has(o.line)) out.push({ kind: 'albumLine', line: o.line as AlbumLineKey })
        break
      case 'askPackage':
        if (typeof o.tier === 'string' && TIER_SET.has(o.tier) && o.tier !== 'custom') out.push({ kind: 'askPackage', tier: o.tier as FixedTier })
        break
      case 'askItem':
        if (isId(o.id)) out.push({ kind: 'askItem', id: o.id })
        break
      case 'askAlbum': case 'clearExtras': case 'total': case 'next':
        out.push({ kind: o.kind })
        break
    }
  }
  return out
}

function sanitizeSay(raw: unknown): Bi | null {
  if (!raw || typeof raw !== 'object') return typeof raw === 'string' && raw.trim() ? { en: raw.trim(), ta: raw.trim() } : null
  const o = raw as Record<string, unknown>
  const en = typeof o.en === 'string' ? o.en.trim() : ''
  const ta = typeof o.ta === 'string' ? o.ta.trim() : ''
  if (!en && !ta) return null
  return { en: en || ta, ta: ta || en }
}

export const smartAvailable = hasGemini

/**
 * Asks Gemini what the visitor wants. Returns null on any failure (no key,
 * network, rate limit, unparseable reply, timeout) so the caller can fall back.
 */
export async function askSmart(text: string, history: ChatTurn[], draft: BookingDraft, prices: PriceMap, lang: Lang, signal?: AbortSignal): Promise<SmartReply | null> {
  if (!hasGemini()) return null
  const timeout = new AbortController()
  const timer = setTimeout(() => timeout.abort(), 15000)
  const onAbort = () => timeout.abort()
  signal?.addEventListener('abort', onAbort)
  try {
    const req = { system: SYSTEM(buildKnowledge(draft, prices), lang), input: text, history: history.slice(-8), json: true, temperature: 0.3, signal: timeout.signal }
    const light = geminiConfig().chatModel
    let reply: string
    if (!BRAIN_MODEL || Date.now() < brainDownUntil || BRAIN_MODEL === light) reply = await geminiText(req)
    else {
      try {
        reply = await geminiText({ ...req, model: BRAIN_MODEL })
      } catch (e) {
        if (!(e instanceof GeminiError) || ![404, 429, 500, 503].includes(e.status)) throw e
        brainDownUntil = Date.now() + COOL_OFF_MS
        reply = await geminiText(req)
      }
    }
    const parsed = parseJsonLoose<{ asked?: unknown; intents?: unknown; say?: unknown }>(reply)
    if (!parsed) return null
    // An add for something already in the cart only counts with an explicit qty ("one more photographer").
    const intents = sanitize(parsed.intents).filter(i => !(i.kind === 'item' && i.op === 'add' && i.qty === undefined && (draft.cart.items[i.id] ?? 0) > 0))
    // Commands only: the app's own confirmations say it all, so drop any narration.
    const say = parsed.asked === false && intents.length ? null : sanitizeSay(parsed.say)
    if (!intents.length && !say) return null
    return { intents, say }
  } catch (e) {
    if (!signal?.aborted) console.warn('[minnal] Gemini understanding failed, using the keyword parser:', e)
    return null
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', onAbort)
  }
}
