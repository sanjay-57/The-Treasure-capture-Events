import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Icon, type IconName } from '../../../components/Icon'
import { pick, useLang, useT, type Bi } from '../../../lib/i18n'
import { useTitle } from '../../../lib/ui'
import { ToolTile, type ToolKey } from '@/saas/brand/index'
import { ScreenHeader } from './project/look'

const copy = {
  title: { en: 'How it works', ta: 'எப்படிச் செயல்படுகிறது' },
  eyebrow: { en: 'Guide', ta: 'வழிகாட்டி' },
  titleA: { en: 'Three tools,', ta: 'மூன்று கருவிகள்,' },
  titleB: { en: 'one studio.', ta: 'ஒரு ஸ்டுடியோ.' },
  sub: { en: 'Select for the album photos, Poses for the shoot, and Files & Backup for your drives.', ta: 'ஆல்பப் படங்களுக்குத் தேர்வு, படப்பிடிப்புக்குப் போஸ்கள், உங்கள் டிரைவ்களுக்குக் கோப்புகள் & காப்பு.' },
  album: { en: 'Select in 4 steps', ta: '4 படிகளில் தேர்வு' },
  projects: { en: 'Events and poses', ta: 'நிகழ்வுகளும் போஸ்களும்' },
  drives: { en: 'Files & Backup', ta: 'கோப்புகள் & காப்பு' },
  open: { en: 'Open', ta: 'திற' },
}

const ALBUM: { icon: IconName; h: Bi; b: Bi }[] = [
  { icon: 'plus', h: { en: '1. Create the gallery', ta: '1. காட்சியகத்தை உருவாக்குங்கள்' }, b: { en: 'Select → New event. Give the couple’s names, phone, how many photos they pick and a choose-by date. Or create it from an event’s Overview so it is linked.', ta: 'தேர்வு → புதிய நிகழ்வு. தம்பதியர் பெயர், எண், எத்தனை படங்கள், கடைசி தேதி கொடுங்கள். அல்லது நிகழ்வின் மேலோட்டத்தில் உருவாக்கினால் இணைந்துவிடும்.' } },
  { icon: 'image', h: { en: '2. Drop the card folder in', ta: '2. கார்டு கோப்புறையை இடுங்கள்' }, b: { en: 'Small previews are made in your browser and uploaded. Your RAW files never leave your disk; the filename is the link back to them.', ta: 'சிறிய முன்னோட்டங்கள் உங்கள் உலாவியில் உருவாகிப் பதிவேறும். RAW கோப்புகள் உங்கள் வட்டை விட்டு வெளியேறாது; கோப்புப் பெயரே இணைப்பு.' } },
  { icon: 'send', h: { en: '3. Send the link', ta: '3. இணைப்பை அனுப்புங்கள்' }, b: { en: 'Open the gallery and share the link (and PIN) on WhatsApp. The couple taps hearts on the photos they want, from their phone.', ta: 'காட்சியகத்தைத் திறந்து இணைப்பையும் PIN-ஐயும் வாட்ஸ்அப்பில் பகிருங்கள். தம்பதியர் தங்கள் போனில் விரும்பும் படங்களில் இதயம் தட்டுவார்கள்.' } },
  { icon: 'check', h: { en: '4. Get the chosen photos', ta: '4. தேர்ந்த படங்களைப் பெறுங்கள்' }, b: { en: 'When they submit, the Selection tab finds the chosen RAW files on your drives and copies them into one folder. If the shoot is already in Lightroom, copy one line into its filter instead.', ta: 'சமர்ப்பித்ததும், தேர்வு தாவல் உங்கள் டிரைவ்களில் தேர்ந்த RAW கோப்புகளைக் கண்டுபிடித்து ஒரே கோப்புறைக்கு நகலெடுக்கும். படப்பிடிப்பு ஏற்கனவே Lightroom-ல் இருந்தால், அதற்குப் பதில் ஒரு வரியை அதன் வடிகட்டியில் ஒட்டுங்கள்.' } },
]

const PROJECT_STEPS: Bi[] = [
  { en: 'When a client books, tap New event and fill in their names and phone. A Select gallery is made for it.', ta: 'வாடிக்கையாளர் முன்பதிவு செய்ததும், புதிய நிகழ்வு தட்டி பெயர்களையும் எண்ணையும் நிரப்புங்கள். அதற்கு ஒரு தேர்வுக் காட்சியகம் உருவாகும்.' },
  { en: 'In the Poses tab pick the poses for the shoot and send them. Your client marks yes or no on each one.', ta: 'போஸ்கள் தாவலில் படப்பிடிப்புக்கான போஸ்களைத் தேர்ந்து அனுப்புங்கள். வாடிக்கையாளர் ஒவ்வொன்றுக்கும் ஆம் அல்லது வேண்டாம் எனக் குறிப்பார்.' },
  { en: 'After the shoot, upload previews in the Select tab and share the link with the PIN.', ta: 'படப்பிடிப்புக்குப் பிறகு தேர்வு தாவலில் முன்னோட்டங்களைப் பதிவேற்றி இணைப்பையும் PIN-ஐயும் பகிருங்கள்.' },
]

const DRIVE_STEPS: Bi[] = [
  { en: 'Plug a hard disk in, tap Add a drive and choose the drive itself. Name it and say which shelf it is kept on.', ta: 'ஹார்ட் டிஸ்கை இணைத்து, டிரைவ் சேர் தட்டி, டிரைவையே தேருங்கள். பெயரிட்டு, எந்த அலமாரியில் வைக்கப்படுகிறது என்று சொல்லுங்கள்.' },
  { en: 'The scan reads file names, sizes, dates and folders. Photos never leave the drive.', ta: 'ஸ்கேன் கோப்புப் பெயர், அளவு, தேதி, கோப்புறைகளைப் படிக்கும். படங்கள் டிரைவை விட்டு வெளியேறாது.' },
  { en: 'When a client submits, the event’s Selection tab shows which drive, shelf and folder holds each chosen file. Plug that drive in and the originals are copied into one folder.', ta: 'வாடிக்கையாளர் சமர்ப்பித்ததும், நிகழ்வின் தேர்வு தாவல் ஒவ்வொரு தேர்ந்த கோப்பும் எந்த டிரைவில், எந்த அலமாரியில், எந்தக் கோப்புறையில் உள்ளது என்று காட்டும். அந்த டிரைவை இணைத்தால் மூலக் கோப்புகள் ஒரே கோப்புறைக்கு நகலெடுக்கப்படும்.' },
  { en: 'Scan a drive again after you add a new shoot to it, so its list stays current.', ta: 'ஒரு டிரைவில் புதிய படப்பிடிப்பைச் சேர்த்த பிறகு அதை மீண்டும் ஸ்கேன் செய்யுங்கள்; அப்போதுதான் அதன் பட்டியல் புதுப்பித்த நிலையில் இருக்கும்.' },
]

/** One guide section, titled with its tool tile; the steps are numbered 01, 02… */
function Section({ tool, title, to, open, children }: { tool: ToolKey; title: string; to: string; open: string; children: ReactNode }) {
  return (
    <section className="rounded-[20px] border border-ink/[0.08] bg-white p-5 md:p-7">
      <div className="mb-6 flex items-center gap-4">
        <ToolTile tool={tool} size={48} showLabel={false} />
        <h2 className="min-w-0 flex-1 font-display text-[22px] font-normal leading-tight tracking-[-0.01em] text-ink md:text-[26px]">{title}</h2>
        <Link to={to} className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full border border-ink/15 px-4 text-[14px] font-medium text-ink transition-colors duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] hover:border-ink/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ruby">
          {open}
          <Icon name="arrowRight" size={14} />
        </Link>
      </div>
      {children}
    </section>
  )
}

const no = (i: number) => String(i + 1).padStart(2, '0')

function Steps({ items }: { items: string[] }) {
  return (
    <ol className="divide-y divide-ink/[0.06] border-t border-ink/[0.06]">
      {items.map((x, i) => (
        <li key={x} className="flex gap-4 py-4">
          <span className="w-7 shrink-0 pt-0.5 text-[12px] font-medium tabular-nums tracking-[0.18em] text-ruby">{no(i)}</span>
          <span className="text-[15px] leading-[1.6] text-ink/70">{x}</span>
        </li>
      ))}
    </ol>
  )
}

export default function How() {
  const t = useT(copy)
  const lang = useLang()
  useTitle(copy.title)
  return (
    <div>
      <ScreenHeader eyebrow={`${t.title} · ${t.eyebrow}`} title={t.titleA} em={t.titleB} sub={t.sub} />
      <div className="space-y-6">
        <Section tool="select" title={t.album} to="/studio/galleries" open={t.open}>
          <ol className="grid gap-3 sm:grid-cols-2">
            {ALBUM.map((s, i) => (
              <li key={s.h.en} className="rounded-[20px] border border-ink/[0.08] p-5">
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-medium tabular-nums tracking-[0.18em] text-ruby">{no(i)}</span>
                  <Icon name={s.icon} size={17} className="text-ink/45" />
                </div>
                <p className="mt-3 font-display text-[18px] leading-snug text-ink">{pick(lang, s.h).replace(/^\d+\.\s*/, '')}</p>
                <p className="mt-1.5 text-[14px] leading-[1.6] text-ink/60">{pick(lang, s.b)}</p>
              </li>
            ))}
          </ol>
        </Section>
        <Section tool="poses" title={t.projects} to="/studio/events" open={t.open}>
          <Steps items={PROJECT_STEPS.map(s => pick(lang, s))} />
        </Section>
        <Section tool="files" title={t.drives} to="/studio/drives" open={t.open}>
          <Steps items={DRIVE_STEPS.map(x => pick(lang, x))} />
        </Section>
      </div>
    </div>
  )
}
