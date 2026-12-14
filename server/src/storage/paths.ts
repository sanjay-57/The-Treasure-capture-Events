import type { DB } from '../db'
import type { Docs } from '../docs'

/** Folder/file-name safe: letters, digits, _ and -; accents dropped; Tamil and other scripts fall back to the id alone. */
export function safeName(s: string | undefined, max = 40): string {
  return (s ?? '')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, max)
    .replace(/-+$/, '')
}
const named = (name: string | undefined, id: string) => {
  const s = safeName(name)
  return s ? `${s}_${id}` : id
}

/**
 * Where each upload lives in storage (B2 bucket or disk), so the bucket reads as
 * studios/<Studio>_<id>/<Event>_<id>/<Chapter>/<DSC_0001>_<proofId>.jpg (+ _thumbs/, _files/).
 * The ids in every folder name keep one studio's photos apart from another's even when names match.
 *
 * The site keeps its short URLs (/media/proofs/<eventId>/<file>, /media/files/<key>); `ref` is that
 * URL after /media/. The path is chosen once at upload and remembered here, so renaming a studio,
 * event or chapter later never breaks a photo. Refs with no row are older uploads at the flat path (= ref).
 */
export class MediaPaths {
  private getQ
  private putQ
  private eventQ
  private forgetEventQ
  private forgetQ

  constructor(db: DB, private docs: Docs) {
    this.getQ = db.prepare('SELECT path FROM media_objects WHERE ref = ?')
    this.putQ = db.prepare('INSERT OR REPLACE INTO media_objects (ref, path, event_id) VALUES (?, ?, ?)')
    this.eventQ = db.prepare('SELECT path FROM media_objects WHERE event_id = ?')
    this.forgetEventQ = db.prepare('DELETE FROM media_objects WHERE event_id = ?')
    this.forgetQ = db.prepare('DELETE FROM media_objects WHERE ref = ?')
  }

  resolve(ref: string): string {
    return (this.getQ.get(ref) as { path: string } | undefined)?.path ?? ref
  }
  remember(ref: string, path: string, eventId?: string) {
    this.putQ.run(ref, path, eventId ?? null)
  }
  forget(ref: string) {
    this.forgetQ.run(ref)
  }
  /** Every remembered object of an event (previews and thumbs). */
  ofEvent(eventId: string): string[] {
    return (this.eventQ.all(eventId) as { path: string }[]).map(r => r.path)
  }
  forgetEvent(eventId: string) {
    this.forgetEventQ.run(eventId)
  }

  private studioDir(studioId: string | undefined): string {
    const st = studioId ? this.docs.get('studios', studioId) : undefined
    return st ? `studios/${named(st.name, st.id)}` : 'studios/_no-studio'
  }

  /** file is <proofId>.jpg or <proofId>.t.jpg (already checked by proofKey). */
  proofPath(eventId: string, file: string, hints: { chapter?: string; name?: string } = {}): string {
    const ev = this.docs.get('events', eventId)
    const eventDir = `${this.studioDir(ev?.studioId)}/${named(ev?.title || ev?.clientNames, eventId)}`
    const base = safeName(hints.name, 60)
    const fileName = base ? `${base}_${file}` : file
    if (file.endsWith('.t.jpg')) return `${eventDir}/_thumbs/${fileName}`
    return `${eventDir}/${safeName(hints.chapter) || 'photos'}/${fileName}`
  }

  /** Logos and voice notes go under their studio; admin CMS photos under site/. */
  filePath(key: string, studioId?: string): string {
    return studioId ? `${this.studioDir(studioId)}/_files/${key}` : `site/${key}`
  }
}
