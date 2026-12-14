import { useEffect, useId, useMemo, useState, type KeyboardEvent } from 'react'
import { Icon, type IconName } from './Icon'
import { MapEmbed } from './MapEmbed'
import { useLang, useT } from '../lib/i18n'
import { useStore } from '../lib/store'
import { areaQuery, loadTnPlaces, searchRegionAreas, type TnArea, type TnDistrict } from '../lib/tnPlaces'
import { districtName } from '../lib/data'

/*
 * Venue step: the area of the event, searched inside the district chosen on
 * the first booking step (Tamil Nadu list in lib/tnPlaces). Nothing is chosen
 * for the customer. The map beside it follows the typing (free Google embed
 * searched by name, so no API key).
 */

const copy = {
  area: { en: 'Area, town or village', ta: 'பகுதி, ஊர் அல்லது கிராமம்' },
  areaPh: { en: 'Type to search, e.g. Tirunagar', ta: 'எழுதித் தேடுங்கள், உ.தா. Tirunagar' },
  inDistrict: { en: 'In {d} district', ta: '{d} மாவட்டத்தில்' },
  loading: { en: 'Loading places…', ta: 'இடங்கள் ஏற்றப்படுகின்றன…' },
  none: { en: 'Not in our list. Keep what you typed, it is enough for us to find it.', ta: 'பட்டியலில் இல்லை. நீங்கள் எழுதியதே போதும்.' },
  results: { en: 'Areas', ta: 'பகுதிகள்' },
  mapTitle: { en: 'Map of the area', ta: 'பகுதியின் வரைபடம்' },
  source: { en: 'Places: India Post directory', ta: 'இடங்கள்: இந்திய அஞ்சல் பட்டியல்' },
}

interface Item {
  key: string
  title: string
  sub?: string
}

export function AreaPicker() {
  const lang = useLang()
  const t = useT(copy)
  const area = useStore(s => s.draft.venueArea)
  const districtKey = useStore(s => s.draft.district)
  const updateDraft = useStore(s => s.updateDraft)
  // The district was chosen on the first booking step; only the area is asked here.
  const district = districtKey ? districtName(districtKey, 'en') : ''

  const [all, setAll] = useState<TnDistrict[] | null>(null)
  const [q, setQ] = useState(area && (area.region ?? area.district) === district ? area.name : '')
  const [preview, setPreview] = useState('')

  useEffect(() => {
    let live = true
    void loadTnPlaces().then(list => live && setAll(list))
    return () => {
      live = false
    }
  }, [])

  // An area saved under another district (the customer went back and changed it) no longer applies.
  useEffect(() => {
    if (area && (area.region ?? area.district) !== district) {
      setQ('')
      updateDraft({ venueArea: undefined })
    }
  }, [district]) // eslint-disable-line react-hooks/exhaustive-deps

  // `district` is the place's postal district (Pallavaram is Chengalpattu); `region` is the booking district.
  const save = (name: string, hit?: TnArea & { district: TnDistrict }) => {
    const text = name.trim()
    updateDraft({ venueArea: text ? { district: hit?.district.en ?? district, region: district, name: text, ...(hit?.ll ? { ll: hit.ll } : {}) } : undefined })
  }

  const areaHits = useMemo(() => (all && district ? searchRegionAreas(all, district, q) : []), [all, district, q])
  const key = (h: { name: string; district: TnDistrict }) => `${h.district.en}|${h.name}`
  // The district is shown only when it differs from the booking district.
  const areaItems = (open: boolean): Item[] =>
    open && q.trim() ? areaHits.map(h => ({ key: key(h), title: h.name, sub: h.district.en === district ? undefined : lang === 'ta' ? h.district.ta : h.district.en })) : []

  const pickArea = (k: string) => {
    const hit = areaHits.find(h => key(h) === k)
    if (!hit) return
    setQ(hit.name)
    save(hit.name, hit)
  }

  // Map: the highlighted area, else the typed text, inside its postal district.
  const shown = preview || q
  const shownHit = areaHits.find(h => h.name === shown)
  const mapQuery = district ? areaQuery(shown, shownHit?.district.en ?? (area?.name === shown ? area.district : district)) : ''

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="space-y-2">
        <Combo
          label={t.area}
          icon="mapPin"
          value={q}
          onChange={setQ}
          placeholder={all ? t.areaPh : t.loading}
          items={areaItems}
          onPick={pickArea}
          onActive={item => setPreview(item?.title ?? '')}
          // Typed but not picked: keep the words, without a map point.
          onLeave={() => q.trim() !== (area?.name ?? '') && save(q)}
          onClear={() => {
            setQ('')
            updateDraft({ venueArea: undefined })
          }}
          empty={t.none}
          listLabel={t.results}
          footer={t.source}
          required
        />
        {districtKey && <p className="text-xs text-ink/45">{t.inDistrict.replace('{d}', districtName(districtKey, lang))}</p>}
      </div>
      {mapQuery ? (
        <MapEmbed query={mapQuery} title={t.mapTitle} delay={450} zoom={shown.trim() ? 14 : 10} className="h-[240px] lg:h-full lg:min-h-[200px]" />
      ) : (
        <div className="hidden rounded-[22px] border hairline bg-fg/[0.04] lg:block" aria-hidden="true" />
      )}
    </div>
  )
}

// ─── Type-to-search box with a suggestion list ───────────────────────────────

function Combo({
  label, icon, value, onChange, placeholder, items, onPick, onActive, onLeave, onClear, empty, listLabel, footer, showAllLabel, required,
}: {
  label: string
  icon: IconName
  value: string
  onChange: (v: string) => void
  placeholder: string
  /** The suggestions for the current text; `open` is false while the list is closed. */
  items: (open: boolean) => Item[]
  onPick: (key: string) => void
  onActive?: (item: Item | undefined) => void
  onLeave: () => void
  onClear: () => void
  empty: string
  listLabel: string
  footer?: string
  /** When set, a chevron button opens the full list without typing. */
  showAllLabel?: string
  required?: boolean
}) {
  const id = useId()
  const listId = `${id}-list`
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const list = items(open)
  const listKey = list.map(i => i.key).join(',')
  useEffect(() => setActive(list.length ? 0 : -1), [listKey]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => onActive?.(open ? list[active] : undefined), [open, active, listKey]) // eslint-disable-line react-hooks/exhaustive-deps

  const pick = (item: Item) => {
    setOpen(false)
    onPick(item.key)
  }

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      if (!open) return setOpen(true)
      if (list.length) setActive(i => (i + 1) % list.length)
    } else if (e.key === 'ArrowUp' && list.length) {
      e.preventDefault()
      setActive(i => (i <= 0 ? list.length - 1 : i - 1))
    } else if (e.key === 'Enter' && open && list[active]) {
      e.preventDefault()
      pick(list[active])
    } else if (e.key === 'Escape') setOpen(false)
  }

  const showList = open && (list.length > 0 || value.trim().length > 0)

  return (
    <div>
      <label htmlFor={`${id}-in`} className="t-label mb-2 flex items-center gap-1 text-ink/55">
        {label}
        {required && <span className="text-ruby">*</span>}
      </label>
      <div className="relative">
        <Icon name={icon} size={17} className="pointer-events-none absolute left-4 top-[17px] text-ink/35" />
        <input
          id={`${id}-in`}
          type="text"
          role="combobox"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={showList && active >= 0 ? `${id}-opt-${active}` : undefined}
          value={value}
          onChange={e => {
            onChange(e.target.value)
            setOpen(true)
          }}
          onFocus={e => {
            e.currentTarget.select()
            setOpen(true)
          }}
          onBlur={() => {
            setOpen(false)
            onLeave()
          }}
          onKeyDown={onKey}
          placeholder={placeholder}
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="search"
          maxLength={80}
          className={`h-[54px] w-full rounded-2xl border border-ink/10 bg-white/80 pl-11 text-base text-ink outline-none transition-all duration-200 placeholder:text-ink/35 focus:border-ruby focus:bg-white focus:ring-4 focus:ring-ruby/10 md:text-[15px] ${showAllLabel ? 'pr-20' : 'pr-11'}`}
        />
        <div className="absolute right-1.5 top-[7px] flex">
          {value && (
            <button
              type="button"
              aria-label={`${label}: clear`}
              onMouseDown={e => e.preventDefault()}
              onClick={() => {
                onClear()
                setOpen(false)
              }}
              className="flex h-10 w-10 items-center justify-center rounded-full text-ink/45 hover:text-ruby cursor-pointer"
            >
              <Icon name="x" size={15} />
            </button>
          )}
          {showAllLabel && (
            <button
              type="button"
              aria-label={showAllLabel}
              onMouseDown={e => e.preventDefault()}
              onClick={() => {
                document.getElementById(`${id}-in`)?.focus()
                setOpen(o => !o)
              }}
              className="flex h-10 w-10 items-center justify-center rounded-full text-ink/45 hover:text-ruby cursor-pointer"
            >
              <Icon name="chevronDown" size={16} />
            </button>
          )}
        </div>
        {showList && (
          <div className="absolute inset-x-0 top-full z-[600] mt-2 overflow-hidden rounded-2xl border border-ink/10 bg-white shadow-soft">
            {list.length > 0 ? (
              <ul id={listId} role="listbox" aria-label={listLabel} data-lenis-prevent className="max-h-[44vh] overflow-y-auto overscroll-contain py-1.5 sm:max-h-80">
                {list.map((item, i) => (
                  <li
                    key={item.key}
                    id={`${id}-opt-${i}`}
                    role="option"
                    aria-selected={i === active}
                    // mousedown, so the pick lands before the input's blur closes the list
                    onMouseDown={e => {
                      e.preventDefault()
                      pick(item)
                    }}
                    onMouseEnter={() => setActive(i)}
                    className={`flex min-h-12 cursor-pointer items-center gap-3 px-4 py-2.5 ${i === active ? 'bg-fg/[0.04]' : ''}`}
                  >
                    <Icon name={icon} size={15} className="shrink-0 text-ink/45" />
                    <span className="min-w-0">
                      <span className="block truncate text-[14px] text-ink">{item.title}</span>
                      {item.sub && <span className="block truncate text-[12px] text-ink/50">{item.sub}</span>}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-4 py-3 text-[13px] leading-snug text-ink/60">{empty}</p>
            )}
            {footer && <p className="border-t border-ink/[0.06] px-4 py-2 text-right text-[10.5px] text-ink/45">{footer}</p>}
          </div>
        )}
      </div>
    </div>
  )
}
