import { useRef, useState, type DragEvent } from 'react'
import { Icon } from './Icon'
import { Button, Modal } from './ui'
import { formatDate, useLang, useT } from '../lib/i18n'
import { POSE_REF_ACCEPT, RefError, forgetPoseRef, isImageFile, makePoseRef, useRefUrl } from '../lib/poseRefs'
import { MAX_POSE_REFS, useStore, type Order, type PoseRef } from '../lib/store'
import { toast } from '../lib/ui'
import { saved } from '../api/saved'

/*
 * "Photos you love": the client adds pictures from their phone or PC gallery
 * next to the pose guide; the studio sees the same set on the shot list.
 * Any common photo format works (see lib/poseRefs.ts).
 */

const copy = {
  clientTitle: { en: 'Photos you love', ta: 'உங்களுக்குப் பிடித்த படங்கள்' },
  clientLead: { en: 'Add pictures from your gallery that show the look you want: screenshots, saved posts, a friend’s wedding. Your photographers will see them.', ta: 'நீங்கள் விரும்பும் தோற்றத்தைக் காட்டும் படங்களை உங்கள் கைபேசியிலிருந்து சேருங்கள்: திரைப்பிடிப்புகள், சேமித்த பதிவுகள், நண்பரின் திருமணம். உங்கள் புகைப்படக் கலைஞர்கள் பார்ப்பார்கள்.' },
  adminTitle: { en: 'Client’s reference photos', ta: 'வாடிக்கையாளரின் மாதிரிப் படங்கள்' },
  adminLead: { en: 'Pictures the client added from their gallery. Study them with the shot list.', ta: 'வாடிக்கையாளர் தன் கைபேசியிலிருந்து சேர்த்த படங்கள். படப் பட்டியலுடன் பாருங்கள்.' },
  add: { en: 'Add photos', ta: 'படங்களைச் சேர்' },
  drop: { en: 'or drop them here', ta: 'அல்லது இங்கே இழுத்து விடுங்கள்' },
  formats: { en: 'JPG, PNG, HEIC (iPhone), WebP, AVIF, GIF and camera RAW all work.', ta: 'JPG, PNG, HEIC (iPhone), WebP, AVIF, GIF, கேமரா RAW அனைத்தும் ஏற்கப்படும்.' },
  empty: { en: 'No photos yet.', ta: 'இன்னும் படங்கள் இல்லை.' },
  adding: { en: 'Adding…', ta: 'சேர்க்கிறது…' },
  added: { en: '{n} photo(s) added', ta: '{n} படம் சேர்க்கப்பட்டது' },
  full: { en: 'You can keep up to {n} photos. Remove one to add more.', ta: 'அதிகபட்சம் {n} படங்கள். மேலும் சேர்க்க ஒன்றை நீக்குங்கள்.' },
  remove: { en: 'Remove', ta: 'நீக்கு' },
  download: { en: 'Download', ta: 'பதிவிறக்கு' },
  byClient: { en: 'Added by the client', ta: 'வாடிக்கையாளர் சேர்த்தது' },
  byStudio: { en: 'Added by the studio', ta: 'ஸ்டுடியோ சேர்த்தது' },
  byYou: { en: 'Added by you', ta: 'நீங்கள் சேர்த்தது' },
  photo: { en: 'Photo', ta: 'படம்' },
  not_image: { en: '{f} is not a photo.', ta: '{f} ஒரு படம் அல்ல.' },
  too_big: { en: '{f} is too large.', ta: '{f} மிகப் பெரியது.' },
  tiff: { en: '{f}: this browser can’t open TIFF. Please send it as JPG.', ta: '{f}: இந்த உலாவியில் TIFF திறக்காது. JPG ஆக அனுப்புங்கள்.' },
  heic: { en: '{f}: this HEIC photo couldn’t be opened. Try sharing it as JPG.', ta: '{f}: இந்த HEIC படத்தைத் திறக்க முடியவில்லை. JPG ஆகப் பகிருங்கள்.' },
  decode: { en: '{f} couldn’t be opened. It may be damaged.', ta: '{f} திறக்கவில்லை. கோப்பு சேதமடைந்திருக்கலாம்.' },
  failed: { en: '{f} couldn’t be uploaded. Check the connection and try again.', ta: '{f} பதிவேற்றம் ஆகவில்லை. இணைய இணைப்பைச் சரிபார்த்து மீண்டும் முயலுங்கள்.' },
}

const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ''))

export function PoseRefs({ order, by, className = '' }: { order: Order; by: PoseRef['by']; className?: string }) {
  const t = useT(copy)
  const add = useStore(s => s.addPoseRef)
  const refs = order.poseRefs ?? []
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState<string[]>([])
  const [over, setOver] = useState(false)
  const [open, setOpen] = useState<PoseRef | null>(null)
  const room = MAX_POSE_REFS - refs.length

  const take = async (files: File[]) => {
    const list = files.filter(f => f.size > 0)
    if (!list.length) return
    if (room <= 0) return toast(fill(t.full, { n: MAX_POSE_REFS }))
    const batch = list.slice(0, room)
    if (list.length > room) toast(fill(t.full, { n: MAX_POSE_REFS }))
    setBusy(batch.map(f => f.name))
    let ok = 0
    // One at a time: decoding big phone photos side by side runs a phone out of memory.
    for (const f of batch) {
      try {
        if (await saved(add(order.id, await makePoseRef(f, by)))) ok++
      } catch (e) {
        const code = e instanceof RefError ? e.code : 'failed'
        toast(fill(t[code], { f: f.name }), 'ruby')
      }
      setBusy(b => b.slice(1))
    }
    setBusy([])
    if (ok) toast(fill(t.added, { n: ok }))
  }

  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    setOver(false)
    take([...e.dataTransfer.files].filter(isImageFile))
  }

  return (
    <section
      className={`rounded-[22px] border bg-white p-4 transition md:p-5 ${over ? 'border-ruby ring-2 ring-ruby/20' : 'hairline'} ${className}`}
      onDragOver={e => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
        setOver(true)
      }}
      onDragLeave={() => setOver(false)}
      onDrop={onDrop}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="flex items-center gap-2 text-[16px] font-semibold text-ink">
            <Icon name="image" size={17} className="text-ruby" />
            {by === 'client' ? t.clientTitle : t.adminTitle}
            <span className="text-[12.5px] font-medium tabular-nums text-ink/40">{refs.length}/{MAX_POSE_REFS}</span>
          </h3>
          <p className="mt-1 max-w-prose text-[13px] leading-relaxed text-ink/55">{by === 'client' ? t.clientLead : t.adminLead}</p>
        </div>
        <Button size="sm" variant={by === 'client' ? 'ruby' : 'outline'} iconLeft="plus" disabled={!!busy.length || room <= 0} onClick={() => input.current?.click()} className="print:hidden">
          {t.add}
        </Button>
        <input
          ref={input}
          type="file"
          multiple
          accept={POSE_REF_ACCEPT}
          className="hidden"
          onChange={e => {
            const files = [...(e.target.files ?? [])]
            e.target.value = ''
            take(files)
          }}
        />
      </div>

      {refs.length === 0 && !busy.length ? (
        <button
          type="button"
          onClick={() => input.current?.click()}
          className="mt-4 flex w-full flex-col items-center justify-center gap-1 rounded-2xl border border-dashed border-ink/15 px-4 py-7 text-center transition hover:border-ruby/40 hover:bg-ruby-soft/30 cursor-pointer print:hidden"
        >
          <Icon name="image" size={22} className="text-ink/30" />
          <span className="text-[13.5px] font-medium text-ink/70">{t.add}</span>
          <span className="hidden text-[12px] text-ink/40 md:block">{t.drop}</span>
        </button>
      ) : (
        <ul className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-5 md:gap-2.5">
          {refs.map((r, k) => (
            <li key={r.id}>
              <button type="button" onClick={() => setOpen(r)} aria-label={`${t.photo} ${k + 1}`} className="group block w-full overflow-hidden rounded-xl bg-mist cursor-pointer">
                <Thumb src={r.thumb} />
              </button>
            </li>
          ))}
          {busy.map((name, k) => (
            <li key={`busy-${k}`} className="grid aspect-square place-items-center rounded-xl bg-fg/[0.04] text-center" aria-live="polite">
              <span className="flex flex-col items-center gap-1.5 px-2">
                <Icon name="refresh" size={18} className="animate-spin text-ink/40 motion-reduce:animate-none" />
                <span className="text-[11px] text-ink/45">{t.adding}</span>
                <span className="sr-only">{name}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 text-[11.5px] text-ink/40 print:hidden">{t.formats}</p>

      <Viewer refItem={open} viewer={by} order={order} onClose={() => setOpen(null)} />
    </section>
  )
}

function Thumb({ src }: { src: string }) {
  const url = useRefUrl(src)
  return (
    <span className="block aspect-square">
      {url && <img src={url} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.04]" />}
    </span>
  )
}

function Viewer({ refItem, viewer, order, onClose }: { refItem: PoseRef | null; viewer: PoseRef['by']; order: Order; onClose: () => void }) {
  const t = useT(copy)
  const lang = useLang()
  const remove = useStore(s => s.removePoseRef)
  const url = useRefUrl(refItem?.src)
  const r = refItem
  const canRemove = !!r && (viewer === 'admin' || r.by === 'client')
  const who = !r ? '' : r.by === viewer ? t.byYou : r.by === 'client' ? t.byClient : t.byStudio
  const file = r ? `${r.name.replace(/\.[^.]+$/, '') || 'photo'}.jpg` : 'photo.jpg'

  return (
    <Modal open={!!r} onClose={onClose} label={r?.name ?? t.photo} className="max-w-3xl">
      {r && (
        <div>
          <div className="grid max-h-[70svh] place-items-center bg-ink/[0.04] sm:rounded-t-[28px]">
            {url && <img src={url} alt={r.name} className="max-h-[70svh] w-auto max-w-full object-contain" style={{ aspectRatio: `${r.w} / ${r.h}` }} />}
          </div>
          <div className="flex flex-wrap items-center gap-3 p-4 md:p-5">
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13.5px] font-medium text-ink">{r.name}</p>
              <p className="text-[12px] text-ink/45">{who} · {formatDate(r.at, lang, { day: 'numeric', month: 'short' })}</p>
            </div>
            {url && (
              <a href={url} download={file} className="inline-flex h-9 items-center gap-1.5 rounded-md border border-ink/15 px-3.5 text-[13px] font-medium text-ink transition hover:border-ink/40">
                <Icon name="download" size={15} />
                {t.download}
              </a>
            )}
            {canRemove && (
              <Button
                size="sm"
                variant="ghost"
                iconLeft="trash"
                onClick={() => {
                  remove(order.id, r.id)
                  forgetPoseRef(r)
                  onClose()
                }}
              >
                {t.remove}
              </Button>
            )}
          </div>
        </div>
      )}
    </Modal>
  )
}
