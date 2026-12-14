import { Link } from 'react-router'
import { Icon } from '../../../components/Icon'
import { formatDate, useLang, useT, type Bi } from '../../../lib/i18n'
import { posesLink } from '../../links'
import { poseProgress } from '../../poses/logic'
import { STAGE_LABEL } from '../../os/WorkStepper'
import { WORK_STAGES, type WorkStage } from '../../os/types'
import { useStudioStore } from '../../store'
import type { EventStatus } from '../../types'
import { Bar, Chip, PCard, PageTitle, usePortal } from '../ui'

const copy = {
  welcome: { en: 'Welcome', ta: 'வருக' },
  sub: { en: 'Pick your album photos and choose your poses here.', ta: 'உங்கள் ஆல்பப் படங்களையும் போஸ்களையும் இங்கே தேர்வு செய்யுங்கள்.' },
  selection: { en: 'Photo selection', ta: 'புகைப்படத் தேர்வு' },
  picked: { en: 'picked', ta: 'தேர்ந்தெடுக்கப்பட்டது' },
  preparing: { en: 'Your studio is getting your photos ready. You can choose here once they open the gallery.', ta: 'உங்கள் ஸ்டுடியோ படங்களைத் தயார் செய்கிறது. காட்சியகம் திறந்ததும் இங்கே தேர்வு செய்யலாம்.' },
  selectBy: { en: 'Choose by', ta: 'கடைசி நாள்' },
  openGallery: { en: 'Open gallery', ta: 'காட்சியகத்தைத் திற' },
  work: { en: 'Where your work is', ta: 'உங்கள் வேலை நிலை' },
  nothing: { en: 'Your studio will share your photos and poses here soon.', ta: 'உங்கள் ஸ்டுடியோ விரைவில் படங்களையும் போஸ்களையும் இங்கே பகிரும்.' },
  poses: { en: 'Poses for your shoot', ta: 'படப்பிடிப்புக்கான போஸ்கள்' },
  posesAnswered: { en: 'liked so far', ta: 'இதுவரை பிடித்தவை' },
  posesDone: { en: 'Sent to the studio. Thank you!', ta: 'ஸ்டுடியோவுக்கு அனுப்பப்பட்டது. நன்றி!' },
  openPoses: { en: 'Choose poses', ta: 'போஸ்களைத் தேர்வு செய்' },
  viewPoses: { en: 'View poses', ta: 'போஸ்களைப் பார்' },
  liked: { en: 'liked', ta: 'பிடித்தவை' },
  sent: { en: 'Sent', ta: 'அனுப்பப்பட்டது' },
  documents: { en: 'Documents', ta: 'ஆவணங்கள்' },
  whatsappGroup: { en: 'WhatsApp group', ta: 'வாட்ஸ்அப் குழு' },
  whatsappGroupSub: { en: 'Chat with the studio and your family', ta: 'ஸ்டுடியோ மற்றும் குடும்பத்துடன் பேசுங்கள்' },
  step: { en: 'Step {n} of {total}', ta: '{total}-ல் படி {n}' },
}

export const EVENT_STATUS: Record<EventStatus, Bi> = {
  draft: { en: 'Being prepared', ta: 'தயாராகிறது' },
  uploading: { en: 'Being prepared', ta: 'தயாராகிறது' },
  open: { en: 'Open for your selection', ta: 'தேர்வுக்குத் திறந்துள்ளது' },
  submitted: { en: 'Selection submitted', ta: 'தேர்வு சமர்ப்பிக்கப்பட்டது' },
  closed: { en: 'Closed', ta: 'மூடப்பட்டது' },
  archived: { en: 'Archived', ta: 'காப்பகப்படுத்தப்பட்டது' },
}

const BTN =
  'mt-5 inline-flex h-11 items-center gap-2 rounded-full bg-[var(--accent)] px-5 text-[14px] font-medium text-[var(--accent-ink)] ring-1 ring-inset ring-[var(--accent-vis-ring)] transition duration-200 [transition-timing-function:cubic-bezier(0.16,1,0.3,1)] hover:brightness-110 active:scale-[0.98] motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-vis)] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0a0a0a]'

const ROW =
  'flex min-h-14 items-center gap-3 border-t border-ink/10 px-1 py-3 text-[15px] transition-colors first:border-t-0 hover:text-[var(--accent-vis-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-vis)] rounded-[4px]'

export default function Dashboard() {
  const { project, base, lang } = usePortal()
  const t = useT(copy)
  const event = useStudioStore(s => (project.galleryEventId ? s.events.find(e => e.id === project.galleryEventId) : undefined))
  const picks = useStudioStore(s => (project.galleryEventId ? (s.picks[project.galleryEventId]?.length ?? 0) : 0))

  const f = project.features
  const plan = f?.poses !== false && project.poses?.sentAt ? project.poses : undefined
  const pp = plan ? poseProgress(plan) : undefined
  const gallery = !!event && f?.gallery !== false

  return (
    <div>
      <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-ink/55">{project.name}</p>
      <div className="mt-3">
        <PageTitle title={`${t.welcome}, `} accent={`${project.greetName}.`} sub={t.sub} />
      </div>

      <PCard title={t.work} icon="clock" className="mb-4">
        <WorkLine stage={project.stage ?? 'booked'} />
      </PCard>

      {!gallery && !plan && <p className="mb-4 text-[15px] text-ink/60">{t.nothing}</p>}

      <div className="grid gap-4 sm:grid-cols-2">
        {event && gallery && (
          <PCard title={t.selection} icon="heart">
            {event.status === 'draft' || event.status === 'uploading' ? (
              <div className="flex items-start justify-between gap-3">
                <p className="text-[15px] leading-relaxed text-ink/60">{t.preparing}</p>
                <Chip tone="muted">{EVENT_STATUS[event.status][lang]}</Chip>
              </div>
            ) : (
              <>
                <div className="flex items-start justify-between gap-3">
                  <p className="font-display text-[40px] font-normal leading-none tabular-nums">
                    {picks} <span className="text-[24px] text-ink/40">/ {event.quota}</span>
                  </p>
                  <Chip tone={event.status === 'open' ? 'accent' : event.status === 'submitted' ? 'good' : 'muted'}>{EVENT_STATUS[event.status][lang]}</Chip>
                </div>
                <Bar ratio={event.quota ? picks / event.quota : 0} className="mt-4" />
                <p className="mt-2.5 text-[13.5px] text-ink/60">
                  {t.picked}
                  {event.status === 'open' && ` · ${t.selectBy} ${formatDate(event.deadline, lang)}`}
                </p>
              </>
            )}
            {event.status !== 'draft' && event.status !== 'uploading' && event.status !== 'archived' && (
              <Link to={`${base}/selection`} className={BTN}>
                {t.openGallery}
                <Icon name="arrowRight" size={16} />
              </Link>
            )}
          </PCard>
        )}

        {plan && pp && (
          <PCard title={t.poses} icon="camera">
            {plan.submittedAt ? (
              <>
                <p className="flex items-center gap-2.5 font-display text-[32px] font-normal leading-none">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--accent-vis-soft)] text-[var(--accent-vis-text)]">
                    <Icon name="check" size={18} strokeWidth={2.2} />
                  </span>
                  {t.sent}
                </p>
                <p className="mt-3 text-[13.5px] text-ink/60">{t.posesDone}</p>
              </>
            ) : (
              <>
                <p className="flex items-baseline gap-2 font-display text-[40px] font-normal leading-none tabular-nums">
                  <Icon name="heart" size={22} strokeWidth={2} className="self-center fill-[var(--accent-vis)] text-[var(--accent-vis)]" />
                  {pp.yes} <span className="text-[24px] text-ink/40">/ {pp.total}</span>
                </p>
                <Bar ratio={pp.total ? pp.yes / pp.total : 0} className="mt-4" />
                <p className="mt-2.5 text-[13.5px] text-ink/60">{t.posesAnswered}</p>
              </>
            )}
            <a href={posesLink(project.code)} className={BTN}>
              {plan.submittedAt ? t.viewPoses : t.openPoses}
              <Icon name="arrowRight" size={16} />
            </a>
          </PCard>
        )}
      </div>

      {(project.documents.length > 0 || project.whatsappGroup) && (
        <div className="mt-8">
          {project.documents.length > 0 && <p className="mb-1 text-[11px] font-medium uppercase tracking-[0.2em] text-ink/55">{t.documents}</p>}
          <div className="flex flex-col">
            {project.documents.map(d => (
              <a key={d.id} href={d.url} target="_blank" rel="noopener noreferrer" className={ROW}>
                <Icon name="external" size={17} className="shrink-0 text-ink/50" />
                <span className="min-w-0 flex-1 truncate">{d.name}</span>
                <Icon name="arrowRight" size={16} className="shrink-0 text-ink/40" />
              </a>
            ))}
            {project.whatsappGroup && (
              <a href={project.whatsappGroup} target="_blank" rel="noopener noreferrer" className={ROW}>
                <Icon name="whatsapp" size={18} className="shrink-0 text-ink/50" />
                <span className="min-w-0 flex-1">
                  <span className="block">{t.whatsappGroup}</span>
                  <span className="block text-[13px] text-ink/50">{t.whatsappGroupSub}</span>
                </span>
                <Icon name="arrowRight" size={16} className="shrink-0 text-ink/40" />
              </a>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

/** The 8 work steps as one line: done steps and the current one lit in the studio colour. */
function WorkLine({ stage }: { stage: WorkStage }) {
  const lang = useLang()
  const t = useT(copy)
  const cur = Math.max(0, WORK_STAGES.indexOf(stage))
  return (
    <div>
      <p className="font-display text-[22px] font-normal leading-tight">
        <em className="text-[var(--accent-vis-text)]">{STAGE_LABEL[WORK_STAGES[cur]][lang]}</em>
      </p>
      <p className="mt-1 text-[13px] text-ink/50">{t.step.replace('{n}', String(cur + 1)).replace('{total}', String(WORK_STAGES.length))}</p>
      <ol className="no-scrollbar -mx-1 mt-5 flex overflow-x-auto px-1 pb-1" aria-label={t.work} data-lenis-prevent>
        {WORK_STAGES.map((s, i) => {
          const done = i < cur
          const now = i === cur
          return (
            <li key={s} className="relative flex min-w-[84px] flex-1 flex-col items-center" aria-current={now ? 'step' : undefined}>
              {i > 0 && <span className={`absolute right-1/2 top-[11px] h-px w-full ${i <= cur ? 'bg-[var(--accent-vis)]' : 'bg-[rgba(255,255,255,0.12)]'}`} aria-hidden="true" />}
              <span
                className={`relative z-10 flex h-[22px] w-[22px] items-center justify-center rounded-full ${
                  done ? 'bg-[var(--accent-vis)] text-[var(--accent-vis-ink)]' : now ? 'bg-[#0a0a0a] ring-2 ring-[var(--accent-vis)]' : 'bg-[#0a0a0a] ring-1 ring-[rgba(255,255,255,0.18)]'
                }`}
              >
                {done ? <Icon name="check" size={12} strokeWidth={2.6} /> : now ? <span className="h-2 w-2 rounded-full bg-[var(--accent-vis)]" /> : null}
              </span>
              <span className={`mt-2 block px-1 text-center text-[11.5px] leading-tight ${now ? 'font-medium text-ink' : done ? 'text-ink/70' : 'text-ink/40'}`}>{STAGE_LABEL[s][lang]}</span>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
