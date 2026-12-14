import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { motion } from 'motion/react'
import { Icon } from '../../components/Icon'
import { Button, Card } from '../../components/ui'
import { EASE, Reveal } from '../../components/motion'
import { formatDate, formatDateTime, useLang, useT, type Lang } from '../../lib/i18n'
import type { PhotoRef } from '../../lib/images'
import type { Order } from '../../lib/store'
import { useProofSrcs } from '../../saas/blobs'
import { Workspace } from '../../saas/client/ClientGallery'
import { Gallery } from '../../saas/client/Gallery'
import { ProofImg } from '../../saas/client/ui'
import { galleryLink } from '../../saas/links'
import { useStudioStore } from '../../saas/store'
import { StudioTheme } from '../../saas/theme'
import type { Pick as ProofPick, Proof, Studio, StudioEvent } from '../../saas/types'
import { PageIntro, TamilCorners, albumPhotos, firstName, photoQuota, selectionClosed } from './shared'

/*
 * S4, "TTC as tenant one": an order with a gallery (order.galleryEventId) shows its real,
 * watermarked proofs from the studio photo pipeline instead of the stock frames. The choosing
 * screen is the photographers' customer gallery, embedded; picks, notes and family names live
 * on the gallery, and its submit moves the order on (server: studio.submitSelection).
 */

const EMPTY_PICKS: ProofPick[] = []
const EMPTY_PROOFS: Proof[] = []

export interface OrderGallery {
  event: StudioEvent
  studio: Studio
  proofs: Proof[]
  picks: ProofPick[]
  /** Chosen photos that still exist, in gallery order. */
  chosen: Proof[]
  /** Open, submitted or closed, with photos: the customer can look. */
  ready: boolean
}

/** The order's gallery, or undefined while it has none (the stock proofs show then). */
export function useOrderGallery(order: Order | undefined): OrderGallery | undefined {
  const eventId = order?.galleryEventId
  const event = useStudioStore(s => (eventId ? s.events.find(e => e.id === eventId) : undefined))
  const studio = useStudioStore(s => (event ? s.studios.find(x => x.id === event.studioId) : undefined))
  const all = useStudioStore(s => s.proofs)
  const picks = useStudioStore(s => (eventId ? s.picks[eventId] : undefined)) ?? EMPTY_PICKS
  const proofs = useMemo(() => (eventId ? all.filter(p => p.eventId === eventId).sort((a, b) => a.sort - b.sort) : EMPTY_PROOFS), [all, eventId])
  return useMemo(() => {
    if (!event || !studio) return undefined
    const ids = new Set(picks.map(p => p.proofId))
    const chosen = proofs.filter(p => ids.has(p.id))
    const ready = proofs.length > 0 && (event.status === 'open' || event.status === 'submitted' || event.status === 'closed')
    return { event, studio, proofs, picks, chosen, ready }
  }, [event, studio, proofs, picks])
}

/**
 * Photos for the album studio and the e-album: the gallery's chosen photos (padded with its
 * other photos) when the order has one, else the stock frames. `proofIds` travel in the
 * family e-album link, which opens the gallery's photos with its PIN.
 */
export function useOrderAlbumPhotos(order: Order | undefined, lang: Lang, min = 6, max = 18): { photos: PhotoRef[]; gallery?: OrderGallery; proofIds?: string[] } {
  const g = useOrderGallery(order)
  const srcs = useProofSrcs(g?.proofs ?? EMPTY_PROOFS, 'full')
  return useMemo(() => {
    if (!order) return { photos: [] }
    if (!g) return { photos: albumPhotos(order, lang, min, max) }
    const chosenIds = new Set(g.chosen.map(p => p.id))
    const rest = g.proofs.filter(p => !chosenIds.has(p.id))
    const proofIds = albumPhotos(order, lang, min, max, { chosen: g.chosen.map(p => p.id), rest: rest.map(p => p.id) })
    return { photos: proofIds.map(id => srcs.get(id)).filter((x): x is string => !!x), gallery: g, proofIds }
  }, [order, g, srcs, lang, min, max])
}

const copy = {
  eyebrow: { en: 'Proofing gallery', ta: 'தேர்வுக் காட்சியகம்' },
  title: { en: 'Choose the moments for your album.', ta: 'ஆல்பத்திற்கான தருணங்களைத் தேர்ந்தெடுங்கள்.' },
  lead: {
    en: 'Tap the heart on every photo you love. These are watermarked previews; your album and final files are full quality.',
    ta: 'பிடித்த படங்களில் இதயத்தைத் தொடுங்கள். இவை முத்திரையிட்ட மாதிரிகள்; ஆல்பம் முழுத் தரத்தில் வரும்.',
  },
  preparingTitle: { en: 'Your proofs are being prepared', ta: 'உங்கள் மாதிரிப் படங்கள் தயாராகின்றன' },
  preparingBody: {
    en: 'We are uploading and colour-grading your photos. You’ll get a WhatsApp the moment the gallery opens.',
    ta: 'படங்களைப் பதிவேற்றி மெருகேற்றுகிறோம். காட்சியகம் திறந்ததும் வாட்ஸ்அப்பில் சொல்வோம்.',
  },
  familyTitle: { en: 'Family can choose too', ta: 'குடும்பத்தினரும் தேர்வு செய்யலாம்' },
  familyBody: {
    en: 'Send this link and PIN to parents or siblings. Each person adds their name, and their hearts join your selection.',
    ta: 'இந்த இணைப்பையும் PIN-ஐயும் பெற்றோர், உடன்பிறந்தோருக்கு அனுப்புங்கள். ஒவ்வொருவரும் பெயரைச் சேர்த்தால், அவர்களின் தேர்வும் உங்கள் பட்டியலில் சேரும்.',
  },
  familyMsg: { en: 'Help us choose our album photos', ta: 'எங்கள் ஆல்பப் படங்களைத் தேர்வு செய்ய உதவுங்கள்' },
  whatsapp: { en: 'Send on WhatsApp', ta: 'வாட்ஸ்அப்பில் அனுப்பு' },
  copy: { en: 'Copy link', ta: 'இணைப்பை நகலெடு' },
  copied: { en: 'Copied', ta: 'நகலெடுக்கப்பட்டது' },
  doneEyebrow: { en: 'Selection submitted', ta: 'தேர்வு சமர்ப்பிக்கப்பட்டது' },
  doneTitle: { en: 'Your favourites are with our designers.', ta: 'பிடித்தவை வடிவமைப்பாளர்களிடம் உள்ளன.' },
  doneLead: { en: 'The gallery is now read-only. Need a change? Message the studio and we’ll reopen it.', ta: 'காட்சியகம் இனி பார்வைக்கு மட்டும். மாற்றம் வேண்டுமெனில் எங்களிடம் சொல்லுங்கள்.' },
  submittedOn: { en: 'Submitted', ta: 'சமர்ப்பித்தது' },
  photos: { en: 'photos', ta: 'படங்கள்' },
  designAlbum: { en: 'Design your album', ta: 'ஆல்பம் வடிவமை' },
  watchAlbum: { en: 'Watch e-album', ta: 'மின் ஆல்பம் பார்க்க' },
}

const nameKey = (code: string) => `tcs:name:${code}`
const readName = (code: string) => {
  try {
    return localStorage.getItem(nameKey(code))
  } catch {
    return null
  }
}

/** /dashboard/photos for an order with a gallery. */
export function GalleryPhotos({ order, gallery }: { order: Order; gallery: OrderGallery }) {
  const t = useT(copy)
  const lang = useLang()
  const { event, studio, proofs, picks, chosen } = gallery
  // Same key as the family link's "who is choosing", so one phone keeps one name.
  const [name, setName] = useState(() => readName(event.code) ?? firstName(order.client.name))
  const onName = (n: string) => {
    const v = n.trim().slice(0, 40)
    try {
      if (v) localStorage.setItem(nameKey(event.code), v)
      else localStorage.removeItem(nameKey(event.code))
    } catch {
      /* private mode: just not remembered */
    }
    setName(v)
  }

  // Log the open once per browser session, as the family link does.
  useEffect(() => {
    if (!gallery.ready) return
    const k = `tcs:opened:${event.code}`
    try {
      if (sessionStorage.getItem(k)) return
      sessionStorage.setItem(k, '1')
    } catch {
      return
    }
    useStudioStore.getState().logActivity(event.id, 'opened', name || undefined)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [event.id, gallery.ready])

  if (!gallery.ready)
    return (
      <div>
        <PageIntro eyebrow={t.eyebrow} title={t.title} />
        <Card className="relative flex flex-col items-center p-8 text-center md:p-12">
          <TamilCorners />
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-fg/[0.05] text-ruby">
            <Icon name="image" size={24} />
          </span>
          <h3 className="t-3 mt-5 text-balance">{t.preparingTitle}</h3>
          <p className="mt-2 max-w-md text-[14.5px] leading-relaxed text-ink/60">{t.preparingBody}</p>
        </Card>
      </div>
    )

  const closed = selectionClosed(order) || event.status !== 'open'
  if (closed) {
    const picked = new Set(chosen.map(p => p.id))
    return (
      <div>
        <PageIntro eyebrow={t.doneEyebrow} title={t.doneTitle} />
        <Reveal>
          <Card className="relative mb-8 flex flex-col gap-5 p-6 sm:flex-row sm:items-center sm:justify-between md:p-7">
            <TamilCorners />
            <div className="flex items-center gap-5">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-ruby text-white shadow-ruby">
                <Icon name="check" size={24} strokeWidth={2.2} />
              </span>
              <div className="min-w-0">
                <p className="text-[13px] text-ink/50">
                  {chosen.length} {t.photos}
                  {order.selectionSubmittedAt ? ` · ${t.submittedOn} ${formatDateTime(order.selectionSubmittedAt, lang)}` : ''}
                </p>
                <p className="mt-1 text-[13px] text-ink/50">{t.doneLead}</p>
              </div>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              <Button to="/dashboard/album/view" variant="outline" iconLeft="play">
                {t.watchAlbum}
              </Button>
              <Button to="/dashboard/album" icon="arrowRight">
                {t.designAlbum}
              </Button>
            </div>
          </Card>
        </Reveal>
        <StudioTheme studio={studio}>
          <Gallery event={event} proofs={chosen} picks={picks} picked={picked} readOnly onToggle={() => {}} onNote={() => {}} />
        </StudioTheme>
      </div>
    )
  }

  return (
    <div>
      <PageIntro eyebrow={t.eyebrow} title={t.title} lead={t.lead} />
      <FamilyCard event={event} />
      <StudioTheme studio={studio} className="mt-6">
        <Workspace studio={studio} event={{ ...event, quota: photoQuota(order) }} swipe={order.picker === 'swipe'} proofs={proofs} picks={picks} name={name} onName={onName} onLang={() => {}} embedded />
      </StudioTheme>
    </div>
  )
}

/** Link + PIN for family members, who choose with their own names. */
function FamilyCard({ event }: { event: StudioEvent }) {
  const t = useT(copy)
  const [copied, setCopied] = useState(false)
  const link = galleryLink(event.code)
  // A PIN shown as dots means this device only holds the masked copy; the link alone is still useful.
  const pin = event.pin && /^\d+$/.test(event.pin) ? event.pin : undefined
  const text = [t.familyMsg, link, pin ? `PIN: ${pin}` : ''].filter(Boolean).join('\n')
  const copyLink = () =>
    navigator.clipboard?.writeText(text).then(
      () => {
        setCopied(true)
        setTimeout(() => setCopied(false), 2000)
      },
      () => {},
    )
  return (
    <Card className="relative flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between md:p-6">
      <TamilCorners />
      <div className="min-w-0">
        <p className="t-label text-ink/50">{t.familyTitle}</p>
        <p className="mt-1.5 max-w-xl text-[14px] leading-relaxed text-ink/60">{t.familyBody}</p>
        <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px]">
          <span className="min-w-0 truncate font-mono text-ink/70">{link}</span>
          {pin && (
            <span>
              PIN <span className="font-mono font-semibold tracking-[0.2em] text-ink">{pin}</span>
            </span>
          )}
        </p>
      </div>
      <div className="flex shrink-0 flex-wrap gap-2">
        <Button href={`https://wa.me/?text=${encodeURIComponent(text)}`} iconLeft="whatsapp" size="sm">
          {t.whatsapp}
        </Button>
        <Button onClick={copyLink} variant="outline" iconLeft={copied ? 'check' : 'copy'} size="sm">
          {copied ? t.copied : t.copy}
        </Button>
      </div>
    </Card>
  )
}

const peekCopy = {
  photos: { en: 'Your event photos', ta: 'உங்கள் நிகழ்வுப் படங்கள்' },
  photosLead: { en: 'Your proofs are uploaded. Pick your favourites for the album.', ta: 'படங்கள் தயார். ஆல்பத்துக்குப் பிடித்தவற்றைத் தேருங்கள்.' },
  photosLeadDone: { en: 'Your selection is with our album designers.', ta: 'உங்கள் தேர்வு வடிவமைப்பாளர்களிடம் உள்ளது.' },
  photosLeadDelivered: { en: 'Your album is delivered. Your full photos and videos come on a pendrive.', ta: 'ஆல்பம் ஒப்படைக்கப்பட்டது. முழுப் படங்களும் வீடியோக்களும் பென்டிரைவில் வரும்.' },
  preparing: { en: 'Your proofs are being prepared. You’ll get a WhatsApp when the gallery opens.', ta: 'படங்கள் தயாராகின்றன. காட்சியகம் திறந்ததும் வாட்ஸ்அப்பில் சொல்வோம்.' },
  uploaded: { en: 'uploaded', ta: 'பதிவேற்றம்' },
  chosen: { en: 'selected', ta: 'தேர்ந்தவை' },
  more: { en: 'more', ta: 'மேலும்' },
  choose: { en: 'Select your photos', ta: 'படங்களைத் தேர்வு செய்க' },
  viewGallery: { en: 'View gallery', ta: 'காட்சியகத்தைப் பார்க்க' },
  by: { en: 'Choose by', ta: 'கடைசி நாள்' },
}

/** The overview's photos card for an order with a gallery: real thumbnails and the live count. */
export function GalleryPeek({ order, gallery }: { order: Order; gallery: OrderGallery }) {
  const t = useT(peekCopy)
  const lang = useLang()
  const { event, proofs, chosen, ready } = gallery
  const closed = selectionClosed(order) || event.status !== 'open'
  const picked = new Set(chosen.map(p => p.id))
  const shown = [...chosen, ...proofs.filter(p => !picked.has(p.id))].slice(0, 7)
  const rest = proofs.length - 3

  return (
    <Reveal className="lg:col-span-12">
      <Card className="relative p-5 sm:p-6 md:p-8">
        <TamilCorners />
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <p className="t-label text-ink/50">{t.photos}</p>
            <p className="mt-2 max-w-lg text-[15px] leading-relaxed text-ink/65">{!ready ? t.preparing : order.status === 'DELIVERED' ? t.photosLeadDelivered : closed ? t.photosLeadDone : t.photosLead}</p>
            {ready && (
              <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-ink/50">
                <span>
                  <span className="font-semibold tabular-nums text-ink">{proofs.length}</span> {t.uploaded}
                </span>
                <span>
                  <span className="font-semibold tabular-nums text-ruby">{chosen.length}</span> / {photoQuota(order)} {t.chosen}
                </span>
                {!closed && event.deadline && (
                  <span>
                    {t.by} {formatDate(event.deadline, lang, { day: 'numeric', month: 'short' })}
                  </span>
                )}
              </p>
            )}
          </div>
          {ready && (
            <Button to="/dashboard/photos" variant={closed ? 'outline' : 'ruby'} icon="arrowRight" className="shrink-0">
              {closed ? t.viewGallery : t.choose}
            </Button>
          )}
        </div>

        {ready && (
          <Link to="/dashboard/photos" className="mt-6 grid grid-cols-4 gap-1.5 sm:gap-2 lg:grid-cols-8" aria-label={closed ? t.viewGallery : t.choose}>
            {shown.map((p, i) => (
              <motion.div
                key={p.id}
                className={`group relative aspect-square overflow-hidden rounded-xl bg-fg/[0.04] sm:rounded-2xl ${i >= 3 ? 'max-lg:hidden' : ''}`}
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.7, ease: EASE, delay: 0.05 * i }}
              >
                <ProofImg proof={p} className="h-full w-full transition-transform duration-700 group-hover:scale-105" />
                {picked.has(p.id) && (
                  <span className="absolute left-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-ruby text-white shadow-soft">
                    <Icon name="heart" size={12} className="fill-white" />
                  </span>
                )}
              </motion.div>
            ))}
            {rest > 0 && (
              <div className="relative flex aspect-square flex-col items-center justify-center rounded-xl bg-ink text-white sm:rounded-2xl lg:hidden">
                <span className="font-display text-[22px] font-semibold tabular-nums sm:text-[26px]">+{rest}</span>
                <span className="text-[12px] text-white/60">{t.more}</span>
              </div>
            )}
          </Link>
        )}
      </Card>
    </Reveal>
  )
}
