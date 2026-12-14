import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { Button } from '../../components/ui'
import { useT } from '../../lib/i18n'
import { toast, useTitle } from '../../lib/ui'
import { PRODUCT } from '../brand'
import { ShotcutLogo, ThemeSwitch } from '../brand/index'
import { brandLogo, initialsLogo, useCurrentStudio, useStudioStore } from '../store'
import { StudioTheme } from '../theme'
import { BrandingForm, brandingOf, type BrandingDraft } from './shared'

const copy = {
  title: { en: 'Set up your studio', ta: 'உங்கள் ஸ்டுடியோவை அமையுங்கள்' },
  h: { en: 'Make it', ta: 'உங்களுடையதாக்குங்கள்' },
  hEm: { en: 'yours.', ta: '' },
  eyebrow: { en: 'Your brand, not ours', ta: 'உங்கள் பிராண்ட், எங்களுடையது அல்ல' },
  sub: {
    en: 'Your clients see your name, logo and colour, never ours. You can change all of this later under Profile.',
    ta: 'வாடிக்கையாளர்கள் உங்கள் பெயர், லோகோ, நிறத்தையே பார்ப்பார்கள், எங்களுடையதை அல்ல. இவை அனைத்தையும் பின்னர் சுயவிவரத்தில் மாற்றலாம்.',
  },
  save: { en: 'Save and continue', ta: 'சேமித்துத் தொடர்' },
  needName: { en: 'Add your studio name', ta: 'ஸ்டுடியோ பெயரைச் சேர்க்கவும்' },
}

export default function Onboarding() {
  const t = useT(copy)
  useTitle(copy.title)
  const navigate = useNavigate()
  const studio = useCurrentStudio()
  const updateStudio = useStudioStore(s => s.updateStudio)
  const [draft, setDraft] = useState<BrandingDraft | null>(studio ? brandingOf(studio) : null)

  if (!studio || !draft) return <Navigate to="/studio/login" replace />

  const save = () => {
    if (!draft.name.trim()) return toast(t.needName, 'ruby')
    const name = draft.name.trim()
    updateStudio(studio.id, { ...draft, name, logoUrl: brandLogo(studio, { ...draft, name }), watermark: draft.watermark.trim(), onboarded: true })
    navigate('/studio', { replace: true })
  }

  return (
    <StudioTheme studio={{ accent: '#c80e2d' }} className="min-h-[100svh] bg-paper">
      <header className="flex items-center justify-between gap-4 px-5 py-4 md:px-8">
        <span aria-label={PRODUCT.name}><ShotcutLogo variant="header" /></span>
        {/* Tamil switched off on the studio side for now: <LangToggle /> */}
        <ThemeSwitch />
      </header>
      <main className="mx-auto max-w-5xl px-5 pb-24 pt-6 sm:px-8 md:pt-10">
        <p className="t-label text-ink/45">{t.eyebrow}</p>
        <h1 className="mt-2 font-display text-[30px] font-normal leading-[1.1] tracking-[-0.01em] text-ink md:text-[44px]">
          {t.h}{t.hEm && <> <em className="text-ruby">{t.hEm}</em></>}
        </h1>
        <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-ink/60 md:text-[16px]">{t.sub}</p>
        <div className="mt-8 rounded-[24px] border border-ink/[0.08] bg-white p-5 md:p-8">
          {/* The logo picker shows when signup was done without one (initials stand in). The stage beside the form is the customer's gate, live. */}
          <BrandingForm value={draft} onChange={setDraft} hideLogo={studio.logoUrl !== initialsLogo(studio.name, studio.accent)} />
          <div className="mt-8 flex justify-end border-t border-ink/[0.06] pt-6">
            <Button onClick={save} icon="arrowRight">{t.save}</Button>
          </div>
        </div>
      </main>
    </StudioTheme>
  )
}
