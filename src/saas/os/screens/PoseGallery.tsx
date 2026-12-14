import { useRef, useState } from 'react'
import { Icon } from '../../../components/Icon'
import { PoseImage } from '../../../components/poses'
import { Button, Chip, Field, Modal } from '../../../components/ui'
import { eventByKey } from '../../../lib/data'
import { useLang, useT } from '../../../lib/i18n'
import { POSE_EVENTS, type PoseDef } from '../../../lib/poses'
import { POSE_REF_ACCEPT } from '../../../lib/poseRefs'
import { toast, useTitle } from '../../../lib/ui'
import { ConfirmModal, PageHeader } from '../../../pages/admin/kit'
import { addGalleryPhotos, deleteGalleryPose, saveGalleryPose } from '../../poses/gallery'
import { useCurrentStudio } from '../../store'
import { useOsSettings } from '../store'
import { fill } from './parts'

/**
 * /studio/poses — the studio's own pose gallery. Upload photos from the phone
 * or computer, name them, say which events they suit, and they can be added to
 * any customer's pose list (Project → Poses).
 */

export const galleryCopy = {
  title: { en: 'Pose gallery', ta: 'போஸ் தொகுப்பகம்' },
  eyebrow: { en: 'Your poses', ta: 'உங்கள் போஸ்கள்' },
  sub: { en: 'Your own pose photos. Add them to any customer’s pose list from the event’s Poses tab.', ta: 'உங்கள் சொந்த போஸ் படங்கள். நிகழ்வின் போஸ்கள் பகுதியில் எந்த வாடிக்கையாளர் பட்டியலிலும் சேர்க்கலாம்.' },
  upload: { en: 'Upload photos', ta: 'படங்களைப் பதிவேற்று' },
  uploading: { en: 'Adding photos…', ta: 'படங்கள் சேர்க்கப்படுகின்றன…' },
  added: { en: '{n} pose(s) added', ta: '{n} போஸ் சேர்க்கப்பட்டது' },
  failed: { en: '{n} file(s) could not be read. Send JPG or PNG photos.', ta: '{n} கோப்பைப் படிக்க முடியவில்லை. JPG அல்லது PNG படங்களை அனுப்புங்கள்.' },
  untitled: { en: 'Pose {n}', ta: 'போஸ் {n}' },
  empty: { en: 'No poses yet. Upload photos from your phone or computer: any format, several at once.', ta: 'இன்னும் போஸ்கள் இல்லை. உங்கள் போன் அல்லது கணினியிலிருந்து படங்களைப் பதிவேற்றுங்கள்: எந்த வடிவமும், பல படங்கள் ஒன்றாக.' },
  anyEvent: { en: 'Add by hand', ta: 'கையால் சேர்க்க' },
  edit: { en: 'Edit pose', ta: 'போஸைத் திருத்து' },
  name: { en: 'Name', ta: 'பெயர்' },
  nameTa: { en: 'Name in Tamil', ta: 'தமிழில் பெயர்' },
  optional: { en: 'Optional', ta: 'விருப்பம்' },
  note: { en: 'How to pose (for the customer)', ta: 'எப்படி போஸ் கொடுப்பது (வாடிக்கையாளருக்கு)' },
  notePh: { en: 'e.g. Stand close, look at each other and smile', ta: 'எ.கா. அருகில் நின்று, ஒருவரை ஒருவர் பார்த்துப் புன்னகையுங்கள்' },
  events: { en: 'Add automatically for', ta: 'தானாகச் சேர்க்க வேண்டிய நிகழ்வுகள்' },
  eventsHint: { en: '"Fill from library" adds the pose for these events. Leave all off to add it by hand only.', ta: '"நூலகத்திலிருந்து நிரப்பு" இந்த நிகழ்வுகளுக்குப் போஸைச் சேர்க்கும். எதையும் தேர்வு செய்யாவிட்டால் கையால் மட்டும் சேர்க்கலாம்.' },
  save: { en: 'Save', ta: 'சேமி' },
  saved: { en: 'Pose saved', ta: 'போஸ் சேமிக்கப்பட்டது' },
  needName: { en: 'Give the pose a name', ta: 'போஸுக்குப் பெயர் கொடுங்கள்' },
  del: { en: 'Delete', ta: 'நீக்கு' },
  delQ: { en: 'Delete this pose?', ta: 'இந்த போஸை நீக்கவா?' },
  delB: { en: 'It leaves your gallery. Customers who already have it in their list keep it.', ta: 'இது உங்கள் தொகுப்பகத்திலிருந்து நீங்கும். ஏற்கெனவே பட்டியலில் உள்ள வாடிக்கையாளர்களுக்கு அது இருக்கும்.' },
  deleted: { en: 'Pose deleted', ta: 'போஸ் நீக்கப்பட்டது' },
}

/** Picks photos, adds them to the gallery and reports how it went. Used here and in Project → Poses. */
export function useGalleryUpload(onAdded?: (poses: PoseDef[]) => void) {
  const t = useT(galleryCopy)
  const studio = useCurrentStudio()!
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const run = async (files: File[]) => {
    if (!files.length) return
    setBusy(true)
    const { added, failed } = await addGalleryPhotos(studio.id, files, n => fill(t.untitled, { n: String(n) }))
    setBusy(false)
    if (added.length) {
      onAdded?.(added)
      toast(fill(t.added, { n: String(added.length) }))
    }
    if (failed) toast(fill(t.failed, { n: String(failed) }), 'ruby')
  }
  const picker = (
    <input
      ref={input}
      type="file"
      multiple
      accept={POSE_REF_ACCEPT}
      className="hidden"
      onChange={e => {
        const files = [...(e.target.files ?? [])]
        e.target.value = ''
        void run(files)
      }}
    />
  )
  return { busy, open: () => input.current?.click(), picker, label: busy ? t.uploading : t.upload }
}

export default function PoseGallery() {
  const t = useT(galleryCopy)
  const lang = useLang()
  useTitle(galleryCopy.title)
  const studio = useCurrentStudio()!
  const poses = useOsSettings(studio.id).poses ?? []
  const up = useGalleryUpload()
  const [editing, setEditing] = useState<PoseDef | null>(null)

  return (
    <div>
      <PageHeader eyebrow={t.eyebrow} title={t.title} subtitle={t.sub} actions={<Button variant="ink" iconLeft="plus" disabled={up.busy} onClick={up.open}>{up.label}</Button>} />
      {up.picker}
      {poses.length === 0 ? (
        <button type="button" onClick={up.open} disabled={up.busy} className="flex w-full cursor-pointer flex-col items-center gap-3 rounded-[22px] border border-dashed border-ink/15 bg-white px-6 py-14 text-center text-[13.5px] text-ink/55 hover:bg-fg/[0.02]">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-fg/[0.05] text-ink/50"><Icon name="camera" size={22} /></span>
          {up.busy ? t.uploading : t.empty}
        </button>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
          {poses.map(x => (
            <button key={x.id} type="button" onClick={() => setEditing(x)} className="cursor-pointer overflow-hidden rounded-2xl border border-ink/[0.08] bg-white text-left transition hover:border-ink/20">
              <PoseImage pose={x} />
              <span className="block p-2.5">
                <span className="line-clamp-2 text-[12.5px] font-medium leading-snug text-ink">{x.title[lang]}</span>
                <span className="mt-0.5 block truncate text-[11.5px] text-ink/45">{x.events.length ? x.events.map(e => eventByKey(e)?.name[lang] ?? e).join(', ') : t.anyEvent}</span>
              </span>
            </button>
          ))}
        </div>
      )}
      {editing && <PoseEdit key={editing.id} pose={editing} onClose={() => setEditing(null)} />}
    </div>
  )
}

function PoseEdit({ pose, onClose }: { pose: PoseDef; onClose: () => void }) {
  const t = useT(galleryCopy)
  const lang = useLang()
  const studio = useCurrentStudio()!
  const [en, setEn] = useState(pose.title.en)
  const [ta, setTa] = useState(pose.title.ta === pose.title.en ? '' : pose.title.ta)
  const [note, setNote] = useState(pose.steps[0]?.text.en ?? '')
  const [events, setEvents] = useState(pose.events)
  const [del, setDel] = useState(false)

  const save = () => {
    const name = en.trim()
    if (!name) return toast(t.needName, 'ruby')
    const text = note.trim()
    saveGalleryPose(studio.id, { ...pose, title: { en: name, ta: ta.trim() || name }, events, steps: text ? [{ who: 'you', text: { en: text, ta: text } }] : [] })
    toast(t.saved)
    onClose()
  }

  return (
    <>
      <Modal open={!del} onClose={onClose} label={t.edit} className="sm:max-w-2xl">
        <div className="p-6 pt-8">
          <h2 className="mb-5 pr-10 text-[20px] font-semibold tracking-tight text-ink">{t.edit}</h2>
          <div className="grid gap-5 sm:grid-cols-[180px_minmax(0,1fr)]">
            <div className="mx-auto w-40 overflow-hidden rounded-2xl sm:w-full"><PoseImage pose={pose} eager /></div>
            <div className="grid content-start gap-4">
              <Field label={t.name} value={en} onChange={setEn} required maxLength={80} />
              <Field label={t.nameTa} value={ta} onChange={setTa} maxLength={80} hint={t.optional} />
              <Field label={t.note} value={note} onChange={setNote} rows={3} maxLength={300} placeholder={t.notePh} hint={t.optional} />
            </div>
          </div>
          <div className="mt-6">
            <p className="t-label mb-2 text-ink/55">{t.events}</p>
            <div className="flex flex-wrap gap-2">
              {POSE_EVENTS.map(e => (
                <Chip key={e} active={events.includes(e)} onClick={() => setEvents(list => (list.includes(e) ? list.filter(x => x !== e) : [...list, e]))}>
                  <span className="whitespace-nowrap">{eventByKey(e)?.name[lang]}</span>
                </Chip>
              ))}
            </div>
            <p className="mt-1.5 text-xs text-ink/45">{t.eventsHint}</p>
          </div>
          <div className="mt-7 flex flex-wrap justify-between gap-2">
            <Button variant="ghost" iconLeft="trash" onClick={() => setDel(true)}>{t.del}</Button>
            <Button variant="ink" iconLeft="check" onClick={save}>{t.save}</Button>
          </div>
        </div>
      </Modal>
      <ConfirmModal
        open={del}
        onClose={() => setDel(false)}
        title={t.delQ}
        body={t.delB}
        confirmLabel={t.del}
        icon="trash"
        onConfirm={() => {
          deleteGalleryPose(studio.id, pose.id)
          toast(t.deleted)
          onClose()
        }}
      />
    </>
  )
}
