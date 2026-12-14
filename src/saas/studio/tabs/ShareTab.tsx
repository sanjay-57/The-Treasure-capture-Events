import { useEffect, useRef, useState } from 'react'
import { Icon } from '../../../components/Icon'
import { Qr } from '../../../components/Qr'
import { Button } from '../../../components/ui'
import { CopyButton, Panel } from '../../../pages/admin/kit'
import { formatDate, useLang, useT } from '../../../lib/i18n'
import { useStudioStore } from '../../store'
import type { Studio, StudioEvent } from '../../types'
import { deriveStatus } from '../../usage'
import { daysLeft, galleryLink } from '../shared'

const copy = {
  openH: { en: 'Open the gallery to your client', ta: 'காட்சியகத்தை வாடிக்கையாளருக்குத் திறக்கவும்' },
  openB: { en: 'The link starts working and the deadline counts down.', ta: 'இணைப்பு செயல்படத் தொடங்கும், காலக்கெடு எண்ணப்படும்.' },
  open: { en: 'Open gallery', ta: 'காட்சியகத்தைத் திற' },
  noProofs: { en: 'Upload proofs first.', ta: 'முதலில் படங்களைப் பதிவேற்றுங்கள்.' },
  notActive: { en: 'Your studio is not active, so new galleries cannot be opened. See Account.', ta: 'உங்கள் ஸ்டுடியோ செயலில் இல்லை; புதிய காட்சியகங்களைத் திறக்க முடியாது. கணக்கைப் பாருங்கள்.' },
  link: { en: 'Gallery link', ta: 'காட்சியக இணைப்பு' },
  copyLink: { en: 'Copy link', ta: 'இணைப்பை நகலெடு' },
  pin: { en: 'PIN', ta: 'PIN' },
  noPin: { en: 'No PIN: anyone with the link can open it.', ta: 'PIN இல்லை: இணைப்பு உள்ள எவரும் திறக்கலாம்.' },
  copyPin: { en: 'Copy PIN', ta: 'PIN நகலெடு' },
  qr: { en: 'QR code', ta: 'QR குறியீடு' },
  qrB: { en: 'Show it on your phone or print it on the delivery envelope.', ta: 'உங்கள் கைப்பேசியில் காட்டுங்கள் அல்லது ஒப்படைப்பு உறையில் அச்சிடுங்கள்.' },
  wa: { en: 'Message for your client', ta: 'வாடிக்கையாளருக்கான செய்தி' },
  waB: { en: 'Copy it and paste into WhatsApp, SMS or email. Language', ta: 'நகலெடுத்து WhatsApp, SMS அல்லது மின்னஞ்சலில் ஒட்டுங்கள். மொழி' },
  copyMsg: { en: 'Copy message', ta: 'செய்தியை நகலெடு' },
  copied: { en: 'Copied', ta: 'நகலெடுக்கப்பட்டது' },
  quotaDefault: { en: 'The number of photos to pick is still your studio default ({n}). Set it for this customer under Quota & deadline; until then the message asks for their favourites without a number.', ta: 'தேர்வு செய்ய வேண்டிய படங்களின் எண்ணிக்கை இன்னும் உங்கள் ஸ்டுடியோ இயல்புநிலை ({n}). எண்ணிக்கை & காலக்கெடு பகுதியில் இந்த வாடிக்கையாளருக்கு அமையுங்கள்; அதுவரை செய்தியில் எண் இருக்காது.' },
  closedNote: { en: 'The client can still view the gallery but cannot change their selection.', ta: 'வாடிக்கையாளர் காட்சியகத்தைப் பார்க்கலாம், ஆனால் தேர்வை மாற்ற முடியாது.' },
}

function message(ev: StudioEvent, studio: Studio, link: string): string {
  const due = formatDate(ev.deadline, 'en' /* Tamil switched off for now: ev.lang */, { day: 'numeric', month: 'long' })
  // Tamil switched off for now: if (ev.lang === 'ta') {
  if (false as boolean) {
    return [
      `வணக்கம் ${ev.clientNames}!`,
      // A quota nobody chose for this customer (the studio default) is not promised in the message.
      ev.quotaFromDefault ? `உங்கள் "${ev.title}" படங்கள் தயார். ஆல்பத்திற்குப் பிடித்தவற்றைத் தேர்வு செய்யுங்கள்:` : `உங்கள் "${ev.title}" படங்கள் தயார். ஆல்பத்திற்கு ${ev.quota} படங்களைத் தேர்வு செய்யுங்கள்:`,
      link,
      ev.pin ? `PIN: ${ev.pin}` : '',
      `${due}-க்குள் சமர்ப்பிக்கவும்.`,
      `— ${studio.name}`,
    ].filter(Boolean).join('\n')
  }
  return [
    `Hi ${ev.clientNames}!`,
    ev.quotaFromDefault ? `Your photos from "${ev.title}" are ready. Please pick your favourites for the album:` : `Your photos from "${ev.title}" are ready. Please pick ${ev.quota} for the album:`,
    link,
    ev.pin ? `PIN: ${ev.pin}` : '',
    `Please submit by ${due}.`,
    `— ${studio.name}`,
  ].filter(Boolean).join('\n')
}

function CopyMessageButton({ text, label, doneLabel, onCopy }: { text: string; label: string; doneLabel: string; onCopy: () => void }) {
  const [done, setDone] = useState(false)
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  return (
    <button
      type="button"
      onClick={() => {
        navigator.clipboard?.writeText(text).catch(() => {})
        if (!done) onCopy()
        setDone(true)
        window.clearTimeout(timer.current)
        timer.current = window.setTimeout(() => setDone(false), 1600)
      }}
      className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-full bg-ink px-5 text-sm font-medium text-white hover:bg-ink-3"
    >
      <Icon name={done ? 'check' : 'copy'} size={16} />{done ? doneLabel : label}
    </button>
  )
}

/** `link` overrides the /s/<code> link (a project's gallery uses /gallery/<project code>). */
export function ShareTab({ event: ev, studio, link: linkOverride }: { event: StudioEvent; studio: Studio; link?: string }) {
  const t = useT(copy)
  const lang = useLang()
  const proofCount = useStudioStore(s => s.proofs.reduce((n, p) => (p.eventId === ev.id ? n + 1 : n), 0))
  const openEvent = useStudioStore(s => s.openEvent)
  const logActivity = useStudioStore(s => s.logActivity)
  const link = linkOverride ?? galleryLink(ev)
  const notYetOpen = ev.status === 'draft' || ev.status === 'uploading'
  const msg = message(ev, studio, link)
  const dl = daysLeft(ev.deadline)

  return (
    <div className="grid grid-cols-1 gap-6 [&>*]:min-w-0">
      {notYetOpen && (
        <div className="rounded-[26px] border border-ink/[0.08] bg-white p-5 md:p-7">
          <h2 className="text-[18px] font-semibold text-ink">{t.openH}</h2>
          <p className="mt-1.5 max-w-2xl text-[13.5px] text-ink/55">{t.openB}</p>
          {!proofCount ? (
            <p className="mt-4 text-[13.5px] font-medium text-ink/70">{t.noProofs}</p>
          ) : deriveStatus(studio) !== 'active' ? (
            <p className="mt-4 rounded-xl bg-amber-50 px-3 py-2 text-[13.5px] text-amber-950">{t.notActive}</p>
          ) : (
            <div className="mt-5"><Button onClick={() => openEvent(ev.id)} icon="arrowRight">{t.open}</Button></div>
          )}
        </div>
      )}
      {ev.quotaFromDefault && ev.status !== 'archived' && <p className="rounded-2xl bg-amber-50 px-4 py-3 text-[13.5px] text-amber-950">{t.quotaDefault.replace('{n}', String(ev.quota))}</p>}
      {(ev.status === 'closed' || ev.status === 'submitted') && <p className="rounded-2xl bg-fg/[0.05] px-4 py-3 text-[13.5px] text-ink/70">{t.closedNote}</p>}

      <div className={`grid gap-6 lg:grid-cols-[1fr_280px] ${notYetOpen ? 'pointer-events-none opacity-45' : ''}`} aria-disabled={notYetOpen}>
        <div className="grid grid-cols-1 gap-6 [&>*]:min-w-0">
          <Panel title={t.link} icon="globe">
            <div className="flex items-center gap-2 rounded-2xl bg-fg/[0.04] px-4 py-3">
              <span className="min-w-0 flex-1 truncate font-mono text-[13.5px] text-ink">{link}</span>
              <CopyButton text={link} label={t.copyLink} />
            </div>
            <div className="mt-4 flex items-center gap-3 text-[13.5px]">
              <span className="t-label text-ink/45">{t.pin}</span>
              {ev.pin ? <><span className="font-mono text-[16px] font-semibold tracking-[0.2em] text-ink">{ev.pin}</span><CopyButton text={ev.pin} label={t.copyPin} /></> : <span className="text-ink/55">{t.noPin}</span>}
            </div>
            {ev.status === 'open' && <p className="mt-3 text-[12.5px] text-ink/50">{formatDate(ev.deadline, lang)} · {dl >= 0 ? `${dl}` : '0'} d</p>}
          </Panel>
          <Panel title={t.wa} subtitle={`${t.waB}: English${'' /* Tamil switched off for now: ev.lang === 'ta' ? 'தமிழ்' : 'English' */}`} icon="copy">
            <pre className="whitespace-pre-wrap rounded-2xl bg-[#e7fbe0] px-4 py-3 font-sans text-[13.5px] leading-relaxed text-ink">{msg}</pre>
            <div className="mt-4">
              <CopyMessageButton text={msg} label={t.copyMsg} doneLabel={t.copied} onCopy={() => logActivity(ev.id, 'shared', 'Copied message')} />
            </div>
          </Panel>
        </div>
        <Panel title={t.qr} icon="grid">
          <div className="flex flex-col items-center">
            <Qr text={link} size={200} label={link} />
            <p className="mt-3 text-center text-[12.5px] text-ink/50">{t.qrB}</p>
          </div>
        </Panel>
      </div>
    </div>
  )
}
