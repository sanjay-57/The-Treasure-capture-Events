import { useRef, useState } from 'react'
import { Icon } from '../../components/Icon'
import { Button, Chip, Field, Modal, Select } from '../../components/ui'
import { eventByKey } from '../../lib/data'
import { useLang, useT } from '../../lib/i18n'
import { useStoredUrl } from '../../lib/idbUrl'
import { FAITHS, POSE_EVENTS, WHO, type Faith, type PoseDef, type Who } from '../../lib/poses'
import { POSE_REF_ACCEPT, makePoseImage } from '../../lib/poseRefs'
import { useStore } from '../../lib/store'
import { toast } from '../../lib/ui'

/*
 * Add or edit one of the studio's own poses. Saved in cms.poses; it then sits
 * in the library next to the built-in poses and can be picked in an order's
 * pose guide like any other. Tamil is optional: blank fields fall back to the
 * English text.
 */

const copy = {
  addTitle: { en: 'Add a pose', ta: 'போஸ் சேர்' },
  editTitle: { en: 'Edit pose', ta: 'போஸைத் திருத்து' },
  photo: { en: 'Photo', ta: 'படம்' },
  pick: { en: 'Choose a photo', ta: 'படத்தைத் தேர்ந்தெடு' },
  change: { en: 'Change photo', ta: 'படத்தை மாற்று' },
  photoHint: { en: 'Your own shoot works best. Any phone or camera format; it shows as a 3:4 card.', ta: 'உங்கள் சொந்தப் படம் சிறந்தது. எந்த வடிவமும் ஏற்கப்படும்; 3:4 அட்டையாகத் தெரியும்.' },
  working: { en: 'Preparing the photo…', ta: 'படம் தயாராகிறது…' },
  titleEn: { en: 'Title (English)', ta: 'தலைப்பு (ஆங்கிலம்)' },
  titleTa: { en: 'Title (Tamil)', ta: 'தலைப்பு (தமிழ்)' },
  optional: { en: 'Optional: English is shown if left blank', ta: 'விருப்பம்: காலியாக இருந்தால் ஆங்கிலம் தெரியும்' },
  events: { en: 'Events', ta: 'நிகழ்வுகள்' },
  ritual: { en: 'Ritual set', ta: 'சடங்குத் தொகுப்பு' },
  common: { en: 'Common (everyone)', ta: 'பொதுவானது (அனைவருக்கும்)' },
  steps: { en: 'How to pose', ta: 'எப்படி போஸ் கொடுப்பது' },
  who: { en: 'For', ta: 'யாருக்கு' },
  stepEn: { en: 'Step (English)', ta: 'வழிமுறை (ஆங்கிலம்)' },
  stepTa: { en: 'Step (Tamil)', ta: 'வழிமுறை (தமிழ்)' },
  addStep: { en: 'Add a step', ta: 'வழிமுறை சேர்' },
  removeStep: { en: 'Remove this step', ta: 'இந்த வழிமுறையை நீக்கு' },
  propsEn: { en: 'Keep ready (English)', ta: 'தயாராக வைக்க (ஆங்கிலம்)' },
  propsTa: { en: 'Keep ready (Tamil)', ta: 'தயாராக வைக்க (தமிழ்)' },
  save: { en: 'Save to library', ta: 'நூலகத்தில் சேமி' },
  cancel: { en: 'Cancel', ta: 'ரத்து' },
  saved: { en: 'Pose saved. Pick it in any order’s pose guide.', ta: 'போஸ் சேமிக்கப்பட்டது. எந்த ஆர்டரின் போஸ் வழிகாட்டியிலும் தேர்வு செய்யலாம்.' },
  needPhoto: { en: 'Add a photo', ta: 'படம் சேர்க்கவும்' },
  needTitle: { en: 'Add a title', ta: 'தலைப்பு சேர்க்கவும்' },
  needEvent: { en: 'Pick at least one event', ta: 'குறைந்தது ஒரு நிகழ்வைத் தேருங்கள்' },
  needStep: { en: 'Write at least one step', ta: 'குறைந்தது ஒரு வழிமுறை எழுதுங்கள்' },
  badPhoto: { en: 'That photo couldn’t be opened. Try a JPG.', ta: 'அந்தப் படம் திறக்கவில்லை. JPG முயலுங்கள்.' },
}

interface StepDraft { who: Who; en: string; ta: string }
const blankStep = (): StepDraft => ({ who: 'both', en: '', ta: '' })

export function PoseEditor({ open, pose, onClose }: { open: boolean; pose?: PoseDef; onClose: (saved?: PoseDef) => void }) {
  const t = useT(copy)
  return (
    <Modal open={open} onClose={() => onClose()} label={pose ? t.editTitle : t.addTitle} className="max-w-2xl">
      {open && <Form key={pose?.id ?? 'new'} pose={pose} onClose={onClose} />}
    </Modal>
  )
}

function Form({ pose, onClose }: { pose?: PoseDef; onClose: (saved?: PoseDef) => void }) {
  const t = useT(copy)
  const lang = useLang()
  const save = useStore(s => s.savePose)
  const input = useRef<HTMLInputElement>(null)
  const [image, setImage] = useState(pose?.image ?? '')
  const preview = useStoredUrl(image || undefined)
  const [busy, setBusy] = useState(false)
  const [titleEn, setTitleEn] = useState(pose?.title.en ?? '')
  const [titleTa, setTitleTa] = useState(pose && pose.title.ta !== pose.title.en ? pose.title.ta : '')
  const [events, setEvents] = useState<PoseDef['events']>(pose?.events ?? [])
  const [faith, setFaith] = useState<Faith | ''>(pose?.faith ?? '')
  const [steps, setSteps] = useState<StepDraft[]>(pose?.steps.map(s => ({ who: s.who, en: s.text.en, ta: s.text.ta !== s.text.en ? s.text.ta : '' })) ?? [blankStep()])
  const [propsEn, setPropsEn] = useState(pose?.props?.en ?? '')
  const [propsTa, setPropsTa] = useState(pose?.props && pose.props.ta !== pose.props.en ? pose.props.ta : '')
  const [tried, setTried] = useState(false)

  const filled = steps.filter(s => s.en.trim())
  const errors = {
    photo: !image ? t.needPhoto : '',
    title: !titleEn.trim() ? t.needTitle : '',
    events: !events.length ? t.needEvent : '',
    steps: !filled.length ? t.needStep : '',
  }
  const ok = !Object.values(errors).some(Boolean)

  const pickPhoto = async (file: File | undefined) => {
    if (!file) return
    setBusy(true)
    try {
      setImage(await makePoseImage(file))
    } catch {
      toast(t.badPhoto, 'ruby')
    }
    setBusy(false)
  }

  const submit = () => {
    setTried(true)
    if (!ok || busy) return
    const bi = (en: string, ta: string) => ({ en: en.trim(), ta: ta.trim() || en.trim() })
    const next: PoseDef = {
      id: pose?.id ?? `my-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`,
      title: bi(titleEn, titleTa),
      events,
      ...(faith ? { faith } : {}),
      steps: filled.map(s => ({ who: s.who, text: bi(s.en, s.ta) })),
      ...(propsEn.trim() ? { props: bi(propsEn, propsTa) } : {}),
      image,
      custom: true,
      ...(pose?.hidden ? { hidden: true } : {}),
    }
    save(next)
    toast(t.saved)
    onClose(next)
  }

  const setStep = (i: number, patch: Partial<StepDraft>) => setSteps(list => list.map((s, k) => (k === i ? { ...s, ...patch } : s)))
  const whoOptions = (Object.keys(WHO) as Who[]).map(k => ({ value: k, label: WHO[k][lang] }))

  return (
    <div className="p-5 pt-7 md:p-8">
      <h2 className="text-[20px] font-semibold tracking-tight text-ink">{pose ? t.editTitle : t.addTitle}</h2>

      <div className="mt-6 grid gap-6 sm:grid-cols-[10rem_minmax(0,1fr)]">
        {/* Photo */}
        <div>
          <p className="t-label mb-2 flex items-center gap-1 text-ink/55">{t.photo}<span className="text-ruby">*</span></p>
          <button
            type="button"
            onClick={() => input.current?.click()}
            disabled={busy}
            className={`relative block aspect-[3/4] w-40 max-w-full overflow-hidden rounded-2xl border border-dashed transition cursor-pointer ${tried && errors.photo ? 'border-ruby' : 'border-ink/20 hover:border-ruby/40'}`}
          >
            {preview ? (
              <img src={preview} alt="" className="h-full w-full object-cover" />
            ) : (
              <span className="flex h-full flex-col items-center justify-center gap-1.5 px-3 text-center text-[12.5px] text-ink/55">
                <Icon name={busy ? 'refresh' : 'image'} size={20} className={busy ? 'animate-spin motion-reduce:animate-none' : ''} />
                {busy ? t.working : t.pick}
              </span>
            )}
            {preview && (
              <span className="absolute inset-x-2 bottom-2 rounded-full bg-ink/70 py-1 text-center text-[11.5px] font-medium text-white">{busy ? t.working : t.change}</span>
            )}
          </button>
          <input ref={input} type="file" accept={POSE_REF_ACCEPT} className="hidden" onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; pickPhoto(f) }} />
          <p className="mt-2 text-[11.5px] leading-snug text-ink/45">{t.photoHint}</p>
        </div>

        {/* Text */}
        <div className="grid gap-4">
          <Field label={t.titleEn} value={titleEn} onChange={setTitleEn} required maxLength={80} error={tried ? errors.title : ''} />
          <Field label={t.titleTa} value={titleTa} onChange={setTitleTa} maxLength={80} hint={t.optional} />
        </div>
      </div>

      <div className="mt-6">
        <p className="t-label mb-2 flex items-center gap-1 text-ink/55">{t.events}<span className="text-ruby">*</span></p>
        <div className="flex flex-wrap gap-2">
          {POSE_EVENTS.map(e => (
            <Chip key={e} active={events.includes(e)} onClick={() => setEvents(list => (list.includes(e) ? list.filter(x => x !== e) : [...list, e]))}>
              <span className="whitespace-nowrap">{eventByKey(e)?.name[lang]}</span>
            </Chip>
          ))}
        </div>
        {tried && errors.events && <p className="mt-1.5 text-xs text-ruby">{errors.events}</p>}
      </div>

      <div className="mt-5 max-w-sm">
        <Select
          label={t.ritual}
          value={faith}
          onChange={v => setFaith(v as Faith | '')}
          options={[{ value: '', label: t.common }, ...FAITHS.map(f => ({ value: f.key, label: f.label[lang] }))]}
        />
      </div>

      <div className="mt-6">
        <p className="t-label mb-3 flex items-center gap-1 text-ink/55">{t.steps}<span className="text-ruby">*</span></p>
        <ol className="grid gap-3">
          {steps.map((s, i) => (
            <li key={i} className="rounded-2xl border hairline p-3 md:p-4">
              <div className="flex items-end gap-2">
                <div className="min-w-0 flex-1 sm:max-w-[14rem]">
                  <Select label={`${t.who} · ${i + 1}`} value={s.who} onChange={v => setStep(i, { who: v as Who })} options={whoOptions} />
                </div>
                {steps.length > 1 && (
                  <button type="button" onClick={() => setSteps(list => list.filter((_, k) => k !== i))} aria-label={t.removeStep} className="ml-auto grid h-11 w-11 place-items-center rounded-full text-ink/45 transition hover:bg-fg/[0.05] hover:text-ruby cursor-pointer">
                    <Icon name="trash" size={16} />
                  </button>
                )}
              </div>
              <div className="mt-3 grid gap-3 md:grid-cols-2">
                <Field label={t.stepEn} value={s.en} onChange={v => setStep(i, { en: v })} rows={2} maxLength={300} />
                <Field label={t.stepTa} value={s.ta} onChange={v => setStep(i, { ta: v })} rows={2} maxLength={300} hint={t.optional} />
              </div>
            </li>
          ))}
        </ol>
        {tried && errors.steps && <p className="mt-1.5 text-xs text-ruby">{errors.steps}</p>}
        {steps.length < 4 && (
          <Button variant="ghost" size="sm" iconLeft="plus" onClick={() => setSteps(list => [...list, blankStep()])} className="mt-2">{t.addStep}</Button>
        )}
      </div>

      <div className="mt-6 grid gap-3 md:grid-cols-2">
        <Field label={t.propsEn} value={propsEn} onChange={setPropsEn} maxLength={120} />
        <Field label={t.propsTa} value={propsTa} onChange={setPropsTa} maxLength={120} hint={t.optional} />
      </div>

      <div className="mt-8 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="ghost" onClick={() => onClose()}>{t.cancel}</Button>
        <Button iconLeft="check" onClick={submit} disabled={busy}>{t.save}</Button>
      </div>
    </div>
  )
}
