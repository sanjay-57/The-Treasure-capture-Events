import { useState } from 'react'
import { Button } from '../../../components/ui'
import { useT } from '../../../lib/i18n'
import { toast, useTitle } from '../../../lib/ui'
import { TextInput } from '../../../pages/admin/kit'
import { brandLogo, useCurrentStudio, useStudioStore } from '../../store'
import { BrandingForm, brandingOf, type BrandingDraft } from '../../studio/shared'
import { Card, ScreenHeader } from './project/look'

const copy = {
  title: { en: 'Profile', ta: 'சுயவிவரம்' },
  eyebrow: { en: 'Account', ta: 'கணக்கு' },
  titleA: { en: 'Your studio,', ta: 'உங்கள் ஸ்டுடியோ,' },
  titleB: { en: 'as clients see it.', ta: 'வாடிக்கையாளர் பார்ப்பது போல.' },
  brandingB: { en: 'The preview beside the form is what your client sees when they open a gallery link.', ta: 'படிவத்தின் அருகிலுள்ள முன்னோட்டமே வாடிக்கையாளர் காட்சியக இணைப்பைத் திறக்கும்போது பார்ப்பது.' },
  sub: { en: 'Your studio name, logo and colour show on every client gallery and portal.', ta: 'உங்கள் ஸ்டுடியோ பெயர், லோகோ, நிறம் ஒவ்வொரு வாடிக்கையாளர் காட்சியகத்திலும் தளத்திலும் தெரியும்.' },
  owner: { en: 'Owner name', ta: 'உரிமையாளர் பெயர்' },
  city: { en: 'City', ta: 'நகரம்' },
  email: { en: 'Email', ta: 'மின்னஞ்சல்' },
  phone: { en: 'Login phone', ta: 'உள்நுழைவு எண்' },
  details: { en: 'Studio details', ta: 'ஸ்டுடியோ விவரங்கள்' },
  branding: { en: 'Branding', ta: 'வணிக அடையாளம்' },
  save: { en: 'Save changes', ta: 'மாற்றங்களைச் சேமி' },
  saved: { en: 'Saved', ta: 'சேமிக்கப்பட்டது' },
  needName: { en: 'Add your studio name', ta: 'ஸ்டுடியோ பெயரைச் சேர்க்கவும்' },
}

export default function Profile() {
  const t = useT(copy)
  useTitle(copy.title)
  const studio = useCurrentStudio()!
  const updateStudio = useStudioStore(s => s.updateStudio)
  const [draft, setDraft] = useState<BrandingDraft>(() => brandingOf(studio))
  const [extra, setExtra] = useState(() => ({ ownerName: studio.ownerName, city: studio.city, email: studio.email ?? '' }))
  const save = () => {
    if (!draft.name.trim()) return toast(t.needName, 'ruby')
    const name = draft.name.trim()
    updateStudio(studio.id, { ...draft, name, logoUrl: brandLogo(studio, { ...draft, name }), ownerName: extra.ownerName.trim(), city: extra.city.trim(), email: extra.email.trim() || undefined })
    toast(t.saved)
  }
  return (
    <div>
      <ScreenHeader eyebrow={`${t.title} · ${t.eyebrow}`} title={t.titleA} em={t.titleB} sub={t.sub} />
      <div className="space-y-6">
        <Card title={t.details}>
          <div className="grid gap-4 sm:grid-cols-3">
            <TextInput label={t.owner} value={extra.ownerName} onChange={v => setExtra({ ...extra, ownerName: v })} />
            <TextInput label={t.city} value={extra.city} onChange={v => setExtra({ ...extra, city: v })} />
            <TextInput label={t.email} type="email" inputMode="email" value={extra.email} onChange={v => setExtra({ ...extra, email: v })} />
          </div>
          <p className="mt-4 text-[13px] text-ink/55"><span className="mr-2 text-[11px] font-medium uppercase tracking-[0.22em] text-ink/45">{t.phone}</span><span className="tabular-nums">{studio.phone}</span></p>
        </Card>
        <Card title={t.branding}>
          <p className="-mt-1 mb-5 text-[14px] leading-[1.6] text-ink/60">{t.brandingB}</p>
          <BrandingForm value={draft} onChange={setDraft} />
        </Card>
        <div className="flex justify-end"><Button variant="ink" onClick={save}>{t.save}</Button></div>
      </div>
    </div>
  )
}
