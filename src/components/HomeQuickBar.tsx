import { Link } from 'react-router'
import { Icon, type IconName } from './Icon'
import { Container } from './ui'
import { Reveal } from './motion'
import { useLang, useT } from '../lib/i18n'
import { useStore } from '../lib/store'
import { WA_HELLO, waLink } from '../lib/phone'

const copy = {
  label: { en: 'Quick actions', ta: 'விரைவுச் செயல்கள்' },
  dates: { en: 'Check a date', ta: 'தேதி பார்க்க' },
  book: { en: 'Book in 2 min', ta: '2 நிமிட முன்பதிவு' },
  packages: { en: 'Packages', ta: 'தொகுப்புகள்' },
  gallery: { en: 'Our work', ta: 'எங்கள் படங்கள்' },
  call: { en: 'Call us', ta: 'அழைக்க' },
  whatsapp: { en: 'WhatsApp', ta: 'வாட்ஸ்அப்' },
  minnal: { en: 'Ask Minnal', ta: 'மின்னலிடம் கேள்' },
}

/** Opens the floating Minnal assistant (see MinnalAssistant). */
export const openMinnal = () => window.dispatchEvent(new CustomEvent('minnal:open'))

/**
 * The home page's quick action bar, right under the hero: the things most visitors came
 * for, one tap each. Scrolls sideways on phones rather than wrapping.
 */
export function HomeQuickBar() {
  const t = useT(copy)
  const lang = useLang()
  const studio = useStore(s => s.cms.studio)
  const items: { icon: IconName; label: string; to?: string; href?: string; onClick?: () => void; ruby?: boolean; external?: boolean }[] = [
    { icon: 'calendar', label: t.dates, to: '/book', ruby: true },
    { icon: 'sparkle', label: t.book, to: '/book' },
    { icon: 'gem', label: t.packages, to: '/services' },
    { icon: 'image', label: t.gallery, to: '/gallery' },
    { icon: 'phone', label: t.call, href: `tel:${studio.phone.replace(/\s/g, '')}` },
    { icon: 'whatsapp', label: t.whatsapp, href: waLink(studio.whatsapp, WA_HELLO[lang]), external: true },
    { icon: 'mic', label: t.minnal, onClick: openMinnal },
  ]
  const cls = (ruby?: boolean) =>
    `flex h-12 shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-full px-4 text-[14px] font-semibold transition-[background-color,color,transform] duration-200 hover:-translate-y-0.5 ${
      ruby ? 'btn-ruby' : 'bg-white text-ink ring-1 ring-ink/10 hover:text-ruby shadow-[0_1px_2px_rgba(0,0,0,0.05)]'
    }`
  return (
    <section aria-label={t.label} className="relative z-10 py-6 md:py-8">
      <Container wide>
        <Reveal>
          <nav aria-label={t.label} className="-mx-1 flex gap-2.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none] md:flex-wrap md:justify-center md:overflow-visible">
            {items.map(i => {
              const inner = <><Icon name={i.icon} size={16} className={i.ruby ? '' : 'text-ruby'} />{i.label}</>
              if (i.to) return <Link key={i.label} to={i.to} className={cls(i.ruby)}>{inner}</Link>
              if (i.href) return <a key={i.label} href={i.href} {...(i.external ? { target: '_blank', rel: 'noopener' } : {})} className={cls(i.ruby)}>{inner}</a>
              return <button key={i.label} type="button" onClick={i.onClick} className={cls(i.ruby)}>{inner}</button>
            })}
          </nav>
        </Reveal>
      </Container>
    </section>
  )
}
