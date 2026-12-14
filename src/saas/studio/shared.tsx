import { useRef, useState, type ReactNode } from 'react'
import { Icon } from '../../components/Icon'
import { Segmented } from '../../components/ui'
import { CopyButton, FormSelect, TextInput } from '../../pages/admin/kit'
import { useStore } from '../../lib/store'
import { useLang, useT, type Bi } from '../../lib/i18n'
import { requestLang, toast } from '../../lib/ui'
import { StudioMark, accentInk } from '../theme'
import { Stage } from '../brand/index'
import type { EventStatus, Studio, StudioEvent } from '../types'

/** Shared bits of the photographer panel: status labels, small helpers, the branding form. */

/** TTC's own WhatsApp for studio support and payments. Placeholder number until TTC gives the real one. */
export const TTC_SUPPORT_WA = '+91 84890 11010'

const payCopy = {
  title: { en: 'Pay to', ta: 'செலுத்த வேண்டிய கணக்கு' },
  upi: { en: 'UPI ID', ta: 'UPI முகவரி' },
  name: { en: 'Account name', ta: 'கணக்குப் பெயர்' },
  acc: { en: 'Account number', ta: 'கணக்கு எண்' },
  ifsc: { en: 'IFSC', ta: 'IFSC' },
  copy: { en: 'Copy', ta: 'நகலெடு' },
}

/** TTC's UPI ID and bank details (the ones set in admin Settings), for a studio paying its plan. */
export function PayToTTC({ className = '' }: { className?: string }) {
  const t = useT(payCopy)
  const lang = useLang()
  const bank = useStore(s => s.cms.bank)
  const rows: [string, string, boolean][] = [[t.upi, bank.upi, true], [t.name, bank.name, false], [t.acc, bank.acc, true], [t.ifsc, bank.ifsc, true]]
  return (
    <div className={`rounded-[20px] border border-ink/[0.08] bg-white px-4 py-2 text-left ${className}`}>
      <p className="t-label pt-1.5 text-ink/45">{t.title}</p>
      <dl className="divide-y divide-ink/[0.06]">
        {rows.filter(([, v]) => v).map(([label, value, mono]) => (
          <div key={label} className="flex items-center justify-between gap-3 py-2">
            <div className="min-w-0">
              <dt className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink/40">{label}</dt>
              <dd className={`mt-0.5 break-all text-[14px] font-medium text-ink ${mono ? 'font-mono' : ''}`}>{value}</dd>
            </div>
            <CopyButton text={mono ? value.replace(/\s/g, '') : value} label={`${t.copy} ${label}`} />
          </div>
        ))}
      </dl>
      {(lang === 'ta' ? bank.branchTa : bank.branchEn) && <p className="pb-1.5 text-[12px] text-ink/45">{lang === 'ta' ? bank.branchTa : bank.branchEn}</p>}
    </div>
  )
}

export const STATUS_LABEL: Record<EventStatus, Bi> = {
  draft: { en: 'Draft', ta: 'வரைவு' },
  uploading: { en: 'Uploading', ta: 'பதிவேற்றம்' },
  open: { en: 'Open to client', ta: 'வாடிக்கையாளருக்குத் திறந்துள்ளது' },
  submitted: { en: 'Submitted', ta: 'சமர்ப்பிக்கப்பட்டது' },
  closed: { en: 'Closed', ta: 'மூடப்பட்டது' },
  archived: { en: 'Archived', ta: 'காப்பகம்' },
}

/** Shotcut status pills (plan 3.1): status differs by fill, outline and icon, never by a second hue. */
const STATUS_TONE: Record<EventStatus, string> = {
  draft: 'border border-dashed border-ink/30 text-ink/55',
  uploading: 'border border-ink/25 text-ink/80',
  open: 'border border-ink/30 text-ink',
  submitted: 'border border-transparent bg-ruby text-white',
  closed: 'border border-transparent bg-ink text-white',
  archived: 'border border-transparent text-ink/40',
}

export function StatusBadge({ status }: { status: EventStatus }) {
  const lang = useLang()
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[11.5px] font-medium leading-none ${STATUS_TONE[status]}`}>
      {status === 'uploading' && <span aria-hidden className="h-2.5 w-2.5 animate-spin rounded-full border-[1.5px] border-current border-t-transparent motion-reduce:animate-none" />}
      {status === 'submitted' && <Icon name="heart" size={11} />}
      {status === 'closed' && <Icon name="check" size={11} />}
      {STATUS_LABEL[status][lang]}
    </span>
  )
}

const DAY = 86_400_000
/** Whole days until an ISO deadline (negative once past). */
export const daysLeft = (iso: string, now = Date.now()) => Math.ceil((new Date(iso).getTime() - now) / DAY)
export const isoDate = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const inDaysIso = (n: number) => new Date(Date.now() + n * DAY).toISOString()
/** End of the given yyyy-mm-dd day, local time, as ISO. */
export const endOfDayIso = (date: string) => new Date(`${date}T23:59:00`).toISOString()

export const galleryLink = (ev: Pick<StudioEvent, 'code'>) => `${window.location.origin}/s/${ev.code}`

export function downloadText(filename: string, text: string, mime = 'text/plain') {
  const url = URL.createObjectURL(new Blob([text], { type: `${mime};charset=utf-8` }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

export const fileSafe = (s: string) => s.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 60) || 'event'

export function LangToggle({ className = '' }: { className?: string }) {
  const lang = useLang()
  return (
    <Segmented
      size="sm"
      className={className}
      value={lang}
      onChange={v => requestLang(v)}
      options={[
        { value: 'en', label: 'EN' },
        // Tamil switched off for now: { value: 'ta', label: 'தமிழ்' },
      ]}
    />
  )
}

/** Small white card used across the panel. */
export function Box({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-[20px] border border-ink/[0.08] bg-white p-5 ${className}`}>{children}</div>
}

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="t-label text-ink/45">{label}</p>
      <p className="mt-1 truncate font-display text-[24px] font-normal tabular-nums leading-tight tracking-tight text-ink">{value}</p>
      {hint && <p className="mt-0.5 text-[12px] text-ink/45">{hint}</p>}
    </div>
  )
}

// ─── Branding form (onboarding + account) ────────────────────────────────────

export type BrandingDraft = Pick<Studio, 'name' | 'logoUrl' | 'accent' | 'watermark' | 'whatsapp' | 'defaultQuota' | 'defaultWindowDays' | 'lang'>

export const brandingOf = (s: Studio): BrandingDraft => ({
  name: s.name, logoUrl: s.logoUrl, accent: s.accent, watermark: s.watermark, whatsapp: s.whatsapp, defaultQuota: s.defaultQuota, defaultWindowDays: s.defaultWindowDays, lang: s.lang,
})

export const ACCENT_PRESETS = ['#1f4e79', '#7a3e1d', '#2f5d50', '#6b2d5c', '#9a1b2f', '#1f1f22', '#b07d2b', '#3d5a80']

const LOGO_MAX = 200 * 1024

const bcopy = {
  name: { en: 'Studio name', ta: 'ஸ்டுடியோ பெயர்' },
  logo: { en: 'Logo', ta: 'லோகோ' },
  logoHint: { en: 'PNG, JPG or SVG. Resized to 256 px.', ta: 'PNG, JPG அல்லது SVG. 256 px-க்குச் சுருக்கப்படும்.' },
  upload: { en: 'Upload logo', ta: 'லோகோ பதிவேற்று' },
  tooBig: { en: 'That logo is too large even after shrinking. Try a simpler PNG.', ta: 'சுருக்கிய பிறகும் லோகோ பெரியதாக உள்ளது. எளிய PNG முயற்சிக்கவும்.' },
  accent: { en: 'Accent colour', ta: 'முதன்மை நிறம்' },
  accentHint: { en: 'Buttons and hearts in your client galleries.', ta: 'உங்கள் வாடிக்கையாளர் காட்சியகத்தில் பொத்தான்கள், இதயங்கள்.' },
  watermark: { en: 'Watermark text', ta: 'நீர்க்குறி உரை' },
  watermarkHint: { en: 'Burned into every proof, bottom-right.', ta: 'ஒவ்வொரு படத்திலும் கீழ்-வலதில் பதிக்கப்படும்.' },
  whatsapp: { en: 'WhatsApp number', ta: 'வாட்ஸ்அப் எண்' },
  quota: { en: 'Default photos to pick', ta: 'தேர்வு செய்ய வேண்டிய படங்கள் (இயல்பு)' },
  window: { en: 'Days to choose', ta: 'தேர்வுக்கான நாட்கள்' },
  lang: { en: 'Client language', ta: 'வாடிக்கையாளர் மொழி' },
  preview: { en: 'What your customer sees', ta: 'உங்கள் வாடிக்கையாளர் பார்ப்பது' },
}

const gcopy = {
  caption: { en: 'Your customer’s gate', ta: 'வாடிக்கையாளர் நுழைவு' },
  sample: { en: 'Divya & Rahul', ta: 'திவ்யா & ராகுல்' },
  sampleSub: { en: 'Wedding · choose your album photos', ta: 'திருமணம் · ஆல்பப் படங்களைத் தேர்ந்தெடுங்கள்' },
  pin: { en: 'Enter your 4-digit PIN', ta: 'உங்கள் 4 இலக்க PIN' },
  open: { en: 'Open gallery', ta: 'காட்சியகத்தைத் திற' },
}

/**
 * The customer's PIN gate in the studio's own logo, name and colour, on the always-dark
 * Shotcut stage. The only place in the panel where the studio's accent shows (plan 5.4).
 */
export function GatePreview({ studio, className = '' }: { studio: Pick<Studio, 'name' | 'accent' | 'watermark'> & { logoUrl?: string }; className?: string }) {
  const t = useT(gcopy)
  return (
    <Stage caption={t.caption} glow={studio.accent} className={className}>
      <div className="mx-auto flex w-full max-w-[260px] flex-col items-center px-2 pb-8 pt-14 text-center text-white">
        <StudioMark studio={studio} size={48} />
        <p className="mt-3 max-w-full truncate text-[13px] font-medium text-white/70">{studio.name || '—'}</p>
        <p className="mt-4 font-display text-[24px] leading-tight text-white">{t.sample}</p>
        <p className="mt-1 text-[12px] text-white/55">{t.sampleSub}</p>
        <p className="mt-6 text-[10.5px] font-medium uppercase tracking-[0.2em] text-white/45">{t.pin}</p>
        <div aria-hidden className="mt-2.5 flex gap-2">
          {[0, 1, 2, 3].map(i => (
            <span key={i} className="flex h-10 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/[0.04]">
              {i < 2 && <span className="h-2 w-2 rounded-full bg-white/80" />}
            </span>
          ))}
        </div>
        <div aria-hidden className="mt-5 flex h-10 w-full items-center justify-center rounded-full text-[13px] font-medium" style={{ background: studio.accent, color: accentInk(studio.accent) }}>
          {t.open}
        </div>
        {studio.watermark && <p className="mt-4 max-w-full truncate text-[10px] text-white/35">© {studio.watermark}</p>}
      </div>
    </Stage>
  )
}


function readAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((res, rej) => {
    const r = new FileReader()
    r.onload = () => res(String(r.result))
    r.onerror = () => rej(r.error)
    r.readAsDataURL(blob)
  })
}

/** Logo → data URL with the longest edge at most 256 px (PNG, WebP fallback), or null if it will not fit 200 KB. */
export async function logoDataUrl(file: File): Promise<string | null> {
  let bmp: ImageBitmap
  try {
    bmp = await createImageBitmap(file)
  } catch {
    // SVGs cannot always be decoded to a bitmap; small ones are fine as they are.
    return file.size <= LOGO_MAX ? readAsDataUrl(file) : null
  }
  try {
    const s = Math.min(1, 256 / Math.max(bmp.width, bmp.height))
    const c = document.createElement('canvas')
    c.width = Math.max(1, Math.round(bmp.width * s))
    c.height = Math.max(1, Math.round(bmp.height * s))
    c.getContext('2d')?.drawImage(bmp, 0, 0, c.width, c.height)
    for (const type of ['image/png', 'image/webp'] as const) {
      const url = c.toDataURL(type, 0.9)
      if (url.length * 0.75 <= LOGO_MAX) return url
    }
    return null
  } finally {
    bmp.close()
  }
}

/** hideLogo: onboarding skips the logo, which is already set at signup. */
export function BrandingForm({ value, onChange, hideLogo = false }: { value: BrandingDraft; onChange: (v: BrandingDraft) => void; hideLogo?: boolean }) {
  const t = useT(bcopy)
  const set = <K extends keyof BrandingDraft>(k: K, v: BrandingDraft[K]) => onChange({ ...value, [k]: v })
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const num = (v: string, min: number, max: number) => Math.max(min, Math.min(max, Math.round(Number(v.replace(/\D/g, '')) || 0)))

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_300px] [&>*]:min-w-0">
      <div className="grid gap-4 sm:grid-cols-2">
        <TextInput className="sm:col-span-2" label={t.name} value={value.name} onChange={v => set('name', v)} required />
        {!hideLogo && <div className="sm:col-span-2">
          <p className="t-label mb-1.5 text-ink/50">{t.logo}</p>
          <div className="flex flex-wrap items-center gap-3">
            <StudioMark studio={value} size={44} />
            <button type="button" disabled={busy} onClick={() => input.current?.click()} className="h-10 cursor-pointer rounded-full border border-ink/15 px-4 text-[13px] font-medium text-ink hover:border-ink/40 disabled:opacity-40">
              {t.upload}
            </button>
            <input
              ref={input}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/svg+xml"
              className="hidden"
              onChange={async e => {
                const f = e.target.files?.[0]
                e.target.value = ''
                if (!f) return
                setBusy(true)
                try {
                  const url = await logoDataUrl(f)
                  if (url) set('logoUrl', url)
                  else toast(t.tooBig, 'ruby')
                } catch {
                  toast(t.tooBig, 'ruby')
                } finally {
                  setBusy(false)
                }
              }}
            />
          </div>
          <p className="mt-1.5 text-xs text-ink/45">{t.logoHint}</p>
        </div>}
        <div className="sm:col-span-2">
          <p className="t-label mb-1.5 text-ink/50">{t.accent}</p>
          <div className="flex flex-wrap items-center gap-2">
            {ACCENT_PRESETS.map(c => (
              <button
                key={c}
                type="button"
                aria-label={c}
                onClick={() => set('accent', c)}
                style={{ background: c }}
                className={`h-9 w-9 cursor-pointer rounded-full ring-offset-2 transition ${value.accent.toLowerCase() === c ? 'ring-2 ring-ink' : 'hover:scale-105'}`}
              />
            ))}
            <label className="relative flex h-9 cursor-pointer items-center gap-2 rounded-full border border-ink/15 pl-1 pr-3 text-[12.5px] text-ink/70">
              <input type="color" value={value.accent} onChange={e => set('accent', e.target.value)} className="h-7 w-7 cursor-pointer rounded-full border-0 bg-transparent p-0" />
              {value.accent}
            </label>
          </div>
          <p className="mt-1.5 text-xs text-ink/45">{t.accentHint}</p>
        </div>
        <div className="sm:col-span-2">
          <TextInput label={t.watermark} value={value.watermark} onChange={v => set('watermark', v)} />
          <p className="mt-1.5 text-xs text-ink/45">{t.watermarkHint}</p>
        </div>
        <TextInput label={t.whatsapp} type="tel" inputMode="tel" value={value.whatsapp} onChange={v => set('whatsapp', v)} />
        <FormSelect label={t.lang} value={value.lang} onChange={v => set('lang', v)} options={[{ value: 'en', label: 'English' }/* Tamil switched off for now: , { value: 'ta', label: 'தமிழ்' } */]} />
        <TextInput label={t.quota} inputMode="numeric" value={String(value.defaultQuota)} onChange={v => set('defaultQuota', num(v, 1, 5000))} />
        <TextInput label={t.window} inputMode="numeric" value={String(value.defaultWindowDays)} onChange={v => set('defaultWindowDays', num(v, 1, 90))} />
      </div>

      <div>
        <p className="t-label mb-1.5 text-ink/50">{t.preview}</p>
        <GatePreview studio={value} />
      </div>
    </div>
  )
}
