import { Icon } from './Icon'
import { formatINR, useLang } from '../lib/i18n'
import { WHO, isFeatured, poseMinutes, posePrice, poseSrc, type PoseDef } from '../lib/poses'
import { useStoredUrl } from '../lib/idbUrl'

/*
 * Pose pieces shared by the client's pose guide and the admin library /
 * shot list: the photo, its price and time, and the "how to pose" notes.
 */

const HOW = { en: 'How to pose', ta: 'எப்படி போஸ் கொடுப்பது' }
const ITEMS = { en: 'Useful items', ta: 'தேவையான பொருட்கள்' }
const NO_PHOTO = { en: 'Studio photo coming soon', ta: 'ஸ்டுடியோ படம் விரைவில்' }
const ART_SOON = { en: 'Photo coming soon', ta: 'படம் விரைவில்' }
const INCLUDED = { en: 'Included', ta: 'தொகுப்பில் உள்ளது' }
const SIGNATURE = { en: 'Signature', ta: 'சிறப்பு போஸ்' }
const MIN = { en: 'min', ta: 'நிமி' }

export function PoseImage({ pose, className = '', eager = false }: { pose: PoseDef; className?: string; eager?: boolean }) {
  const lang = useLang()
  const src = useStoredUrl(poseSrc(pose))
  if (!src && isFeatured(pose)) return <ArtComing pose={pose} className={className} />
  if (!src) return (
    <span className={`flex aspect-[3/4] w-full flex-col items-center justify-center gap-2 bg-fg/[0.05] text-ink/35 ${className}`}>
      <Icon name="camera" size={26} />
      <span className="px-3 text-center text-[11.5px] font-medium">{NO_PHOTO[lang]}</span>
    </span>
  )
  return <img src={src} alt={pose.title[lang]} width={300} height={400} loading={eager ? 'eager' : 'lazy'} decoding="async" draggable={false} className={`block aspect-[3/4] w-full select-none object-cover ${className}`} />
}

/**
 * Stand-in for a featured pose until its photo arrives: the
 * pose name on a ruby card with a gold kolam frame. Small thumbnails show the
 * motif only (container query), so the name never squeezes.
 */
function ArtComing({ pose, className }: { pose: PoseDef; className: string }) {
  const lang = useLang()
  return (
    <span
      role="img"
      aria-label={`${pose.title[lang]} · ${ART_SOON[lang]}`}
      className={`@container relative isolate flex aspect-[3/4] w-full flex-col items-center justify-center overflow-hidden bg-[radial-gradient(120%_90%_at_50%_15%,#b3123d_0%,#9f0a30_38%,#68021c_100%)] text-center ${className}`}
    >
      <svg viewBox="0 0 120 160" className="absolute inset-0 -z-10 h-full w-full text-gold-bright" fill="none" stroke="currentColor" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
        <rect x="7" y="7" width="106" height="146" rx="10" strokeOpacity="0.45" strokeWidth="0.6" />
        <rect x="11" y="11" width="98" height="138" rx="7" strokeOpacity="0.22" strokeWidth="0.4" />
        <g transform="translate(60 62)" strokeOpacity="0.55" strokeWidth="0.6">
          {[0, 45, 90, 135].map(r => <ellipse key={r} rx="9" ry="22" transform={`rotate(${r})`} />)}
          <circle r="5" />
          <circle r="27" strokeOpacity="0.3" strokeDasharray="1 2.2" />
          <circle r="34" strokeOpacity="0.16" />
        </g>
        {[[18, 18], [102, 18], [18, 142], [102, 142]].map(([x, y]) => (
          <g key={`${x}-${y}`} transform={`translate(${x} ${y})`} strokeOpacity="0.5" strokeWidth="0.5">
            <circle r="3" />
            <circle r="0.8" fill="currentColor" stroke="none" fillOpacity="0.6" />
          </g>
        ))}
      </svg>
      <span className="mt-[58%] hidden px-[9%] @[150px]:block">
        <span className="block font-display text-[clamp(15px,11cqw,26px)] leading-[1.15] text-white text-balance">{pose.title[lang]}</span>
        <span className="mt-2 block text-[clamp(9px,5.2cqw,12px)] font-medium uppercase tracking-[0.14em] text-gold-bright/80">{ART_SOON[lang]}</span>
      </span>
    </span>
  )
}

/** "Included · 5 min" or "Signature · ₹2,000 · 15 min". `hidePrice` drops the ₹ amount (public pages). */
export function PosePriceTag({ pose, dark = false, hidePrice = false, className = '' }: { pose: PoseDef; dark?: boolean; hidePrice?: boolean; className?: string }) {
  const lang = useLang()
  const price = posePrice(pose)
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[11.5px] font-semibold ${price ? 'bg-gold-soft text-gold-deep ring-1 ring-gold/30' : dark ? 'bg-white/10 text-white/75' : 'bg-fg/[0.05] text-ink/60'} ${className}`}>
      <Icon name={price ? 'gem' : 'check'} size={12} strokeWidth={2.2} />
      {price ? (hidePrice ? SIGNATURE[lang] : `${SIGNATURE[lang]} · ${formatINR(price)}`) : INCLUDED[lang]}
      <span className="opacity-50">·</span>
      {poseMinutes(pose)} {MIN[lang]}
    </span>
  )
}

export function HowToPose({ pose, compact = false, dark = false }: { pose: PoseDef; compact?: boolean; dark?: boolean }) {
  const lang = useLang()
  const muted = dark ? 'text-white/45' : 'text-ink/45'
  const body = dark ? 'text-white/80' : 'text-ink/75'
  if (!pose.steps.length && !pose.props) return null
  return (
    <div>
      {pose.steps.length > 0 && <>
      <p className={`t-label ${muted}`}>{HOW[lang]}</p>
      <dl className={`mt-3 ${compact ? 'space-y-2.5' : 'space-y-3.5'}`}>
        {pose.steps.map((s, i) => (
          <div key={i} className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-3 sm:grid-cols-[7.5rem_minmax(0,1fr)]">
            <dt className={`pt-px text-[11.5px] font-semibold uppercase tracking-[0.08em] ${dark ? 'text-ruby-bright' : 'text-ruby'}`}>{WHO[s.who][lang]}</dt>
            <dd className={`${compact ? 'text-[13.5px]' : 'text-[14.5px]'} leading-relaxed ${body}`}>{s.text[lang]}</dd>
          </div>
        ))}
      </dl>
      </>}
      {pose.props && (
        <div className={`${pose.steps.length ? 'mt-4' : ''} flex items-start gap-2.5 rounded-2xl px-3.5 py-3 ${dark ? 'bg-white/[0.06]' : 'bg-fg/[0.035]'}`}>
          <Icon name="sparkle" size={15} className={`mt-0.5 shrink-0 ${dark ? 'text-gold-bright' : 'text-gold'}`} />
          <p className={`text-[13px] leading-relaxed ${body}`}>
            <span className={`font-semibold ${dark ? 'text-white' : 'text-ink'}`}>{ITEMS[lang]}: </span>
            {pose.props[lang]}
          </p>
        </div>
      )}
    </div>
  )
}
