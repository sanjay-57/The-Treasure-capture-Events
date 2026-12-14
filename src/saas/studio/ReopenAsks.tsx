import { useNavigate } from 'react-router'
import { Icon } from '../../components/Icon'
import { Button, Modal } from '../../components/ui'
import { formatDate, useLang, useT } from '../../lib/i18n'
import { useStudioStore } from '../store'

const copy = {
  label: { en: 'Reopen request', ta: 'மீண்டும் திறக்கக் கோரிக்கை' },
  title: { en: 'A client wants to change their selection', ta: 'வாடிக்கையாளர் தேர்வை மாற்ற விரும்புகிறார்' },
  body: { en: '{names} asked you to reopen “{title}”.', ta: '“{title}” காட்சியகத்தை மீண்டும் திறக்க {names} கேட்டுள்ளனர்.' },
  asked: { en: 'Asked on', ta: 'கேட்ட நாள்' },
  open: { en: 'Open gallery', ta: 'காட்சியகத்தைத் திற' },
  later: { en: 'Later', ta: 'பிறகு' },
}

/** Popup in the studio panel when a client taps "Ask the studio to reopen" on a submitted gallery. One at a time. */
export function ReopenAsks({ studioId }: { studioId: string }) {
  const t = useT(copy)
  const lang = useLang()
  const navigate = useNavigate()
  const seeReopenAsk = useStudioStore(s => s.seeReopenAsk)
  const ev = useStudioStore(s =>
    s.events.find(e => e.studioId === studioId && e.reopenAskedAt && !e.reopenAskSeenAt && (e.status === 'submitted' || e.status === 'closed')),
  )
  if (!ev) return null
  const dismiss = () => seeReopenAsk(ev.id)
  return (
    <Modal open onClose={dismiss} label={t.label} className="max-w-md">
      <div className="p-6 md:p-8">
        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-ink/5">
          <Icon name="refresh" size={20} />
        </span>
        <h2 className="mt-4 text-[19px] font-semibold leading-snug">{t.title}</h2>
        <p className="mt-2 text-[14.5px] leading-relaxed text-ink/65">{t.body.replace('{names}', ev.clientNames || '—').replace('{title}', ev.title)}</p>
        <p className="mt-1 text-[12.5px] text-ink/45">
          {t.asked} {formatDate(ev.reopenAskedAt!, lang)}
        </p>
        <div className="mt-7 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
          <Button variant="ghost" onClick={dismiss}>
            {t.later}
          </Button>
          <Button
            onClick={() => {
              dismiss()
              navigate(`/studio/galleries/${ev.id}?tab=selection`)
            }}
          >
            {t.open}
          </Button>
        </div>
      </div>
    </Modal>
  )
}
