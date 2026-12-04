import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Icon } from './Icon'
import { Container, Eyebrow } from './ui'
import { Reveal } from './motion'
import { useLang, useT } from '../lib/i18n'
import { carry } from './doodle/carry'
import { LEAD_DAYS, muhurthamDetail, muhurthamsInMonth, type Muhurtham } from '../lib/muhurtham'
import { useStore } from '../lib/store'

/*
 * Home page: this month's muhurtham days, read from the table in
 * lib/muhurtham.ts, so it changes by itself each month. Once this month's last
 * muhurtham has passed it shows next month's. Worked out after the page loads
 * (the page is pre-rendered, and "today" must be the guest's, not the build's).
 */

const copy = {
  eyebrow: { en: 'Subha muhurtham', ta: 'சுப முகூர்த்தம்' },
  title: { en: 'Muhurtham days in {month}', ta: '{month} முகூர்த்த நாட்கள்' },
  lead: { en: 'These dates fill first. A free e-invitation and e-album come with every booking.', ta: 'இந்த நாட்கள் முதலில் நிரம்பும். ஒவ்வொரு முன்பதிவிலும் இலவச மின் அழைப்பிதழும் மின் ஆல்பமும் உண்டு.' },
  book: { en: 'Book your date', ta: 'உங்கள் நாளை முன்பதிவு செய்யுங்கள்' },
  past: { en: 'Gone', ta: 'முடிந்தது' },
  soon: { en: 'Too close to book online · WhatsApp us', ta: 'இணையத்தில் பதிய நாள் குறைவு · WhatsApp செய்யுங்கள்' },
  pick: { en: 'Book this day', ta: 'இந்த நாளைப் பதிவு செய்' },
}

/** Today in India, as YYYY-MM-DD. */
const todayIST = () => new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10)

/**
 * This month's muhurtham days, or next month's once none of this month's can
 * still be booked online (`from`: the earliest bookable date; defaults to today).
 */
export function muhurthamMonth(today: string, from = today): { year: number; month: number; days: Muhurtham[] } {
  let year = Number(today.slice(0, 4))
  let month = Number(today.slice(5, 7))
  let days = muhurthamsInMonth(year, month)
  if (!days.some(d => d.date >= from)) {
    month = month === 12 ? 1 : month + 1
    if (month === 1) year++
    days = muhurthamsInMonth(year, month)
  }
  return { year, month, days }
}

export function MuhurthamMonth() {
  const lang = useLang()
  const t = useT(copy)
  const whatsapp = useStore(s => s.cms.studio.whatsapp)
  const [today, setToday] = useState('')
  useEffect(() => setToday(todayIST()), [])
  if (!today) return null
  // Online booking opens LEAD_DAYS ahead; nearer muhurthams are a WhatsApp away.
  const earliest = new Date(Date.parse(`${today}T00:00:00Z`) + LEAD_DAYS * 864e5).toISOString().slice(0, 10)
  const { year, month, days } = muhurthamMonth(today, earliest)
  if (!days.length) return null
  const loc = lang === 'ta' ? 'ta-IN' : 'en-IN'
  const wa = `https://wa.me/${whatsapp.replace(/\D/g, '')}`
  const monthName = new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString(loc, { month: 'long', timeZone: 'UTC' })

  return (
    <section className="py-14 md:py-20">
      <Container>
        <Reveal className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
          <div className="max-w-xl">
            <Eyebrow>{t.eyebrow}</Eyebrow>
            <h2 className="mt-3 font-display text-[clamp(1.6rem,3.4vw,2.6rem)] leading-[1.15] text-ink">{t.title.replace('{month}', monthName)}</h2>
            <p className="mt-3 text-[15px] leading-relaxed text-ink/65">{t.lead}</p>
          </div>
          <Link to="/book" className="inline-flex min-h-11 items-center gap-2 rounded-full bg-ruby px-5 text-[14px] font-semibold text-white transition active:scale-[0.97]">
            {t.book} <Icon name="arrowRight" size={15} />
          </Link>
        </Reveal>
        <Reveal delay={0.08}>
          <ul className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {days.map(d => {
              const at = new Date(`${d.date}T00:00:00Z`)
              const gone = d.date < today
              const soon = !gone && d.date < earliest
              const face = (
                <>
                  <p className="text-[12px] uppercase tracking-[0.14em] text-ink/55">{at.toLocaleDateString(loc, { weekday: 'short', timeZone: 'UTC' })}</p>
                  <p className="mt-1 font-display text-[2rem] leading-none tabular-nums text-ruby">{at.getUTCDate()}</p>
                  <p className="mt-2 text-[12.5px] leading-snug text-ink/60">{gone ? t.past : muhurthamDetail(d, lang)}</p>
                  {!gone && (
                    <p className={`mt-2 inline-flex items-center gap-1 text-[12px] font-semibold ${soon ? 'text-ink/55' : 'text-ruby'}`}>
                      {soon ? t.soon : t.pick}{!soon && <Icon name="arrowRight" size={13} />}
                    </p>
                  )}
                </>
              )
              const cls = 'block h-full rounded-2xl border border-ink/10 bg-white px-4 py-4 transition hover:border-ruby/40 active:scale-[0.98]'
              return (
                <li key={d.date} className={gone ? 'opacity-50' : ''}>
                  {gone ? <div className="h-full rounded-2xl border border-ink/10 bg-white px-4 py-4">{face}</div>
                    : soon ? <a href={wa} target="_blank" rel="noreferrer" className={cls}>{face}</a>
                    : (
                      <Link
                        to={`/book?date=${d.date}`}
                        className={cls}
                        onClick={e => {
                          // Minnal, if it's around, catches the date and runs it to the form.
                          if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
                          const label = at.toLocaleDateString(loc, { day: 'numeric', month: 'short', timeZone: 'UTC' })
                          if (carry({ date: d.date, label, from: e.currentTarget.getBoundingClientRect() })) e.preventDefault()
                        }}
                      >
                        {face}
                      </Link>
                    )}
                </li>
              )
            })}
          </ul>
        </Reveal>
      </Container>
    </section>
  )
}
