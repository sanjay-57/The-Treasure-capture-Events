import { useEffect, useMemo, useState } from 'react'
import { motion } from 'motion/react'
import { Icon } from '../../components/Icon'
import { COPY_REGISTRY, locateHref, type Bi, type CopyMeta, type Lang } from '../../lib/i18n'
import type { ImgKey } from '../../lib/images'
import type { CmsState } from '../../lib/store'
import { AC, Panel, SearchInput, TextInput } from './kit'

type TextMap = NonNullable<CmsState['text']>

// ─── "Show on site" link ─────────────────────────────────────────────────────

/** Opens the public page in a new tab, scrolled to the item and ringed (see CmsLocate in Shell). */
export function SiteLink({ href, label = 'Show on site', className = '' }: { href: string; label?: string; className?: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      title="Opens the website in a new tab and highlights this spot"
      className={`inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border border-ink/10 bg-white px-3 text-[12.5px] font-medium text-ink/65 transition hover:border-ruby/40 hover:text-ruby md:pointer-fine:h-8 md:pointer-fine:text-[12px] ${className}`}
    >
      <Icon name="external" size={13} />
      {label}
    </a>
  )
}

// ─── Page text ───────────────────────────────────────────────────────────────

/** Importing a page module runs its siteCopy() calls, which fills COPY_REGISTRY. */
const loadAll = () =>
  Promise.all([
    import('../Home'),
    import('../../components/MuhurthamMonth'),
    import('../../components/layout/Footer'),
    import('../../components/layout/LeadPopup'),
    import('../Gallery'),
    import('../Services'),
    import('../Invitations'),
    import('../About'),
    import('../Contact'),
    import('../Landing'),
    import('../Legal'),
    import('../NotFound'),
    import('../book/District'),
    import('../book/Event'),
    import('../book/Venue'),
    import('../book/Package'),
    import('../book/Details'),
  ])

const PAGE_ORDER = ['Home', 'Every page', 'Gallery', 'Services', 'Invitations', 'About', 'Contact', 'Booking', 'District pages', 'Terms & privacy', 'Page not found']

const humanize = (k: string) => {
  const s = k.replace(/([a-z])([A-Z0-9])/g, '$1 $2').replace(/_/g, ' ').toLowerCase()
  return s.charAt(0).toUpperCase() + s.slice(1)
}

interface Field {
  meta: CopyMeta
  key: string
  full: string
  def: Bi
}

function useFields() {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    let live = true
    loadAll().then(() => live && setReady(true), () => live && setReady(true))
    return () => {
      live = false
    }
  }, [])
  return useMemo(() => {
    if (!ready) return null
    const out: Field[] = []
    for (const { meta, dict } of COPY_REGISTRY.values())
      for (const key in dict) {
        const v = dict[key]
        if (typeof v.en === 'string' && typeof v.ta === 'string') out.push({ meta, key, full: `${meta.scope}.${key}`, def: v as Bi })
      }
    return out
  }, [ready])
}

export function PageTextEditor({ value, onChange }: { value: TextMap; onChange: (v: TextMap) => void }) {
  const fields = useFields()
  const [page, setPage] = useState('Home')
  const [q, setQ] = useState('')
  const [onlyEdited, setOnlyEdited] = useState(false)

  const pages = useMemo(() => {
    const names = [...new Set((fields ?? []).map(f => f.meta.page))]
    return names.sort((a, b) => (PAGE_ORDER.indexOf(a) + 99) % 99 - (PAGE_ORDER.indexOf(b) + 99) % 99)
  }, [fields])
  const editedIn = (p: string) => (fields ?? []).filter(f => f.meta.page === p && value[f.full]).length

  const shown = useMemo(() => {
    if (!fields) return []
    const s = q.trim().toLowerCase()
    return fields.filter(f => {
      if (onlyEdited && !value[f.full]) return false
      if (s) {
        const cur = value[f.full]
        const hay = [f.key, humanize(f.key), f.def.en, f.def.ta, cur?.en ?? '', cur?.ta ?? ''].join(' ').toLowerCase()
        return hay.includes(s)
      }
      return f.meta.page === page
    })
  }, [fields, q, page, onlyEdited, value])

  // Group by section, keeping registry order.
  const sections = useMemo(() => {
    const m = new Map<string, Field[]>()
    for (const f of shown) m.set(f.meta.scope, [...(m.get(f.meta.scope) ?? []), f])
    return [...m.values()]
  }, [shown])

  const set = (f: Field, l: Lang, v: string) => {
    const next = { ...value }
    const cur = { ...next[f.full] }
    // An emptied box stays empty while typing; the site falls back to the original until it has text.
    if (v === f.def[l]) delete cur[l]
    else cur[l] = v
    if (cur.en === undefined && cur.ta === undefined) delete next[f.full]
    else next[f.full] = cur
    onChange(next)
  }
  const reset = (f: Field) => {
    const next = { ...value }
    delete next[f.full]
    onChange(next)
  }

  if (!fields) return <Panel title="Page text" icon="edit"><p className="py-10 text-center text-[13.5px] text-ink/45">Loading every page’s text…</p></Panel>

  const total = Object.keys(value).length
  return (
    <div className="space-y-5">
      <div className="rounded-[26px] border border-ink/[0.08] bg-white p-5 md:p-6">
        <h2 className="text-[18px] font-semibold tracking-tight text-ink">Page text</h2>
        <p className="mt-1.5 max-w-3xl text-[14px] leading-relaxed text-ink/55">
          Every heading, paragraph and button label on the public site, in English and Tamil. Edit the text, press <b className="font-medium text-ink/75">Save</b>, then use <b className="font-medium text-ink/75">Show on site</b> to open the page right at that spot. Clear a box (or press Reset) to go back to the original wording.
        </p>
        <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:items-center">
          <SearchInput value={q} onChange={setQ} placeholder="Search all text, e.g. “muhurtham”" className="sm:w-[320px]" />
          <label className="flex h-10 cursor-pointer items-center gap-2 text-[13px] text-ink/60 sm:ml-auto">
            <input type="checkbox" checked={onlyEdited} onChange={e => setOnlyEdited(e.target.checked)} className="h-4 w-4 accent-[var(--color-ruby,#c2185b)]" />
            Only edited{total ? ` · ${total}` : ''}
          </label>
        </div>
        {!q.trim() && (
          <div className="no-scrollbar -mx-5 mt-4 flex gap-1.5 overflow-x-auto px-5 md:-mx-1 md:flex-wrap md:px-1" data-lenis-prevent>
            {pages.map(p => {
              const active = p === page
              const n = editedIn(p)
              return (
                <button key={p} type="button" onClick={() => setPage(p)} aria-pressed={active} className={`relative flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium transition-colors md:pointer-fine:h-9 ${active ? 'text-white' : 'text-ink/60 hover:text-ink'}`}>
                  {active ? <motion.span layoutId="cms-text-page" className="absolute inset-0 rounded-full bg-ink" transition={{ type: 'spring', stiffness: 420, damping: 36 }} /> : <span className="absolute inset-0 rounded-full border border-ink/[0.08]" />}
                  <span className="relative whitespace-nowrap">{p}</span>
                  {n > 0 && <span className={`relative rounded-full px-1.5 text-[10.5px] tabular-nums ${active ? 'bg-white/15 text-white' : 'bg-ruby-soft text-ruby-deep'}`}>{n}</span>}
                </button>
              )
            })}
          </div>
        )}
      </div>

      {sections.length === 0 && <p className="rounded-2xl border border-dashed border-ink/15 py-12 text-center text-[13.5px] text-ink/45">{AC.noResults.en}</p>}

      {sections.map(list => {
        const meta = list[0].meta
        return (
          <Panel
            key={meta.scope}
            title={q.trim() ? `${meta.page} · ${meta.section}` : meta.section}
            subtitle={<span className="font-mono text-[12px]">{meta.route}</span>}
            icon="edit"
            action={<SiteLink href={meta.route} label="Open page" />}
          >
            <ul className="divide-y hairline">
              {list.map(f => {
                const cur = value[f.full]
                const edited = !!cur
                return (
                  <li key={f.full} className="py-4 first:pt-0 last:pb-0">
                    <div className="mb-2 flex flex-wrap items-center gap-2">
                      <p className="text-[13.5px] font-medium text-ink">{humanize(f.key)}</p>
                      {edited && <span className="rounded-full bg-ruby-soft px-2 py-0.5 text-[10.5px] font-semibold text-ruby-deep">Edited</span>}
                      <span className="ml-auto flex flex-wrap gap-1.5">
                        {edited && (
                          <button type="button" onClick={() => reset(f)} className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full px-3 text-[12.5px] font-medium text-ink/55 transition hover:text-ruby md:pointer-fine:h-8 md:pointer-fine:text-[12px]">
                            <Icon name="refresh" size={13} />
                            Reset
                          </button>
                        )}
                        <SiteLink href={locateHref(f.meta.route, f.full, 'en')} label="Show on site" />
                        <SiteLink href={locateHref(f.meta.route, f.full, 'ta')} label="தமிழ்" />
                      </span>
                    </div>
                    <div className="grid gap-3 md:grid-cols-2">
                      {(['en', 'ta'] as Lang[]).map(l => {
                        const v = cur?.[l] ?? f.def[l]
                        const long = v.length > 70 || v.includes('\n')
                        return (
                          <div key={l}>
                            <TextInput
                              label={l === 'en' ? 'English' : 'தமிழ்'}
                              value={v}
                              onChange={nv => set(f, l, nv)}
                              rows={long ? Math.min(6, Math.ceil(v.length / 60) + 1) : undefined}
                              lang={l}
                            />
                            {cur?.[l] !== undefined && <p className="mt-1 line-clamp-2 text-[11.5px] text-ink/40">Original: {f.def[l]}</p>}
                          </div>
                        )
                      })}
                    </div>
                  </li>
                )
              })}
            </ul>
          </Panel>
        )
      })}
    </div>
  )
}

// ─── Where a photo slot appears ──────────────────────────────────────────────

const SOURCES = import.meta.glob(
  ['../Home.tsx', '../Gallery.tsx', '../Services.tsx', '../About.tsx', '../Contact.tsx', '../Invitations.tsx', '../Landing.tsx', '../book/*.tsx', '../../components/MuhurthamMonth.tsx', '../../components/layout/*.tsx', '../../lib/gallery.ts', '../../lib/landing.ts', '../../lib/data.ts'],
  { query: '?raw', import: 'default' },
) as Record<string, () => Promise<string>>

const LANDING = '/photography/madurai/wedding'
function placeOf(path: string): { route: string; label: string } | null {
  const name = path.split('/').pop()!.replace(/\.tsx?$/, '')
  if (path.includes('/components/')) return { route: '/', label: 'Home & every page' }
  if (path.includes('/book/')) {
    const step: Record<string, string> = { District: '/book', Event: '/book/event', Venue: '/book/venue', Package: '/book/package', Details: '/book/details' }
    return step[name] ? { route: step[name], label: `Booking · ${name}` } : null
  }
  const map: Record<string, { route: string; label: string }> = {
    Home: { route: '/', label: 'Home' },
    Gallery: { route: '/gallery', label: 'Gallery' },
    gallery: { route: '/gallery', label: 'Gallery' },
    Services: { route: '/services', label: 'Services' },
    About: { route: '/about', label: 'About' },
    Contact: { route: '/contact', label: 'Contact' },
    Invitations: { route: '/invitations', label: 'Invitations' },
    Poses: { route: '/poses', label: 'Pose ideas' },
    Landing: { route: LANDING, label: 'District pages' },
    landing: { route: LANDING, label: 'District pages' },
    data: { route: '/book', label: 'Booking & districts' },
  }
  return map[name] ?? null
}

/** Public pages whose source names this photo slot, as "Show on site" targets. */
export function usePhotoUsage(k: ImgKey) {
  const [places, setPlaces] = useState<{ route: string; label: string }[] | null>(null)
  useEffect(() => {
    let live = true
    const needles = [`'${k}'`, `"${k}"`]
    Promise.all(
      Object.entries(SOURCES).map(async ([path, load]) => {
        const src = await load()
        return needles.some(n => src.includes(n)) ? placeOf(path) : null
      }),
    ).then(found => {
      if (!live) return
      const seen = new Map<string, { route: string; label: string }>()
      for (const p of found) if (p && !seen.has(p.route)) seen.set(p.route, p)
      if (k.startsWith('d_') && !seen.has(LANDING)) seen.set(LANDING, { route: LANDING, label: 'District pages' })
      setPlaces([...seen.values()])
    })
    return () => {
      live = false
    }
  }, [k])
  return places
}
