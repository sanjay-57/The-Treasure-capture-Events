import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { Icon } from '../components/Icon'
import { LangToggle } from '../components/layout/Nav'
import { EAlbumPoster, EAlbumViewer } from '../components/EAlbumViewer'
import { decodeFamilyAlbum, type FamilyAlbum as Album } from '../lib/familyAlbum'
import { useT } from '../lib/i18n'
import { useTitle } from '../lib/ui'
import { isLan } from '../api/mode'
import { checkPin, eventGateOpen, loadGate, type PinCheck } from '../api/auth'
import { useProofSrcs } from '../saas/blobs'
import { useStudioStore } from '../saas/store'
import type { Proof } from '../saas/types'

const copy = {
  from: { en: 'A wedding album, shared with family', ta: 'குடும்பத்துடன் பகிரப்பட்ட திருமண ஆல்பம்' },
  play: { en: 'Play the album', ta: 'ஆல்பத்தை இயக்கு' },
  photos: { en: 'photos', ta: 'படங்கள்' },
  hint: { en: 'Turn the sound on and sit back. Tap any photo to look closer.', ta: 'ஒலியை இயக்கிவிட்டு அமர்ந்து பாருங்கள். எந்தப் படத்தையும் தொட்டால் அருகில் பார்க்கலாம்.' },
  by: { en: 'Made by The Treasure Captures Events', ta: 'The Treasure Captures Events உருவாக்கியது' },
  visit: { en: 'Visit our website', ta: 'எங்கள் இணையதளம்' },
  badTitle: { en: 'This album link is incomplete', ta: 'இந்த ஆல்பம் இணைப்பு முழுமையாக இல்லை' },
  badBody: {
    en: 'Part of the link may have been cut off when it was forwarded. Ask the couple to send it again, and open the whole link.',
    ta: 'அனுப்பும்போது இணைப்பின் ஒரு பகுதி விடுபட்டிருக்கலாம். தம்பதியிடம் மீண்டும் அனுப்பச் சொல்லி, முழு இணைப்பையும் திறக்கவும்.',
  },
  pinTitle: { en: 'Enter the PIN to watch', ta: 'பார்க்க PIN-ஐ உள்ளிடுங்கள்' },
  pinBody: { en: 'The couple sent a 4-digit PIN with this link.', ta: 'இந்த இணைப்புடன் தம்பதியர் 4 இலக்க PIN அனுப்பியிருப்பார்கள்.' },
  pin: { en: 'PIN', ta: 'PIN' },
  open: { en: 'Open the album', ta: 'ஆல்பத்தைத் திற' },
  wrong: { en: 'That PIN is not right.', ta: 'PIN சரியில்லை.' },
  locked: { en: 'Too many tries. Please wait {n} minutes.', ta: 'பல முறை முயன்றீர்கள். {n} நிமிடம் காத்திருக்கவும்.' },
  offline: { en: 'Could not reach the studio. Check the connection and try again.', ta: 'ஸ்டுடியோவை அணுக முடியவில்லை. இணைப்பைச் சரிபார்த்து மீண்டும் முயலுங்கள்.' },
  goneTitle: { en: 'This album is not available', ta: 'இந்த ஆல்பம் கிடைக்கவில்லை' },
  goneBody: { en: 'The link may be old, or the album was removed. Ask the couple to send it again.', ta: 'இணைப்பு பழையதாக இருக்கலாம் அல்லது ஆல்பம் நீக்கப்பட்டிருக்கலாம். தம்பதியிடம் மீண்டும் அனுப்பச் சொல்லுங்கள்.' },
}

export default function FamilyAlbum() {
  const t = useT(copy)
  const { hash } = useLocation()
  const album = useMemo(() => (hash.length > 1 ? decodeFamilyAlbum(hash) : null), [hash])
  const [open, setOpen] = useState(false)
  useTitle(album ? { en: album.spec.title || 'E-album', ta: album.spec.title || 'மின் ஆல்பம்' } : { en: 'E-album', ta: 'மின் ஆல்பம்' })

  // Keep the link out of search engines even if someone posts it publicly.
  useEffect(() => {
    const meta = document.createElement('meta')
    meta.name = 'robots'
    meta.content = 'noindex'
    document.head.appendChild(meta)
    return () => meta.remove()
  }, [])

  return (
    <div className="theme-fixed flex min-h-[100svh] flex-col bg-[#0b0b0d] text-white">
      <header className="flex items-center justify-between px-4 py-4 sm:px-8">
        <p className="t-label text-white/50">{t.from}</p>
        <LangToggle dark />
      </header>

      <main className="flex flex-1 flex-col px-4 pb-6 sm:px-8">
        {album?.gallery ? (
          <GalleryAlbum album={album} gallery={album.gallery} />
        ) : album ? (
          <>
            <EAlbumPoster spec={album.spec} photo={album.photos[0]} className="min-h-[420px] flex-1">
              <button type="button" onClick={() => setOpen(true)} aria-label={t.play} className="group absolute inset-0 flex items-end justify-center pb-8 sm:pb-10 cursor-pointer">
                <span className="flex items-center gap-3 rounded-lg border border-black/10 bg-white py-1.5 pl-1.5 pr-5 text-[#121214] shadow-[0_8px_24px_-12px_rgba(0,0,0,0.5)] transition-colors duration-200 group-hover:bg-[#ececee] group-active:translate-y-px">
                  <span className="btn-ruby flex h-10 w-10 items-center justify-center rounded-md">
                    <Icon name="play" size={18} className="translate-x-px" />
                  </span>
                  <span className="whitespace-nowrap text-[15px] font-semibold">{t.play}</span>
                </span>
              </button>
              <p className="pointer-events-none absolute left-5 top-5 text-[12.5px] tabular-nums text-white/55 sm:left-7 sm:top-7">
                {album.photos.length} {t.photos}
                {album.spec.subtitle ? ` · ${album.spec.subtitle}` : ''}
              </p>
            </EAlbumPoster>
            <p className="mt-4 text-center text-[13.5px] text-white/55">{t.hint}</p>
            <EAlbumViewer open={open} onClose={() => setOpen(false)} spec={album.spec} photos={album.photos} />
          </>
        ) : (
          <div className="m-auto max-w-md py-20 text-center">
            <Icon name="book" size={28} className="mx-auto text-white/40" />
            <h1 className="mt-5 text-[22px] font-semibold">{t.badTitle}</h1>
            <p className="mt-3 text-[14.5px] leading-relaxed text-white/60">{t.badBody}</p>
          </div>
        )}
      </main>

      <footer className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 px-4 pb-6 text-[12.5px] text-white/45">
        <span>{t.by}</span>
        <Link to="/" className="inline-flex items-center gap-1 whitespace-nowrap text-white/70 underline-offset-4 hover:text-white hover:underline">
          {t.visit} <Icon name="arrowUpRight" size={13} />
        </Link>
      </footer>
    </div>
  )
}

const NO_PROOFS: Proof[] = []

/**
 * S4: an order's e-album made of its gallery photos. Those are private, so the page asks for
 * the gallery PIN first (the one the family uses to choose), then plays the chosen photos.
 */
function GalleryAlbum({ album, gallery }: { album: Album; gallery: string }) {
  const t = useT(copy)
  const event = useStudioStore(s => s.events.find(e => e.code === gallery))
  const all = useStudioStore(s => s.proofs)
  const [entered, setEntered] = useState(() => (isLan() ? eventGateOpen(event?.id) : !event?.pin))
  const [pin, setPin] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [loaded, setLoaded] = useState(!isLan())
  const [open, setOpen] = useState(false)

  // The brand, title and photo list a link shows before the PIN.
  useEffect(() => {
    if (!isLan()) return
    void loadGate(gallery).finally(() => setLoaded(true))
  }, [gallery])
  useEffect(() => {
    if (isLan() && event && eventGateOpen(event.id)) setEntered(true)
  }, [event])

  const proofs = useMemo(() => {
    if (!event || !entered) return NO_PROOFS
    const byId = new Map(all.filter(p => p.eventId === event.id).map(p => [p.id, p]))
    return album.photos.map(id => byId.get(id)).filter((p): p is Proof => !!p)
  }, [all, event, entered, album.photos])
  const srcs = useProofSrcs(proofs, 'full')
  const photos = useMemo(() => proofs.map(p => srcs.get(p.id)).filter((x): x is string => !!x), [proofs, srcs])

  if (!loaded) return <div className="flex-1" />
  if (!event)
    return (
      <div className="m-auto max-w-md py-20 text-center">
        <Icon name="book" size={28} className="mx-auto text-white/40" />
        <h1 className="mt-5 text-[22px] font-semibold">{t.goneTitle}</h1>
        <p className="mt-3 text-[14.5px] leading-relaxed text-white/60">{t.goneBody}</p>
      </div>
    )

  const submit = async () => {
    if (busy) return
    setBusy(true)
    setError('')
    const r: PinCheck = await checkPin(gallery, pin, event.pin)
    setBusy(false)
    if (r.ok) return setEntered(true)
    setError(r.why === 'wrong' ? t.wrong : r.why === 'locked' ? t.locked.replace('{n}', String(r.minutes)) : t.offline)
  }

  return (
    <>
      <EAlbumPoster spec={album.spec} photo={photos[0]} className="min-h-[420px] flex-1">
        {entered ? (
          <button type="button" onClick={() => setOpen(true)} aria-label={t.play} disabled={!photos.length} className="group absolute inset-0 flex items-end justify-center pb-8 sm:pb-10 cursor-pointer">
            <span className="flex items-center gap-3 rounded-lg border border-black/10 bg-white py-1.5 pl-1.5 pr-5 text-[#121214] shadow-[0_8px_24px_-12px_rgba(0,0,0,0.5)] transition-colors duration-200 group-hover:bg-[#ececee] group-active:translate-y-px">
              <span className="btn-ruby flex h-10 w-10 items-center justify-center rounded-md">
                <Icon name="play" size={18} className="translate-x-px" />
              </span>
              <span className="whitespace-nowrap text-[15px] font-semibold">{t.play}</span>
            </span>
          </button>
        ) : (
          <form
            className="absolute inset-x-4 bottom-6 mx-auto max-w-sm rounded-2xl bg-black/60 p-5 text-left backdrop-blur-md sm:bottom-10"
            onSubmit={e => {
              e.preventDefault()
              void submit()
            }}
          >
            <p className="text-[16px] font-semibold">{t.pinTitle}</p>
            <p className="mt-1 text-[13px] text-white/60">{t.pinBody}</p>
            <div className="mt-4 flex items-end gap-2">
              <label className="min-w-0 flex-1">
                <span className="sr-only">{t.pin}</span>
                <input
                  value={pin}
                  onChange={e => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  placeholder={t.pin}
                  className="block h-11 w-full rounded-xl border border-white/20 bg-white/10 px-3 font-mono text-[17px] tracking-[0.3em] text-white placeholder:tracking-normal placeholder:text-white/40 focus:border-white/60 focus:outline-none"
                />
              </label>
              <button type="submit" disabled={busy || pin.length < 4} className="btn-ruby h-11 shrink-0 cursor-pointer rounded-xl px-4 text-[14px] font-semibold disabled:opacity-50">
                {t.open}
              </button>
            </div>
            {error && (
              <p className="mt-2 text-[13px] text-[#ff9db3]" role="alert">
                {error}
              </p>
            )}
          </form>
        )}
        <p className="pointer-events-none absolute left-5 top-5 text-[12.5px] tabular-nums text-white/55 sm:left-7 sm:top-7">
          {album.photos.length} {t.photos}
          {album.spec.subtitle ? ` · ${album.spec.subtitle}` : ''}
        </p>
      </EAlbumPoster>
      {entered && <p className="mt-4 text-center text-[13.5px] text-white/55">{t.hint}</p>}
      <EAlbumViewer open={open} onClose={() => setOpen(false)} spec={album.spec} photos={photos} />
    </>
  )
}
