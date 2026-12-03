import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { Icon } from '../components/Icon'
import { LangToggle } from '../components/layout/Nav'
import { EAlbumPoster, EAlbumViewer } from '../components/EAlbumViewer'
import { decodeFamilyAlbum } from '../lib/familyAlbum'
import { useT } from '../lib/i18n'
import { useTitle } from '../lib/ui'

const copy = {
  from: { en: 'A wedding album, shared with family', ta: 'குடும்பத்துடன் பகிரப்பட்ட திருமண ஆல்பம்' },
  play: { en: 'Play the album', ta: 'ஆல்பத்தை இயக்கு' },
  photos: { en: 'photos', ta: 'படங்கள்' },
  hint: { en: 'Turn the sound on and sit back. Tap any photo to look closer.', ta: 'உட்கார்ந்து பாருங்கள். எந்தப் படத்தையும் தொட்டால் அருகில் பார்க்கலாம்.' },
  by: { en: 'Made by The Treasure Capture Events', ta: 'தி ட்ரெஷர் கேப்சர் ஈவென்ட்ஸ் உருவாக்கியது' },
  visit: { en: 'Visit our website', ta: 'எங்கள் இணையதளம்' },
  badTitle: { en: 'This album link is incomplete', ta: 'இந்த ஆல்பம் இணைப்பு முழுமையாக இல்லை' },
  badBody: {
    en: 'Part of the link may have been cut off when it was forwarded. Ask the couple to send it again, and open the whole link.',
    ta: 'அனுப்பும்போது இணைப்பின் ஒரு பகுதி விடுபட்டிருக்கலாம். தம்பதியிடம் மீண்டும் அனுப்பச் சொல்லி, முழு இணைப்பையும் திறக்கவும்.',
  },
}

export default function FamilyAlbum() {
  const t = useT(copy)
  const { hash } = useLocation()
  const album = useMemo(() => (hash.length > 1 ? decodeFamilyAlbum(hash) : null), [hash])
  const [open, setOpen] = useState(false)
  useTitle(album ? { en: album.spec.title || 'E-album', ta: album.spec.title || 'இ-ஆல்பம்' } : { en: 'E-album', ta: 'இ-ஆல்பம்' })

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
        {album ? (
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
