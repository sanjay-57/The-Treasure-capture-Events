import { Link, Navigate, useParams } from 'react-router'
import { Icon } from '../../components/Icon'
import { useLang, useT } from '../../lib/i18n'
import { useTheme } from '../../lib/theme'
import { useSeo, useTitle } from '../../lib/ui'
import { Stage, ToolTile, type ToolKey } from '@/saas/brand/index'
import { EndCard } from './landing/EndCard'
import { Header } from './landing/Header'
import { DARK_STAGE } from './landing/ToolList'
import { Pricing } from './landing/Pricing'
import { STUDIO_SERVICES, studioServiceBySlug, studioServicePath, type ServiceSlug, type StudioService } from './services'

/**
 * A Shotcut tool page: /for-photographers/gallery | storage | poses (Select,
 * Files & Backup, Poses). Same look as the landing in both themes: header
 * (with Contact us), eyebrow + headline, hairline cards, the dark Stage, pricing
 * and the end card. Prices come from useStudioStore.plans.
 */

const TILE: Record<ServiceSlug, ToolKey> = { gallery: 'select', storage: 'files', poses: 'poses' }

const copy = {
  back: { en: 'All tools', ta: 'எல்லாக் கருவிகள்' },
  start: { en: 'Start now', ta: 'இப்போதே தொடங்குங்கள்' },
  signIn: { en: 'Sign in', ta: 'உள்நுழை' },
  how: { en: 'How it works', ta: 'எப்படிச் செயல்படுகிறது' },
  sees: { en: 'What your customer sees', ta: 'உங்கள் வாடிக்கையாளர் பார்ப்பது' },
  seesLead: { en: 'Every customer page carries your logo and name only. Nothing of ours appears on it.', ta: 'ஒவ்வொரு வாடிக்கையாளர் பக்கத்திலும் உங்கள் லோகோவும் பெயரும் மட்டுமே. எங்களுடையது எதுவும் அதில் இருக்காது.' },
  link: { en: 'Customer link', ta: 'வாடிக்கையாளர் இணைப்பு' },
  inStudio: { en: 'In your studio panel', ta: 'உங்கள் ஸ்டுடியோ பலகத்தில்' },
  limits: { en: 'Good to know', ta: 'அறிந்து கொள்ள' },
  others: { en: 'The other tools', ta: 'மற்ற கருவிகள்' },
}

export default function ServicePage() {
  const { service } = useParams()
  const s = studioServiceBySlug(service)
  if (!s) return <Navigate to="/studio" replace />
  return <Body key={s.slug} s={s} />
}

function Body({ s }: { s: StudioService }) {
  const lang = useLang()
  const t = useT(copy)
  const { dark } = useTheme()
  useTitle({ en: `${s.name.en} · Shotcut`, ta: `${s.name.ta} · Shotcut` })
  useSeo(s.tagline)
  const others = STUDIO_SERVICES.filter(x => x.slug !== s.slug)

  const ruby = dark ? 'text-[#ec2a4e]' : 'text-[#c80e2d]'
  const muted = dark ? 'text-[#f2f2f2]/60' : 'text-[#0a0a0a]/60'
  const line = dark ? 'border-[#1c1c1c]' : 'border-[#ececec]'
  const cardBg = dark ? 'bg-[#111111]' : 'bg-white'
  const gutter = 'mx-auto max-w-[1760px] px-5 sm:px-8 xl:px-[6.25vw]'

  return (
    <div className={`min-h-[100svh] font-sans ${dark ? 'bg-[#070707] text-[#f2f2f2]' : 'bg-white text-[#0a0a0a]'}`}>
      <Header dark={dark} />
      <main className={`${gutter} pt-10 lg:pt-14`}>
        <Link to="/studio" className={`inline-flex min-h-[44px] items-center gap-2 text-[14px] transition-colors duration-200 ${muted} hover:text-current`}>
          <Icon name="arrowLeft" size={14} />{t.back}
        </Link>

        <div className="mt-4 grid gap-10 lg:grid-cols-12 lg:gap-8">
          <div className="lg:col-span-6">
            <ToolTile tool={TILE[s.slug]} size={56} active showLabel={false} />
            <Eyebrow className={`mt-6 ${ruby}`}>THE SHOTCUT</Eyebrow>
            <h1 className="mt-4 font-display text-[34px] font-normal leading-[1.1] tracking-[-0.01em] lg:text-[clamp(40px,3.4vw,64px)]">{s.name[lang]}</h1>
            <p className="mt-5 max-w-2xl font-display text-[20px] leading-[1.4] lg:text-[24px]"><em className={ruby}>{s.tagline[lang]}</em></p>
            <p className={`mt-5 max-w-2xl text-[16px] leading-[1.6] ${muted}`}>{s.intro[lang]}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/studio/login" className="inline-flex h-12 items-center gap-2 rounded-full bg-[#c80e2d] px-6 text-[15px] font-medium text-white transition-colors duration-200 hover:bg-[#e0193f] active:bg-[#8e0a21]">
                {t.start} <Icon name="arrowRight" size={16} />
              </Link>
              <Link to="/studio/login" className={`inline-flex h-12 items-center rounded-full border px-6 text-[15px] transition-colors duration-200 ${line}`}>{t.signIn}</Link>
            </div>
          </div>
          <dl className="grid content-start gap-3 lg:col-span-5 lg:col-start-8 lg:pt-20">
            <div className={`rounded-[20px] border px-5 py-4 ${line} ${cardBg}`}>
              <dt className={`text-[11px] font-medium uppercase tracking-[0.22em] ${muted}`}>{t.inStudio}</dt>
              <dd className="mt-1.5 font-mono text-[14px]">{s.studioPath}</dd>
            </div>
            {s.customerLink && (
              <div className={`rounded-[20px] border px-5 py-4 ${line} ${cardBg}`}>
                <dt className={`text-[11px] font-medium uppercase tracking-[0.22em] ${muted}`}>{t.link}</dt>
                <dd className="mt-1.5 font-mono text-[14px]">{s.customerLink}</dd>
              </div>
            )}
          </dl>
        </div>

        <section className="mt-20 lg:mt-28">
          <Eyebrow className={ruby}>{s.name[lang]}</Eyebrow>
          <h2 className="mt-3 font-display text-[28px] font-normal lg:text-[40px]">{t.how}</h2>
          <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {s.steps.map((st, i) => (
              <li key={i} className={`h-full rounded-[20px] border p-6 ${line} ${cardBg}`}>
                <span className={`text-[13px] font-medium tracking-[0.18em] ${ruby}`}>{String(i + 1).padStart(2, '0')}</span>
                <h3 className="mt-4 font-display text-[20px] font-normal">{st.title[lang]}</h3>
                <p className={`mt-2 text-[15px] leading-[1.6] ${muted}`}>{st.body[lang]}</p>
              </li>
            ))}
          </ol>
        </section>

        <Stage caption="CUSTOMER VIEW" className={`mt-20 rounded-[28px] lg:mt-28 ${dark ? DARK_STAGE : ''}`}>
          <div className="px-6 pb-8 pt-14 text-white md:px-12 md:pb-12">
            <h2 className="font-display text-[28px] font-normal lg:text-[40px]">{t.sees}</h2>
            <p className="mt-3 max-w-2xl text-[16px] leading-[1.6] text-white/65">{t.seesLead}</p>
            <ul className="mt-8 grid gap-3 md:grid-cols-3">
              {s.customerSees.map((c, i) => (
                <li key={i} className="flex items-start gap-3 rounded-[20px] bg-white/[0.06] p-5 text-[15px] leading-[1.6] text-white/80">
                  <Icon name="check" size={16} className="mt-1 shrink-0 text-[#ec2a4e]" />{c[lang]}
                </li>
              ))}
            </ul>
          </div>
        </Stage>

        <section className="mt-20 lg:mt-28">
          <h2 className="font-display text-[28px] font-normal lg:text-[40px]">{t.limits}</h2>
          <ul className={`mt-8 divide-y border-y ${line} ${dark ? 'divide-[#1c1c1c]' : 'divide-[#ececec]'}`}>
            {s.limits.map((l, i) => (
              <li key={i} className={`flex items-start gap-3 py-5 text-[15px] leading-[1.6] ${muted}`}>
                <Icon name="info" size={16} className="mt-1 shrink-0 opacity-70" />{l[lang]}
              </li>
            ))}
          </ul>
        </section>
      </main>

      <Pricing dark={dark} />

      <section className={`${gutter} pb-20`}>
        <h2 className="font-display text-[28px] font-normal lg:text-[40px]">{t.others}</h2>
        <div className="mt-8 grid gap-4 md:grid-cols-2">
          {others.map(o => (
            <Link key={o.slug} to={studioServicePath(o.slug)} className={`group flex items-start gap-4 rounded-[20px] border p-6 transition-colors duration-200 ${line} ${cardBg} ${dark ? 'hover:border-[#3a3a3a]' : 'hover:border-[#0a0a0a]/25'}`}>
              <ToolTile tool={TILE[o.slug]} size={44} active={false} showLabel={false} className="shrink-0" />
              <span className="min-w-0 flex-1">
                <span className="block font-display text-[22px]">{o.name[lang]}</span>
                <span className={`mt-1.5 block text-[15px] leading-[1.6] ${muted}`}>{o.tagline[lang]}</span>
              </span>
              <Icon name="arrowUpRight" size={20} className={`shrink-0 transition-transform duration-200 group-hover:rotate-45 ${muted}`} />
            </Link>
          ))}
        </div>
      </section>

      <EndCard dark={dark} />
    </div>
  )
}

function Eyebrow({ className = '', children }: { className?: string; children: string }) {
  return (
    <p className={`flex items-center gap-3 text-[11px] font-medium uppercase tracking-[0.3em] lg:text-[12px] ${className}`}>
      <span aria-hidden="true" className="h-px w-6 bg-current" />{children}
    </p>
  )
}
