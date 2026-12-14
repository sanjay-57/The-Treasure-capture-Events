import { useEffect, useRef, useState } from 'react'
import { Button } from '../../../../components/ui'
import { EVENTS, eventByKey } from '../../../../lib/data'
import { formatDate, type Lang } from '../../../../lib/i18n'
import type { StudioEvent } from '../../../types'
import type { Project } from '../../types'

/**
 * The text the studio copies and pastes to its client (WhatsApp, SMS, email).
 * Built from what we know about this client: name, event type, dated events,
 * and for album/poses the details of that step (quota, deadline, pose count).
 */

export type MessageKind = 'portal' | 'gallery' | 'poses'

const D = { day: 'numeric', month: 'short', year: 'numeric' } as const

function typeName(p: Project, lang: Lang) {
  const raw = p.type.trim()
  const known = EVENTS.find(e => e.name.en.toLowerCase() === raw.toLowerCase())
  return lang === 'ta' ? known?.name.ta ?? raw : raw.toLowerCase()
}

export function clientMessage(kind: MessageKind, p: Project, studio: string, link: string, lang: Lang, gallery?: StudioEvent): string {
  const ta = lang === 'ta'
  const name = p.greetName.trim() || p.clientNames.trim()
  const type = typeName(p, lang)
  const yourType = ta ? (type ? `உங்கள் ${type}` : 'உங்கள் நிகழ்வு') : type ? `your ${type}` : 'your event'
  const events = [...p.events]
    .filter(e => e.date)
    .sort((x, y) => x.date.localeCompare(y.date))
    .map(e => `• ${e.name || p.type.trim()} · ${formatDate(e.date, lang, D)}${e.venue ? ` · ${e.venue}` : ''}`)

  const out: string[] = [ta ? `வணக்கம்${name ? ` ${name}` : ''},` : `Hi${name ? ` ${name}` : ''},`, '']

  if (kind === 'portal') {
    const beforeShoot = (p.stage ?? 'booked') === 'booked'
    const can: string[] = []
    if (p.features.poses && beforeShoot) can.push(ta ? '• ஷூட்டில் நீங்கள் விரும்பும் போஸ்களைத் தேர்வு செய்யலாம்' : '• Pick the poses you would like at the shoot')
    if (p.features.gallery && !beforeShoot) can.push(ta ? '• ஆல்பத்துக்கான உங்களுக்குப் பிடித்த படங்களைத் தேர்வு செய்யலாம்' : '• Choose your favourite photos for the album')
    out.push(ta ? `${studio} சார்பாக வாழ்த்துக்கள்! ${yourType} பக்கம் தயாராக உள்ளது.` : `Greetings from ${studio}! ${cap(yourType)} page is ready.`)
    if (events.length) out.push('', ta ? 'உங்கள் நிகழ்வுகள்:' : 'Your events:', ...events)
    if (can.length) out.push('', ta ? 'இந்தப் பக்கத்தில்:' : 'On this page you can:', ...can)
  }

  if (kind === 'gallery') {
    out.push(ta ? `${yourType} படங்கள் தயார்! ஆல்பத்துக்கு உங்களுக்குப் பிடித்த படங்களைத் தேர்வு செய்யுங்கள்.` : `The photos from ${yourType} are ready! Please choose your favourites for the album.`)
    const quota = gallery?.quota
    const deadline = gallery?.deadline ? formatDate(gallery.deadline, lang, D) : ''
    if (quota || deadline) out.push('')
    if (quota) out.push(ta ? `• ${quota} படங்கள் வரை தேர்வு செய்யலாம்` : `• Pick up to ${quota} photos`)
    if (deadline) out.push(ta ? `• ${deadline}-க்குள் சமர்ப்பியுங்கள்` : `• Please submit by ${deadline}`)
    out.push('', ta ? 'ஒவ்வொரு படத்திலும் இதயத்தைத் தட்டித் தேர்வு செய்து, முடிந்ததும் சமர்ப்பியுங்கள்.' : 'Tap the heart on the photos you love, then press submit when you are done.')
  }

  if (kind === 'poses') {
    const n = p.poses?.ids.length ?? 0
    const ev = p.poses ? eventByKey(p.poses.eventKey)?.name[lang] : undefined
    const first = events[0]
    out.push(
      ta
        ? `${yourType} படப்பிடிப்புக்காக ${n ? `${n} ` : ''}போஸ்களைத் தயார் செய்துள்ளோம்${ev ? ` (${ev})` : ''}.`
        : `We have picked ${n ? `${n} ` : ''}poses for ${yourType} shoot${ev && ev.toLowerCase() !== type ? ` (${ev})` : ''}.`,
    )
    if (first) out.push('', ta ? `படப்பிடிப்பு: ${first.slice(2)}` : `Shoot: ${first.slice(2)}`)
    out.push('', ta ? 'ஒவ்வொரு போஸுக்கும் பிடிக்கும் / வேண்டாம் என்று சொல்லுங்கள். அன்றைக்கு நீங்கள் விரும்பியவற்றை எடுப்போம்.' : 'Tell us Yes or No for each pose, and we will shoot the ones you love on the day.')
  }

  out.push('', `${ta ? 'இணைப்பு' : 'Link'}: ${link}`, `PIN: ${p.pin}`, '', ta ? 'ஏதேனும் சந்தேகம் இருந்தால் இங்கேயே பதில் அனுப்புங்கள்.' : 'Any questions, just reply here.', `— ${studio}`)
  return out.join('\n')
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** Message preview + copy button. */
export function MessageBox({ text, label, hint, copyLabel, copiedLabel }: { text: string; label: string; hint: string; copyLabel: string; copiedLabel: string }) {
  const [ok, setOk] = useState(false)
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  return (
    <div>
      <div className="mb-2 flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="t-label text-ink/50">{label}</p>
          <p className="mt-1 text-[12.5px] text-ink/50">{hint}</p>
        </div>
        <Button
          variant="ink"
          size="sm"
          iconLeft={ok ? 'check' : 'copy'}
          onClick={() => {
            navigator.clipboard?.writeText(text).catch(() => {})
            setOk(true)
            window.clearTimeout(timer.current)
            timer.current = window.setTimeout(() => setOk(false), 1600)
          }}
        >
          {ok ? copiedLabel : copyLabel}
        </Button>
      </div>
      <p className="whitespace-pre-wrap break-words rounded-[12px] bg-fg/[0.04] px-4 py-3.5 text-[14px] leading-relaxed text-ink/85">{text}</p>
    </div>
  )
}
