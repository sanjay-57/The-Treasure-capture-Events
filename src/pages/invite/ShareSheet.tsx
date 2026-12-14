import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Icon } from '../../components/Icon'
import { toast } from '../../lib/ui'
import { inviteTitle, shareText, whatsappShareUrl, type Invite } from '../../lib/invite'
import { downloadInviteImage } from './inviteImage'
import { loadPhoto, photoQrImage, type PhotoQrKind } from './photoQr'

/*
 * Share sheet for an invite link (roadmap 6.2): WhatsApp, the phone's own share
 * menu when there is one, copy link, the first screen as a PNG, and a photo QR
 * (the couple's picture woven into a code that opens the invite). Used on the
 * invite itself (in the theme's own colours via `palette`) and under the builder (light).
 */

const copy = {
  whatsapp: { en: 'Send on WhatsApp', ta: 'வாட்ஸ்அப்பில் அனுப்புங்கள்' },
  share: { en: 'Share', ta: 'பகிருங்கள்' },
  copy: { en: 'Copy invite link', ta: 'இணைப்பை நகலெடுங்கள்' },
  copied: { en: 'Link copied', ta: 'இணைப்பு நகலெடுக்கப்பட்டது' },
  image: { en: 'Download as image', ta: 'படமாகச் சேமியுங்கள்' },
  making: { en: 'Making the image…', ta: 'படம் தயாராகிறது…' },
  failed: { en: 'Couldn’t make the image on this device', ta: 'இந்தக் கருவியில் படம் உருவாக்க முடியவில்லை' },
  photoQr: { en: 'Photo QR', ta: 'புகைப்பட QR' },
  photoQrLead: { en: 'Your photo becomes a QR code that opens this invite. Print it on the card or as stickers. The photo stays on this phone.', ta: 'உங்கள் புகைப்படமே இந்த அழைப்பைத் திறக்கும் QR ஆகிறது. அட்டையிலோ ஸ்டிக்கராகவோ அச்சிடலாம். புகைப்படம் இந்தக் கைபேசியிலேயே இருக்கும்.' },
  choosePhoto: { en: 'Choose a photo', ta: 'புகைப்படம் தேர்வு செய்யுங்கள்' },
  otherPhoto: { en: 'Another photo', ta: 'வேறு புகைப்படம்' },
  saveCard: { en: 'Download card', ta: 'அட்டையைச் சேமியுங்கள்' },
  saveStamp: { en: 'Download stamp', ta: 'முத்திரையைச் சேமியுங்கள்' },
  scanLine: { en: 'Scan to open our invitation', ta: 'எங்கள் அழைப்பைத் திறக்க ஸ்கேன் செய்யுங்கள்' },
  scanTip: { en: 'Check it with your phone camera before you print. Faces in good light work best.', ta: 'அச்சிடும் முன் கைபேசிக் கேமராவில் சோதியுங்கள். நல்ல வெளிச்சத்தில் உள்ள முகங்கள் சிறப்பாக வரும்.' },
  qrFailed: { en: 'Couldn’t make the photo QR from this picture', ta: 'இந்தப் படத்தில் QR உருவாக்க முடியவில்லை' },
}

export function ShareSheet({ invite, url, lang, art, tone = 'dark', palette, extra, disabled }: {
  invite: Invite
  url: string
  lang: 'en' | 'ta'
  /** Caricature to draw into the PNG; may be a local data URL, it never enters the link. */
  art?: string
  tone?: 'dark' | 'light'
  /** The invite theme's colours; overrides `tone` on the invite page. */
  palette?: { accent: string; onAccent: string; ink: string; line: string }
  /** Extra buttons after the standard ones, e.g. "Open". */
  extra?: ReactNode
  disabled?: boolean
}) {
  const [busy, setBusy] = useState(false)
  const t = Object.fromEntries(Object.entries(copy).map(([k, v]) => [k, v[lang]])) as Record<keyof typeof copy, string>
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function'

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(url)
      toast(t.copied)
    } catch {
      // WhatsApp and other in-app browsers often have no async clipboard; fall back to a hidden field.
      const ta = document.createElement('textarea')
      ta.value = url
      ta.setAttribute('readonly', '')
      ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0;font-size:16px'
      document.body.appendChild(ta)
      ta.select()
      ta.setSelectionRange(0, url.length)
      try { if (document.execCommand('copy')) toast(t.copied) } catch { /* clipboard blocked */ }
      ta.remove()
    }
  }
  const native = async () => {
    try { await navigator.share({ title: inviteTitle(invite, lang), text: shareText(invite, lang), url }) } catch { /* dismissed */ }
  }
  const image = async () => {
    if (busy) return
    setBusy(true)
    try { await downloadInviteImage(invite, lang, art) } catch { toast(t.failed, 'ruby') } finally { setBusy(false) }
  }

  const dark = tone === 'dark'
  const btn = `flex min-h-11 max-w-full items-center justify-center gap-2 whitespace-nowrap rounded-full px-5 text-[13px] font-medium transition cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 ${palette ? 'border hover:opacity-80' : dark ? 'border border-white/15 text-white/80 hover:border-white/35' : 'border border-ink/12 bg-white text-ink/80 hover:border-ink/30'}`
  const primary = `flex min-h-11 max-w-full items-center justify-center gap-2 whitespace-nowrap rounded-full px-5 text-[13px] font-semibold transition cursor-pointer ${palette ? '' : dark ? 'bg-[#d9b26a] text-[#0b0d14]' : 'btn-ruby'} ${disabled ? 'pointer-events-none opacity-40' : ''}`
  const btnStyle = palette && { borderColor: palette.line, color: palette.ink }
  const primaryStyle = palette && { background: palette.accent, color: palette.onAccent }

  return (
    <div className="flex flex-wrap justify-center gap-2.5">
      <a href={whatsappShareUrl(invite, lang, url)} target="_blank" rel="noreferrer" aria-disabled={disabled} tabIndex={disabled ? -1 : undefined} className={primary} style={primaryStyle}>
        <Icon name="whatsapp" size={15} /> {t.whatsapp}
      </a>
      {canShare && (
        <button type="button" onClick={native} disabled={disabled} className={btn} style={btnStyle}>
          <Icon name="share" size={15} /> {t.share}
        </button>
      )}
      <button type="button" onClick={copyLink} disabled={disabled} className={btn} style={btnStyle}>
        <Icon name="copy" size={15} /> {t.copy}
      </button>
      <button type="button" onClick={image} disabled={disabled || busy} aria-busy={busy} className={btn} style={btnStyle}>
        <Icon name="image" size={15} /> {busy ? t.making : t.image}
      </button>
      {extra}
      <PhotoQr invite={invite} url={url} lang={lang} t={t} btn={btn} btnStyle={btnStyle} accent={palette?.accent} disabled={disabled} />
    </div>
  )
}

function save(blob: Blob, name: string) {
  const href = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = href
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(href), 4000)
}

/** The couple's photo as a QR that opens the invite, previewed here and saved as a card or a stamp. */
function PhotoQr({ invite, url, lang, t, btn, btnStyle, accent = '#9f0a30', disabled }: {
  invite: Invite; url: string; lang: 'en' | 'ta'; t: Record<keyof typeof copy, string>; btn: string; btnStyle?: false | { borderColor: string; color: string }; accent?: string; disabled?: boolean
}) {
  const [open, setOpen] = useState(false)
  const [photo, setPhoto] = useState<HTMLImageElement | null>(null)
  const [preview, setPreview] = useState('')
  const [busy, setBusy] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const names = `${invite[lang][0]} & ${invite[lang][1]}`
  const slug = invite.en.join('-').toLowerCase().replace(/[^a-z0-9-]+/g, '') || 'wedding'
  const opts = { names, line: t.scanLine, accent, font: 'Cormorant Garamond' }

  useEffect(() => {
    if (!photo) return
    let live = true
    let href = ''
    photoQrImage(photo, url, 'stamp', opts)
      .then(b => { if (live) setPreview((href = URL.createObjectURL(b))) })
      .catch(() => { if (live) { setPhoto(null); toast(t.qrFailed, 'ruby') } })
    return () => { live = false; if (href) URL.revokeObjectURL(href) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [photo, url])

  const pick = async (f: File | undefined) => {
    if (!f) return
    try { setPhoto(await loadPhoto(f)) } catch { toast(t.qrFailed, 'ruby') }
  }
  const download = async (kind: PhotoQrKind) => {
    if (!photo || busy) return
    setBusy(true)
    try { save(await photoQrImage(photo, url, kind, opts), `photo-qr-${kind}-${slug}.png`) } catch { toast(t.qrFailed, 'ruby') } finally { setBusy(false) }
  }

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} disabled={disabled} className={btn} style={btnStyle || undefined}>
        <Icon name="grid" size={15} /> {t.photoQr}
      </button>
    )
  }
  return (
    <div className="mt-2 w-full rounded-2xl border border-current/15 p-4 text-left" style={btnStyle ? { borderColor: btnStyle.borderColor, color: btnStyle.color } : undefined}>
      <p className="text-[13px] font-semibold">{t.photoQr}</p>
      <p className="mt-1 text-[12.5px] leading-relaxed opacity-75">{t.photoQrLead}</p>
      <input ref={input} type="file" accept="image/*" className="sr-only" onChange={e => { void pick(e.target.files?.[0]); e.target.value = '' }} />
      {preview && <img src={preview} alt={t.photoQr} className="mx-auto mt-3 w-44 max-w-full" />}
      {preview && <p className="mt-2 text-center text-[12px] leading-relaxed opacity-70">{t.scanTip}</p>}
      <div className="mt-3 flex flex-wrap justify-center gap-2">
        <button type="button" onClick={() => input.current?.click()} className={btn} style={btnStyle || undefined}>
          <Icon name="image" size={15} /> {photo ? t.otherPhoto : t.choosePhoto}
        </button>
        {photo && (
          <>
            <button type="button" onClick={() => void download('card')} disabled={busy} className={btn} style={btnStyle || undefined}><Icon name="download" size={15} /> {t.saveCard}</button>
            <button type="button" onClick={() => void download('stamp')} disabled={busy} className={btn} style={btnStyle || undefined}><Icon name="download" size={15} /> {t.saveStamp}</button>
          </>
        )}
      </div>
    </div>
  )
}
