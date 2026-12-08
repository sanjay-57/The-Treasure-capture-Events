import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Icon } from '../../components/Icon'
import { Button, Modal } from '../../components/ui'
import { ROLES, districtName, eventByKey, type Worker } from '../../lib/data'
import { formatDate, useLang, useT } from '../../lib/i18n'
import { toast } from '../../lib/ui'
import { isOpenOrder, useStore, type Order } from '../../lib/store'
import { AC, Avatar, SearchInput, telHref } from './kit'

const copy = {
  title: { en: 'Assign crew', ta: 'குழுவை ஒதுக்கு' },
  sub: { en: 'Assigning sends the job details to the photographer on WhatsApp.', ta: 'ஒதுக்கினால் பணி விவரம் புகைப்படக் கலைஞருக்கு WhatsApp-ல் அனுப்பப்படும்.' },
  onJob: { en: 'On this job', ta: 'இந்தப் பணியில்' },
  none: { en: 'Nobody assigned yet.', ta: 'இன்னும் யாரும் ஒதுக்கப்படவில்லை.' },
  pick: { en: 'Team', ta: 'குழுவினர்' },
  search: { en: 'Search name, role or district', ta: 'பெயர், பணி, மாவட்டம்' },
  assign: { en: 'Assign', ta: 'ஒதுக்கு' },
  remove: { en: 'Remove from job', ta: 'பணியிலிருந்து நீக்கு' },
  removed: { en: 'removed from this job', ta: 'இந்தப் பணியிலிருந்து நீக்கப்பட்டார்' },
  call: { en: 'Call', ta: 'அழை' },
  sameDistrict: { en: 'Same district', ta: 'அதே மாவட்டம்' },
  clash: { en: 'Booked that day', ta: 'அன்று வேறு பணி' },
  active: { en: 'active', ta: 'நடப்பில்' },
  noMatch: { en: 'No team member matches.', ta: 'பொருந்தும் குழுவினர் இல்லை.' },
  everyone: { en: 'Everyone on the team is already on this job.', ta: 'குழுவில் உள்ள அனைவரும் ஏற்கனவே இந்தப் பணியில் உள்ளனர்.' },
  done: { en: 'Done', ta: 'முடிந்தது' },
}

/** Crew picker for one order: who is on the job, and who can be added (date clashes and availability flagged). */
export function CrewAssignModal({ order, onClose }: { order: Order | null; onClose: () => void }) {
  const t = useT(copy)
  return (
    <Modal open={!!order} onClose={onClose} label={t.title} className="sm:max-w-xl">
      {order && <CrewAssignBody o={order} onClose={onClose} />}
    </Modal>
  )
}

function CrewAssignBody({ o, onClose }: { o: Order; onClose: () => void }) {
  const t = useT(copy)
  const lang = useLang()
  const workers = useStore(s => s.workers)
  const orders = useStore(s => s.orders)
  const assign = useStore(s => s.assignWorker)
  const unassign = useStore(s => s.unassignWorker)
  const [q, setQ] = useState('')

  /** Per worker: open jobs elsewhere, and the job (if any) on this order's date. */
  const load = useMemo(() => {
    const m: Record<string, { active: number; clash?: Order }> = {}
    for (const x of orders) {
      if (x.id === o.id || x.status === 'DELIVERED' || !isOpenOrder(x)) continue
      for (const id of x.workerIds) {
        const e = (m[id] ??= { active: 0 })
        e.active++
        if (o.date && x.date === o.date) e.clash ??= x
      }
    }
    return m
  }, [orders, o.id, o.date])

  const onJob = o.workerIds.map(id => workers.find(w => w.id === id)).filter((w): w is Worker => !!w)
  const pool = useMemo(() => {
    const s = q.trim().toLowerCase()
    return workers
      .filter(w => !o.workerIds.includes(w.id))
      .filter(w => !s || [w.name.en, w.name.ta, ROLES[w.role].en, ROLES[w.role].ta, districtName(w.district, 'en'), districtName(w.district, 'ta')].some(v => v.toLowerCase().includes(s)))
      .sort(
        (a, b) =>
          Number(!!load[a.id]?.clash) - Number(!!load[b.id]?.clash) ||
          Number(b.available) - Number(a.available) ||
          Number(b.district === o.district) - Number(a.district === o.district) ||
          b.rating - a.rating,
      )
  }, [workers, o.workerIds, o.district, q, load])

  const doAssign = (w: Worker) => {
    assign(o.id, w.id)
    toast(`${w.name[lang]} · ${AC.waDispatched[lang]}`)
  }

  return (
    <div className="p-6 pt-7 md:p-8">
      <h2 className="pr-10 text-[20px] font-semibold tracking-tight text-ink">{t.title}</h2>
      <p className="mt-1 truncate text-[13.5px] font-medium text-ink/70">
        {o.client.name} · {eventByKey(o.eventType)?.name[lang]} · {districtName(o.district, lang)} · {o.date ? formatDate(o.date, lang, { day: 'numeric', month: 'short' }) : AC.tbc[lang]}
      </p>
      <p className="mt-1 text-[12.5px] text-ink/45">{t.sub}</p>

      <p className="t-label mb-2.5 mt-6 text-ink/40">{t.onJob} · {onJob.length}</p>
      {onJob.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-ruby/30 bg-ruby-soft/40 px-4 py-3 text-[13px] text-ruby-deep">{t.none}</p>
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2">
          <AnimatePresence initial={false}>
            {onJob.map(w => (
              <motion.li key={w.id} layout initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.96 }} className="flex items-center gap-2 rounded-2xl bg-ink py-2 pl-3 pr-1.5 text-white">
                <Avatar name={w.name[lang]} size={34} tone="ruby" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13.5px] font-semibold">{w.name[lang]}</p>
                  <p className="truncate text-[11.5px] text-white/55">{ROLES[w.role][lang]}</p>
                </div>
                <a href={telHref(w.phone)} aria-label={`${t.call} ${w.name[lang]}`} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white/60 transition hover:bg-white/10 hover:text-white md:pointer-fine:h-8 md:pointer-fine:w-8"><Icon name="phone" size={14} /></a>
                <button type="button" onClick={() => { unassign(o.id, w.id); toast(`${w.name[lang]} ${t.removed}`) }} aria-label={`${t.remove} · ${w.name[lang]}`} title={t.remove} className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-white/60 transition hover:bg-white/10 hover:text-white md:pointer-fine:h-8 md:pointer-fine:w-8">
                  <Icon name="x" size={14} />
                </button>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      )}

      <div className="mb-1 mt-6 flex items-center justify-between gap-3">
        <p className="t-label text-ink/40">{t.pick}</p>
      </div>
      {workers.length > 5 && <SearchInput value={q} onChange={setQ} placeholder={t.search} className="mb-1 mt-2" />}
      {pool.length === 0 ? (
        <p className="py-6 text-center text-[13px] text-ink/45">{q.trim() ? t.noMatch : t.everyone}</p>
      ) : (
        <ul className="divide-y divide-ink/[0.06]">
          {pool.map(w => {
            const same = w.district === o.district
            const l = load[w.id]
            const free = w.available && !l?.clash
            return (
              <motion.li key={w.id} layout="position" className="flex items-center gap-3 py-3">
                <Avatar name={w.name[lang]} size={38} tone={same ? 'soft' : 'muted'} className={free ? '' : 'opacity-55'} />
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[14px] font-semibold text-ink">
                    <span className={`truncate ${free ? '' : 'text-ink/55'}`}>{w.name[lang]}</span>
                    {same && <span className="rounded-full bg-ruby-soft px-2 py-0.5 text-[10.5px] font-semibold text-ruby-deep">{t.sameDistrict}</span>}
                    {!w.available && <span className="rounded-full bg-fg/[0.06] px-2 py-0.5 text-[10.5px] font-semibold text-ink/55">{AC.busy[lang]}</span>}
                  </p>
                  <p className="mt-0.5 truncate text-[12px] text-ink/45">
                    {ROLES[w.role][lang]} · {districtName(w.district, lang)} · ★ {w.rating.toFixed(1)}
                    {l?.active ? ` · ${l.active} ${t.active}` : ''}
                  </p>
                  {l?.clash && (
                    <p className="mt-1 flex items-center gap-1 truncate text-[11.5px] font-medium text-ruby">
                      <Icon name="calendar" size={11} className="shrink-0" />
                      <span className="truncate">{t.clash} · {l.clash.client.name}</span>
                    </p>
                  )}
                </div>
                <Button variant={free ? 'outline' : 'ghost'} size="sm" iconLeft="send" onClick={() => doAssign(w)} className="shrink-0 max-sm:px-3">{t.assign}</Button>
              </motion.li>
            )
          })}
        </ul>
      )}

      <div className="mt-5 flex justify-end">
        <Button variant="ink" onClick={onClose} className="max-sm:w-full">{t.done}</Button>
      </div>
    </div>
  )
}
