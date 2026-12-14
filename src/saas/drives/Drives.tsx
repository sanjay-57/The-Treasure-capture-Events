import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Icon } from '../../components/Icon'
import { Button } from '../../components/ui'
import { relTime } from '../../pages/admin/kit'
import { useLang, useT } from '../../lib/i18n'
import { useTitle } from '../../lib/ui'
import { supportsFsa } from '../scan'
import { useCurrentStudio, useStudioStore } from '../store'
import { DRV } from './copy'
import { CalmNote, CapacityBar, CARD, CARD_LINK, Counts, DrvHeader, EASE_CLS, Eyebrow, NotSeenTag, OffsiteTag, StaleTag, StatusTag } from './parts'
import { lastSeenOf, useCatalogueUpload } from './data'
import { ScanFlow } from './ScanFlow'
import { drivesOf } from '../scope'
import { Step, StepList } from './steps'

const ORDER = { ok: 0, missing: 1, retired: 2 } as const

/** /studio/drives: every drive the studio owns. */
export default function Drives() {
  const t = useT(DRV)
  const lang = useLang()
  useTitle({ en: 'Files & Backup', ta: 'கோப்புகள் & காப்பு' })
  const studio = useCurrentStudio()
  const all = useStudioStore(s => s.drives)
  const drives = drivesOf(all, studio?.id).sort((a, b) => ORDER[a.status] - ORDER[b.status] || a.label.localeCompare(b.label, undefined, { numeric: true }))
  const [adding, setAdding] = useState(false)
  const [fsa, setFsa] = useState<boolean | null>(null)
  useEffect(() => setFsa(supportsFsa()), [])
  useCatalogueUpload(drives)
  if (!studio) return null

  return (
    <div>
      <DrvHeader
        eyebrow={t.eyebrow}
        title={t.title}
        em={t.titleEm}
        subtitle={t.subtitle}
        actions={
          <>
            <Button variant="outline" iconLeft="calendar" to="/studio/drives/events">{t.eventsBtn}</Button>
            <Button variant="outline" iconLeft="search" to="/studio/drives/search">{t.search}</Button>
            <Button variant="ink" iconLeft="plus" onClick={() => setAdding(true)}>{t.add}</Button>
          </>
        }
      />

      {fsa === false && (
        <CalmNote icon="pendrive" className="mb-6">
          {t.fsaNo}
        </CalmNote>
      )}

      {drives.length === 0 ? (
        <section className={`${CARD} p-6 md:p-8`}>
          <Eyebrow>{t.add}</Eyebrow>
          <h2 className="mt-2 font-display text-[22px] font-normal leading-tight text-ink md:text-[26px]">{t.suTitle}</h2>
          <p className="mb-6 mt-2 max-w-xl text-[14px] leading-relaxed text-ink/60">{t.suBody}</p>
          <StepList>
            <Step n={1} state="plain" title={t.su1} note={t.su1b} />
            <Step n={2} state="plain" title={t.su2} note={t.su2b} />
            <Step n={3} state="plain" title={t.su3} note={t.su3b} />
          </StepList>
          <div className="mt-6">
            <Button variant="ink" iconLeft="plus" onClick={() => setAdding(true)}>{t.add}</Button>
          </div>
        </section>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {drives.map(d => (
            <Link
              key={d.id}
              to={`/studio/drives/${d.id}`}
              className={`group flex min-h-11 flex-col gap-4 p-5 ${CARD_LINK} ${d.status === 'retired' ? 'opacity-70' : ''}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="truncate font-display text-[19px] font-normal leading-tight text-ink">{d.label}</h2>
                  <p className="mt-1 flex items-center gap-1.5 truncate text-[12px] font-medium uppercase tracking-[0.12em] text-ink/45">
                    <Icon name="mapPin" size={13} className="shrink-0" />
                    {d.kept || '—'}
                  </p>
                </div>
                <Icon name="arrowRight" size={16} className={`mt-1 shrink-0 text-ink/30 transition duration-200 ${EASE_CLS} group-hover:translate-x-0.5 group-hover:text-ruby`} />
              </div>
              <CapacityBar drive={d} />
              <Counts drive={d} />
              <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-ink/[0.08] pt-3">
                <StatusTag drive={d} />
                <StaleTag drive={d} />
                <NotSeenTag drive={d} />
                <OffsiteTag drive={d} />
                <span className="ml-auto text-[12px] text-ink/45">
                  {t.lastSeen}: {lastSeenOf(d) ? relTime(lastSeenOf(d)!, lang) : t.never}
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}

      <ScanFlow open={adding} onClose={() => setAdding(false)} studioId={studio.id} />
    </div>
  )
}
