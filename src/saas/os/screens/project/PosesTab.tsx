import { useMemo, type ReactNode } from 'react'
import { PoseImage } from '../../../../components/poses'
import { Button } from '../../../../components/ui'
import { eventByKey } from '../../../../lib/data'
import { formatDate, useLang, useT } from '../../../../lib/i18n'
import { FAITHS, poseById, type PoseDef } from '../../../../lib/poses'
import { toast } from '../../../../lib/ui'
import { CopyButton } from '../../../../pages/admin/kit'
import { posesLink, shotsLink } from '../../../links'
import { activeReligion, eventKeyOf, moveId, ownFor, religionsFor, planPoses, poseProgress, projectPoseSet } from '../../../poses/logic'
import { useCurrentStudio } from '../../../store'
import { useOsSettings, useOsStore } from '../../store'
import type { PosePlan, Project } from '../../types'
import { IconBtn, Pill, SectionTitle } from '../parts'
import { useGalleryUpload } from '../PoseGallery'
import { MessageBox, clientMessage } from './ClientMessage'

/**
 * Project → Poses: pick the event type and religion, fill from the pose
 * library, trim and order, send /poses/<code>, then read the yes/no answers
 * and share the shot list (/shots/<code>). The customer page names the studio only.
 */

const copy = {
  off: { en: 'Poses are switched off for this customer. Turn them on under Overview → Features.', ta: 'இந்த வாடிக்கையாளருக்குப் போஸ்கள் அணைக்கப்பட்டுள்ளன. மேலோட்டம் → வசதிகள் பகுதியில் இயக்குங்கள்.' },
  setup: { en: 'Pose set', ta: 'போஸ் தொகுப்பு' },
  setupB: { en: 'Taken from Overview: common poses for the event, ritual poses for the religion, plus any extra categories. Your customer never sees the religion tag.', ta: 'மேலோட்டத்திலிருந்து: நிகழ்வுக்கான பொதுவான போஸ்கள், மதத்துக்கான சடங்கு போஸ்கள், கூடுதல் வகைகள். மத அடையாளம் வாடிக்கையாளருக்குத் தெரியாது.' },
  event: { en: 'Event type', ta: 'நிகழ்வு வகை' },
  religion: { en: 'Religion', ta: 'மதம்' },
  extras: { en: 'Extra', ta: 'கூடுதல்' },
  none: { en: 'Not set (common poses only)', ta: 'அமைக்கவில்லை (பொதுவான போஸ்கள் மட்டும்)' },
  noExtras: { en: 'None', ta: 'இல்லை' },
  change: { en: 'Change in Overview', ta: 'மேலோட்டத்தில் மாற்று' },
  stale: { en: 'Overview changed since this list was filled. Refill to match it (your own reordering is lost).', ta: 'பட்டியல் நிரப்பிய பின் மேலோட்டம் மாறியுள்ளது. பொருந்த மீண்டும் நிரப்புங்கள் (உங்கள் வரிசை மாற்றம் போய்விடும்).' },
  refill: { en: 'Refill', ta: 'மீண்டும் நிரப்பு' },
  msgLabel: { en: 'Poses message for your client', ta: 'வாடிக்கையாளருக்கான போஸ் செய்தி' },
  msgHint: { en: 'Copy it and paste it into WhatsApp, SMS or email.', ta: 'நகலெடுத்து WhatsApp, SMS அல்லது மின்னஞ்சலில் ஒட்டுங்கள்.' },
  copyMsg: { en: 'Copy message', ta: 'செய்தியை நகலெடு' },
  copied: { en: 'Copied', ta: 'நகலெடுக்கப்பட்டது' },
  fill: { en: 'Fill from library', ta: 'நூலகத்திலிருந்து நிரப்பு' },
  filled: { en: 'Pose list filled', ta: 'போஸ் பட்டியல் நிரப்பப்பட்டது' },
  list: { en: 'Poses to send', ta: 'அனுப்ப வேண்டிய போஸ்கள்' },
  empty: { en: 'No poses yet. Choose the event type and fill from the library.', ta: 'இன்னும் போஸ்கள் இல்லை. நிகழ்வு வகையைத் தேர்ந்து நூலகத்திலிருந்து நிரப்புங்கள்.' },
  earlier: { en: 'Move earlier', ta: 'முன்னே நகர்த்து' },
  later: { en: 'Move later', ta: 'பின்னே நகர்த்து' },
  remove: { en: 'Remove', ta: 'நீக்கு' },
  addMore: { en: 'Add from the library', ta: 'நூலகத்திலிருந்து சேர்' },
  own: { en: 'Your own poses', ta: 'உங்கள் சொந்த போஸ்கள்' },
  ownB: { en: 'Upload photos from your phone or computer, or tap one from your pose gallery to add it.', ta: 'உங்கள் போன் அல்லது கணினியிலிருந்து படங்களைப் பதிவேற்றுங்கள், அல்லது உங்கள் போஸ் தொகுப்பகத்திலிருந்து ஒன்றைத் தட்டிச் சேர்க்கவும்.' },
  fromDevice: { en: 'Upload from device', ta: 'சாதனத்திலிருந்து பதிவேற்று' },
  manage: { en: 'Manage gallery', ta: 'தொகுப்பகத்தை நிர்வகி' },
  addOne: { en: 'Add {name}', ta: '{name} சேர்' },
  send: { en: 'Send to the customer', ta: 'வாடிக்கையாளருக்கு அனுப்பு' },
  sendB: { en: 'The link opens with the event PIN. Answers save as your customer goes.', ta: 'இணைப்பு நிகழ்வு PIN-உடன் திறக்கும். வாடிக்கையாளர் பதில்கள் உடனே சேமிக்கப்படும்.' },
  sendNow: { en: 'Send poses', ta: 'போஸ்களை அனுப்பு' },
  unsend: { en: 'Take back', ta: 'திரும்பப் பெறு' },
  sentOn: { en: 'Sent', ta: 'அனுப்பியது' },
  notSent: { en: 'Not sent yet: the link shows "on their way" until you send.', ta: 'இன்னும் அனுப்பவில்லை: அனுப்பும் வரை இணைப்பு "தயாராகின்றன" எனக் காட்டும்.' },
  copy: { en: 'Copy poses link', ta: 'போஸ் இணைப்பை நகலெடு' },
  answers: { en: 'Customer answers', ta: 'வாடிக்கையாளர் பதில்கள்' },
  progress: { en: '{n} of {total} answered · {yes} yes · {no} no', ta: '{total}-ல் {n} பதில் · {yes} ஆம் · {no} வேண்டாம்' },
  submitted: { en: 'Submitted', ta: 'சமர்ப்பிக்கப்பட்டது' },
  waiting: { en: 'Waiting for the customer', ta: 'வாடிக்கையாளருக்காகக் காத்திருக்கிறது' },
  view: { en: 'View shot list', ta: 'படப் பட்டியலைப் பார்' },
  copyShots: { en: 'Copy shot list link', ta: 'படப் பட்டியல் இணைப்பை நகலெடு' },
  shotsB: { en: 'Opens on any phone with the event PIN. Swipe pose by pose, or tap the grid button to see them all.', ta: 'நிகழ்வு PIN-உடன் எந்தப் போனிலும் திறக்கும். ஒவ்வொரு போஸாக ஸ்வைப் செய்யலாம், அல்லது கட்ட பொத்தானைத் தட்டி அனைத்தையும் பார்க்கலாம்.' },
  reopen: { en: 'Let them change answers', ta: 'பதில்களை மாற்ற அனுமதி' },
  yes: { en: 'Yes', ta: 'ஆம்' },
  no: { en: 'No', ta: 'வேண்டாம்' },
}

const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ''))

export default function PosesTab({ p }: { p: Project }) {
  const t = useT(copy)
  const lang = useLang()
  const studio = useCurrentStudio()!
  const { setPosePlan, togglePoseSend, reopenPoses } = useOsStore()
  // Event type, religion and extras all come from Overview.
  const eventKey = eventKeyOf(p.type)
  const extras = p.poseExtras ?? []
  const religion = activeReligion(p)
  const askReligion = religionsFor(eventKey, extras).length > 0
  const faiths = religion ? [religion] : []
  const plan: PosePlan = p.poses ?? { faiths, eventKey, extras, ids: [], picks: {} }
  const poses = useMemo(() => planPoses(plan), [plan])
  const gallery = useOsSettings(studio.id).poses ?? []
  const fullSet = useMemo(() => projectPoseSet(eventKey, religion, extras, gallery), [eventKey, religion, extras, gallery])
  const library = useMemo(() => fullSet.filter(id => !plan.ids.includes(id)).map(id => poseById(id)).filter((x): x is PoseDef => !!x), [fullSet, plan.ids])
  const galleryLeft = gallery.filter(g => !plan.ids.includes(g.id))
  const stale = plan.ids.length > 0 && !plan.sentAt && (plan.eventKey !== eventKey || (plan.faiths[0] ?? '') !== (religion ?? '') || [...(plan.extras ?? [])].sort().join() !== [...extras].sort().join())
  const prog = poseProgress(plan)
  const link = posesLink(p.code)
  const shots = shotsLink(p.code)

  if (p.features?.poses === false) return <p className="rounded-2xl bg-fg/[0.04] px-4 py-3 text-[13.5px] text-ink/60">{t.off}</p>

  const fillFromLibrary = () => {
    const ids = fullSet
    setPosePlan(p.id, { ...plan, eventKey, faiths, extras, ids, own: ownFor(ids, gallery, plan.own), picks: Object.fromEntries(Object.entries(plan.picks).filter(([k]) => ids.includes(k))) })
    toast(t.filled)
  }
  const setIds = (ids: string[], more: PoseDef[] = []) => setPosePlan(p.id, { ...plan, ids, own: ownFor(ids, [...more, ...gallery], plan.own) })
  // Photos uploaded here go into the studio's gallery and straight onto this list.
  const up = useGalleryUpload(added => {
    const cur = useOsStore.getState().projects.find(x => x.id === p.id)?.poses ?? plan
    const ids = [...cur.ids, ...added.map(a => a.id)]
    setPosePlan(p.id, { ...cur, ids, own: ownFor(ids, [...added, ...gallery], cur.own) })
  })

  return (
    <div className="space-y-8">
      <section>
        <SectionTitle>{t.setup}</SectionTitle>
        <div className="rounded-[22px] border border-ink/[0.08] bg-white p-4 md:p-5">
          <p className="mb-4 text-[13px] text-ink/55">{t.setupB}</p>
          <dl className={`grid gap-3 ${askReligion ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>
            <Fact label={t.event} value={eventByKey(eventKey)?.name[lang] ?? p.type} />
            {askReligion && <Fact label={t.religion} value={religion ? FAITHS.find(f => f.key === religion)?.label[lang] ?? religion : t.none} />}
            <Fact label={t.extras} value={extras.length ? extras.map(k => eventByKey(k)?.name[lang] ?? k).join(', ') : t.noExtras} />
          </dl>
          <div className="mt-4 flex flex-wrap gap-2">
            {!plan.sentAt && <Button variant="ink" iconLeft="sparkle" onClick={fillFromLibrary}>{plan.ids.length ? t.refill : t.fill}</Button>}
            <Button variant="ghost" iconLeft="settings" to={`/studio/events/${p.id}?tab=overview`}>{t.change}</Button>
          </div>
          {stale && <p className="mt-3 rounded-2xl bg-amber-50 px-4 py-3 text-[13px] text-amber-900">{t.stale}</p>}
        </div>
      </section>

      <section>
        <SectionTitle action={<span className="text-[12.5px] text-ink/45">{poses.length}</span>}>{t.list}</SectionTitle>
        {poses.length === 0 ? (
          <p className="rounded-2xl bg-fg/[0.04] px-4 py-3 text-[13.5px] text-ink/60">{t.empty}</p>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
            {poses.map(x => (
              <PoseTile key={x.id} pose={x} answer={plan.picks[x.id]} labels={t}>
                <IconBtn icon="chevronLeft" label={t.earlier} onClick={() => setIds(moveId(plan.ids, x.id, -1))} />
                <IconBtn icon="chevronRight" label={t.later} onClick={() => setIds(moveId(plan.ids, x.id, 1))} />
                <IconBtn icon="trash" tone="red" label={t.remove} onClick={() => setIds(plan.ids.filter(id => id !== x.id))} />
              </PoseTile>
            ))}
          </div>
        )}
        <div className="mt-4 rounded-[22px] border border-ink/[0.08] bg-white p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-[13.5px] font-semibold text-ink">{t.own}</p>
              <p className="mt-0.5 text-[12.5px] text-ink/50">{t.ownB}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="ink" size="sm" iconLeft="plus" disabled={up.busy} onClick={up.open}>{up.busy ? up.label : t.fromDevice}</Button>
              <Button variant="ghost" size="sm" iconLeft="image" to="/studio/poses">{t.manage}</Button>
            </div>
          </div>
          {up.picker}
          {galleryLeft.length > 0 && (
            <div className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-6 lg:grid-cols-8">
              {galleryLeft.map(x => (
                <button key={x.id} type="button" onClick={() => setIds([...plan.ids, x.id])} aria-label={fill(t.addOne, { name: x.title[lang] })} title={x.title[lang]} className="group relative cursor-pointer overflow-hidden rounded-xl border border-ink/[0.08]">
                  <PoseImage pose={x} />
                  <span className="absolute inset-x-0 bottom-0 truncate bg-ink/60 px-1.5 py-1 text-[11px] font-medium text-white">+ {x.title[lang]}</span>
                </button>
              ))}
            </div>
          )}
        </div>
        {library.length > 0 && (
          <details className="mt-4 rounded-[22px] border border-ink/[0.08] bg-white p-4">
            <summary className="cursor-pointer text-[13.5px] font-semibold text-ink">{t.addMore} · {library.length}</summary>
            <div className="mt-3 flex flex-wrap gap-2">
              {library.map(x => (
                <button key={x.id} type="button" onClick={() => setIds([...plan.ids, x.id])} className="h-9 cursor-pointer rounded-full border border-ink/10 px-3.5 text-[13px] text-ink/75 hover:bg-fg/[0.04]">
                  + {x.title[lang]}
                </button>
              ))}
            </div>
          </details>
        )}
      </section>

      {plan.sentAt && (
        <section>
          <SectionTitle action={<Pill tone={plan.submittedAt ? 'green' : 'amber'}>{plan.submittedAt ? `${t.submitted} ${formatDate(plan.submittedAt, lang)}` : t.waiting}</Pill>}>{t.answers}</SectionTitle>
          <div className="rounded-[22px] border border-ink/[0.08] bg-white p-4 md:p-5">
            <p className="text-[14px] font-medium text-ink">{fill(t.progress, { n: prog.answered, total: prog.total, yes: prog.yes, no: prog.no })}</p>
            {plan.submittedAt && (
              <>
                <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center">
                  <div className="flex min-w-0 flex-1 items-center gap-1 rounded-2xl bg-fg/[0.04] py-1 pl-3.5 pr-1">
                    <span className="min-w-0 flex-1 truncate font-mono text-[13px] text-ink/80">{shots}</span>
                    <CopyButton text={shots} label={t.copyShots} />
                  </div>
                  <Button variant="ink" size="sm" iconLeft="external" onClick={() => window.open(shots, '_blank', 'noopener')}>{t.view}</Button>
                </div>
                <p className="mt-2 text-[12.5px] text-ink/50">{t.shotsB} PIN: <span className="font-mono">{p.pin}</span></p>
                <div className="mt-3">
                  <Button variant="ghost" size="sm" iconLeft="refresh" onClick={() => reopenPoses(p.id)}>{t.reopen}</Button>
                </div>
              </>
            )}
          </div>
        </section>
      )}
      <section>
        <SectionTitle action={plan.sentAt ? <Pill tone="green">{t.sentOn} {formatDate(plan.sentAt, lang)}</Pill> : undefined}>{t.send}</SectionTitle>
        <div className="rounded-[22px] border border-ink/[0.08] bg-white p-4 md:p-5">
          <p className="text-[12.5px] text-ink/50">{plan.sentAt ? t.sendB : t.notSent}</p>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="flex min-w-0 flex-1 items-center gap-1 rounded-2xl bg-fg/[0.04] py-1 pl-3.5 pr-1">
              <span className="min-w-0 flex-1 truncate font-mono text-[13px] text-ink/80">{link}</span>
              <CopyButton text={link} label={t.copy} />
            </div>
            {plan.sentAt ? (
              !plan.submittedAt && <Button variant="ghost" size="sm" onClick={() => togglePoseSend(p.id)}>{t.unsend}</Button>
            ) : (
              <Button variant="ink" size="sm" iconLeft="send" disabled={!poses.length} onClick={() => { setPosePlan(p.id, plan); togglePoseSend(p.id) }}>{t.sendNow}</Button>
            )}
          </div>
          {plan.sentAt && (
            <div className="mt-4 border-t border-ink/[0.06] pt-4">
              <MessageBox text={clientMessage('poses', p, studio.name, link, lang)} label={t.msgLabel} hint={t.msgHint} copyLabel={t.copyMsg} copiedLabel={t.copied} />
            </div>
          )}
        </div>
      </section>

    </div>
  )
}

function PoseTile({ pose, answer, labels, children }: { pose: PoseDef; answer?: 'yes' | 'no'; labels: { yes: string; no: string }; children: ReactNode }) {
  const lang = useLang()
  return (
    <figure className="overflow-hidden rounded-2xl border border-ink/[0.08] bg-white">
      <div className="relative">
        <PoseImage pose={pose} />
        {answer && <span className={`absolute left-2 top-2 rounded-full px-2 py-0.5 text-[11px] font-semibold ${answer === 'yes' ? 'bg-emerald-600 text-white' : 'bg-ink/75 text-white'}`}>{answer === 'yes' ? labels.yes : labels.no}</span>}
      </div>
      <figcaption className="p-2.5">
        <p className="line-clamp-2 text-[12.5px] font-medium leading-snug text-ink">{pose.title[lang]}</p>
        <div className="mt-1 flex justify-end">{children}</div>
      </figcaption>
    </figure>
  )
}


function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-fg/[0.04] px-3.5 py-2.5">
      <dt className="t-label text-ink/45">{label}</dt>
      <dd className="mt-1 text-[14px] font-medium text-ink">{value}</dd>
    </div>
  )
}
