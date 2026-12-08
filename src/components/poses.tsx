import { Icon } from './Icon'
import { useLang } from '../lib/i18n'
import { WHO, poseSrc, type PoseDef } from '../lib/poses'
import { useStoredUrl } from '../lib/idbUrl'

/*
 * Pose pieces shared by the client's pose guide and the admin library /
 * shot list: the illustration and the "how to pose" notes.
 */

const HOW = { en: 'How to pose', ta: 'எப்படி போஸ் கொடுப்பது' }
const ITEMS = { en: 'Useful items', ta: 'தேவையான பொருட்கள்' }
const NO_PHOTO = { en: 'Studio photo coming soon', ta: 'ஸ்டுடியோ படம் விரைவில்' }

export function PoseImage({ pose, className = '', eager = false }: { pose: PoseDef; className?: string; eager?: boolean }) {
  const lang = useLang()
  const src = useStoredUrl(poseSrc(pose))
  if (!src) return (
    <span className={`flex aspect-[3/4] w-full flex-col items-center justify-center gap-2 bg-fg/[0.05] text-ink/35 ${className}`}>
      <Icon name="camera" size={26} />
      <span className="px-3 text-center text-[11.5px] font-medium">{NO_PHOTO[lang]}</span>
    </span>
  )
  return <img src={src} alt={pose.title[lang]} width={300} height={400} loading={eager ? 'eager' : 'lazy'} decoding="async" draggable={false} className={`block aspect-[3/4] w-full select-none object-cover ${className}`} />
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
