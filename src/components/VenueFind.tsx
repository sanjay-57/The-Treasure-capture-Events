import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { Icon } from './Icon'
import { resolveSuggestion, suggestPlaces, type Suggestion } from '../lib/geo'
import { useT } from '../lib/i18n'

/*
 * "Find the mahal": a type-ahead over free OpenStreetMap data (Photon, with
 * Nominatim behind it; Google only if a key is ever set). Picking a place hands
 * back its name, address and map pin. Used by the invite builder; the booking
 * venue step has its own, larger version of the same search.
 */

const copy = {
  label: { en: 'Find the venue on the map', ta: 'மண்டபத்தை வரைபடத்தில் தேடுங்கள்' },
  ph: { en: 'Type the mahal or hall name', ta: 'மண்டபம் அல்லது அரங்கின் பெயர்' },
  hint: { en: 'Picking one fills the name, address and map pin. You can still edit them.', ta: 'ஒன்றைத் தேர்ந்தால் பெயர், முகவரி, வரைபடப் புள்ளி நிரப்பப்படும். பிறகு திருத்தலாம்.' },
  searching: { en: 'Searching…', ta: 'தேடுகிறது…' },
  none: { en: 'Nothing found. Try a shorter name, or drop the pin on the map below.', ta: 'எதுவும் கிடைக்கவில்லை. சுருக்கமான பெயரை முயலுங்கள், அல்லது கீழே வரைபடத்தில் புள்ளி வையுங்கள்.' },
  results: { en: 'Places', ta: 'இடங்கள்' },
}

export interface FoundVenue { name: string; address: string; lat?: number; lng?: number }

export function VenueFind({ onPick }: { onPick: (v: FoundVenue) => void }) {
  const t = useT(copy)
  const id = useId()
  const [q, setQ] = useState('')
  const [results, setResults] = useState<Suggestion[]>([])
  const [searched, setSearched] = useState('')
  const [loading, setLoading] = useState(false)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const picked = useRef('')

  useEffect(() => {
    const text = q.trim()
    if (text.length < 2 || text === picked.current) {
      setResults([])
      setSearched('')
      setLoading(false)
      return
    }
    const ctrl = new AbortController()
    setLoading(true)
    const timer = window.setTimeout(() => {
      void suggestPlaces(text, undefined, ctrl.signal).then(found => {
        if (ctrl.signal.aborted) return
        setResults(found)
        setSearched(text)
        setActive(found.length ? 0 : -1)
        setLoading(false)
      })
    }, 250)
    return () => { window.clearTimeout(timer); ctrl.abort() }
  }, [q])

  const pick = async (s: Suggestion) => {
    picked.current = s.name
    setQ(s.name)
    setOpen(false)
    setResults([])
    const p = await resolveSuggestion(s)
    onPick({ name: s.name, address: p?.address ?? s.address, lat: p?.lat, lng: p?.lng })
  }

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && results.length) {
      e.preventDefault()
      setOpen(true)
      setActive(a => (a + (e.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length)
    } else if (e.key === 'Enter' && open && results[Math.max(0, active)]) {
      e.preventDefault()
      void pick(results[Math.max(0, active)])
    } else if (e.key === 'Escape' && open) {
      e.preventDefault()
      setOpen(false)
    }
  }

  const showList = open && q.trim().length >= 2 && searched !== '' && (searched === q.trim() || results.length > 0)

  return (
    <div>
      <label htmlFor={id} className="t-label mb-2 block text-ink/55">{t.label}</label>
      <div className="relative">
        <Icon name="search" size={16} className="pointer-events-none absolute left-4 top-[15px] text-ink/35" />
        <input
          id={id} type="search" role="combobox" autoComplete="off" enterKeyHint="search" maxLength={120}
          aria-expanded={showList && results.length > 0} aria-controls={`${id}-list`} aria-autocomplete="list"
          aria-activedescendant={showList && active >= 0 ? `${id}-opt-${active}` : undefined}
          value={q}
          onChange={e => { picked.current = ''; setQ(e.target.value); setOpen(true) }}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={onKey}
          placeholder={t.ph}
          className="h-12 w-full rounded-full border border-ink/10 bg-white pl-11 pr-11 text-base text-ink outline-none transition-colors placeholder:text-ink/35 focus:border-ruby focus:ring-4 focus:ring-ruby/10 md:text-[14px]"
        />
        {loading && <span className="absolute right-4 top-4 h-4 w-4 animate-spin rounded-full border-2 border-ruby/25 border-t-ruby" aria-hidden="true" />}
        {showList && (
          <div className="absolute inset-x-0 top-full z-[600] mt-2 overflow-hidden rounded-2xl border border-ink/10 bg-white shadow-soft">
            {results.length ? (
              <ul id={`${id}-list`} role="listbox" aria-label={t.results} data-lenis-prevent className="max-h-72 overflow-y-auto overscroll-contain py-1.5">
                {results.map((p, i) => (
                  <li key={p.id} id={`${id}-opt-${i}`} role="option" aria-selected={i === active}
                    onMouseDown={e => { e.preventDefault(); void pick(p) }}
                    onMouseEnter={() => setActive(i)}
                    className={`flex min-h-12 cursor-pointer items-center gap-3 px-4 py-2 ${i === active ? 'bg-fg/[0.04]' : ''}`}>
                    <Icon name="mapPin" size={15} className="shrink-0 text-ink/50" />
                    <span className="min-w-0">
                      <span className="block truncate text-[14px] text-ink">{p.name}</span>
                      {p.address && <span className="block truncate text-[12px] text-ink/55">{p.address}</span>}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-4 py-3 text-[13px] leading-relaxed text-ink/60">{t.none}</p>
            )}
          </div>
        )}
      </div>
      <p className="mt-2 text-[12px] leading-relaxed text-ink/50" aria-live="polite">{loading ? t.searching : t.hint}</p>
    </div>
  )
}
