import { useEffect, useMemo, useState } from 'react'
import { Icon } from '../../components/Icon'
import { Button, Card } from '../../components/ui'
import { Reveal } from '../../components/motion'
import { EAlbumPoster, EAlbumViewer } from '../../components/EAlbumViewer'
import { ALBUM } from '../../lib/data'
import { useLang, useT } from '../../lib/i18n'
import { useMyOrder } from '../../lib/store'
import { FAMILY_ALBUM_MAX, familyAlbumUrl } from '../../lib/familyAlbum'
import { useTitle } from '../../lib/ui'
import { LockedPanel, PageIntro, TamilCorners, albumDefaults, albumPhotos, albumUnlocked, savedAlbum } from './shared'

const copy = {
  eyebrow: { en: 'E-album', ta: 'இ-ஆல்பம்' },
  title: { en: 'Watch your album come alive.', ta: 'உங்கள் ஆல்பம் உயிர் பெறுவதைப் பாருங்கள்.' },
  lead: {
    en: 'Your chosen photos, laid out as a wedding album you can turn page by page — the cover lifts, the camera moves into every photo, and each leaf flips on its own.',
    ta: 'நீங்கள் தேர்ந்த படங்கள் பக்கம் பக்கமாகப் புரட்டும் திருமண ஆல்பமாக — அட்டை திறக்கும், ஒவ்வொரு படத்தையும் நெருங்கிக் காட்டும், பக்கங்கள் தாமே புரளும்.',
  },
  play: { en: 'Play the e-album', ta: 'இ-ஆல்பத்தை இயக்கு' },
  photos: { en: 'photos', ta: 'படங்கள்' },
  spreads: { en: 'spreads', ta: 'பக்கங்கள்' },
  sample: { en: 'Sample layouts', ta: 'மாதிரி அமைப்புகள்' },
  sampleNote: {
    en: 'The pages here follow the sample layouts from the album studio. The real design from our album makers will replace them, and this player will show that too.',
    ta: 'இங்குள்ள பக்கங்கள் ஆல்பம் ஸ்டுடியோவின் மாதிரி அமைப்புகளைப் பின்பற்றுகின்றன. ஆல்பம் தயாரிப்பாளர்களின் உண்மையான வடிவமைப்பு வந்ததும் இங்கே அதுவே காட்டப்படும்.',
  },
  designNote: { en: 'Change the cover, paper or layout in the album studio and the e-album follows.', ta: 'ஆல்பம் ஸ்டுடியோவில் அட்டை, தாள் அல்லது அமைப்பை மாற்றினால் இ-ஆல்பமும் மாறும்.' },
  studio: { en: 'Open album studio', ta: 'ஆல்பம் ஸ்டுடியோ' },
  share: { en: 'Share with family', ta: 'குடும்பத்துடன் பகிர' },
  shareNote: {
    en: 'Send this link to parents and relatives. They can watch the e-album on any phone, no login needed. It updates when you send a new link after changing the album.',
    ta: 'இந்த இணைப்பைப் பெற்றோர், உறவினர்களுக்கு அனுப்புங்கள். எந்த ஃபோனிலும் உள்நுழையாமலே இ-ஆல்பத்தைப் பார்க்கலாம். ஆல்பத்தை மாற்றிய பின் புதிய இணைப்பை அனுப்புங்கள்.',
  },
  privacy: {
    en: 'Anyone with the link can watch, and it cannot be switched off yet. Share it only with family.',
    ta: 'இணைப்பு உள்ள எவரும் பார்க்கலாம்; இப்போதைக்கு அதை நிறுத்த முடியாது. குடும்பத்தினருடன் மட்டும் பகிருங்கள்.',
  },
  copy: { en: 'Copy link', ta: 'இணைப்பை நகலெடு' },
  copied: { en: 'Copied', ta: 'நகலெடுக்கப்பட்டது' },
  whatsapp: { en: 'Send on WhatsApp', ta: 'வாட்ஸ்அப்பில் அனுப்பு' },
  more: { en: 'More ways', ta: 'மற்ற வழிகள்' },
  message: { en: 'Watch our wedding album', ta: 'எங்கள் திருமண ஆல்பத்தைப் பாருங்கள்' },
  lockedTitle: { en: 'Choose your photos first', ta: 'முதலில் படங்களைத் தேர்ந்தெடுங்கள்' },
  lockedBody: {
    en: 'The e-album plays your own selection — it opens as soon as you submit your photo picks.',
    ta: 'இ-ஆல்பம் உங்கள் தேர்வையே காட்டும் — படத் தேர்வைச் சமர்ப்பித்தவுடன் திறக்கும்.',
  },
}

export default function EAlbum() {
  useTitle({ en: 'Your e-album', ta: 'உங்கள் இ-ஆல்பம்' })
  const t = useT(copy)
  const lang = useLang()
  const order = useMyOrder()
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const unlocked = !!order && albumUnlocked(order)

  const spec = useMemo(() => (order ? savedAlbum(order.album) ?? albumDefaults(order) : null), [order])
  const photos = useMemo(() => (order ? albumPhotos(order, lang, 6, FAMILY_ALBUM_MAX) : []), [order, lang])
  const link = useMemo(() => (spec && typeof window !== 'undefined' ? familyAlbumUrl(window.location.origin, { spec, photos }) : ''), [spec, photos])

  // Arriving on this page is the ask to watch; the poster stays behind for a replay.
  useEffect(() => {
    if (unlocked) setOpen(true)
  }, [unlocked])

  if (!order || !spec) return null

  if (!unlocked) {
    return (
      <div>
        <PageIntro eyebrow={t.eyebrow} title={t.title} />
        <LockedPanel order={order} unlockAt="ALBUM_CUSTOMIZATION" title={t.lockedTitle} body={t.lockedBody} image={{ en: 'm_couple_white', ta: 't_couple_seated' }} icon="play" />
      </div>
    )
  }

  const message = `${t.message}${spec.title ? ` · ${spec.title}` : ''}\n${link}`
  const copyLink = () => {
    navigator.clipboard?.writeText(link).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }, () => {})
  }
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function'

  const layout = ALBUM.layouts.find(l => l.key === (spec.layout ?? 'classic')) ?? ALBUM.layouts[0]
  const spreads = Math.max(1, Math.ceil(photos.length / Math.max(1, layout.cells.length)))

  return (
    <div>
      <PageIntro eyebrow={t.eyebrow} title={t.title} lead={t.lead} />

      <Reveal>
        <EAlbumPoster spec={spec} photo={photos[0]} className="h-[380px] sm:h-[460px] lg:h-[540px]">
          <button type="button" onClick={() => setOpen(true)} aria-label={t.play} className="group absolute inset-0 flex items-end justify-center pb-8 sm:pb-10 cursor-pointer">
            <span className="theme-light flex items-center gap-3 rounded-full bg-white py-2 pl-2 pr-6 text-ink shadow-[0_20px_40px_-12px_rgba(0,0,0,0.6)] transition-transform duration-500 group-hover:scale-[1.04]">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-ruby text-white">
                <Icon name="play" size={18} className="translate-x-px" />
              </span>
              <span className="text-[15px] font-semibold">{t.play}</span>
            </span>
          </button>
          <p className="pointer-events-none absolute left-5 top-5 text-[12.5px] tabular-nums text-white/55 sm:left-7 sm:top-7">
            {photos.length} {t.photos} · {spreads} {t.spreads}
          </p>
        </EAlbumPoster>
      </Reveal>

      <div className="mt-6 grid gap-5 md:grid-cols-2">
        <Reveal delay={0.05}>
          <Card className="relative h-full p-6 md:p-7">
            <TamilCorners />
            <p className="t-label text-ink/50">{t.sample}</p>
            <p className="mt-3 text-[14.5px] leading-relaxed text-ink/65">{t.sampleNote}</p>
            <p className="mt-3 text-[14.5px] leading-relaxed text-ink/65">{t.designNote}</p>
            <Button to="/dashboard/album" variant="outline" icon="arrowRight" className="mt-5">
              {t.studio}
            </Button>
          </Card>
        </Reveal>
        <Reveal delay={0.1}>
          <Card className="relative h-full p-6 md:p-7">
            <TamilCorners />
            <p className="t-label text-ink/50">{t.share}</p>
            <p className="mt-3 text-[14.5px] leading-relaxed text-ink/65">{t.shareNote}</p>
            <div className="mt-5 flex flex-wrap gap-2">
              <Button href={`https://wa.me/?text=${encodeURIComponent(message)}`} iconLeft="whatsapp" size="sm">
                {t.whatsapp}
              </Button>
              <Button onClick={copyLink} variant="outline" iconLeft={copied ? 'check' : 'copy'} size="sm">
                {copied ? t.copied : t.copy}
              </Button>
              {canShare && (
                <Button onClick={() => navigator.share({ title: spec.title || t.eyebrow, text: t.message, url: link }).catch(() => {})} variant="ghost" iconLeft="share" size="sm">
                  {t.more}
                </Button>
              )}
            </div>
            <div className="mt-4 flex items-start gap-2 text-[13px] leading-relaxed text-ink/50">
              <Icon name="lock" size={14} className="mt-[3px] shrink-0" />
              <span>{t.privacy}</span>
            </div>
          </Card>
        </Reveal>
      </div>

      <EAlbumViewer open={open} onClose={() => setOpen(false)} spec={spec} photos={photos} />
    </div>
  )
}
