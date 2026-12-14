import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { AwsClient } from 'aws4fetch'
import { bad } from '../util'

const SAFE_ID = /^[A-Za-z0-9_-]{1,64}$/
const SAFE_FILE = /^[A-Za-z0-9_-]{1,64}(\.t)?\.(jpg|jpeg|png|webp|gif|webm|ogg|m4a|mp3)$/

/**
 * Where photos live, by key (a path chosen by storage/paths.ts: studios/<studio>/<event>/<chapter>/…).
 * `Media` keeps them on this machine's disk (LAN); `B2Media` in a Backblaze B2 bucket (VPS).
 * proofKey/fileKey check and build the short URL refs the site uses.
 */
export interface MediaStore {
  /** Local media folder: what the nightly backup copies (empty with B2, where the bucket is the copy). */
  readonly root: string
  save(key: string, data: Readable | Buffer, type: string): Promise<number>
  open(key: string): Promise<{ body: Readable; size: number } | null>
  exists(key: string): Promise<boolean>
  /** Deletes in the background; failures are logged, never thrown. */
  remove(keys: string[]): void
  /** Deletes everything under a folder, e.g. an older upload's proofs/<eventId>/. */
  removePrefix(prefix: string): void
}

export function proofKey(eventId: string, file: string): string {
  if (!SAFE_ID.test(eventId) || !SAFE_FILE.test(file)) throw bad('bad_path')
  return `proofs/${eventId}/${file}`
}
export function fileKey(key: string): string {
  if (!SAFE_FILE.test(key)) throw bad('bad_path')
  return `files/${key}`
}
/** URL refs of one proof's preview and thumb. */
export const proofRefs = (eventId: string, proofId: string) =>
  SAFE_ID.test(eventId) && SAFE_ID.test(proofId) ? [`proofs/${eventId}/${proofId}.jpg`, `proofs/${eventId}/${proofId}.t.jpg`] : []
export const legacyEventPrefix = (eventId: string) => (SAFE_ID.test(eventId) ? `proofs/${eventId}/` : '')
/** Keys come from proofKey/fileKey/MediaPaths only; this stops anything leaving the media folder. */
const SAFE_KEY = /^(?!.*\.\.)[A-Za-z0-9_./-]{1,400}$/

/** Photos on this machine's disk. */
export class Media implements MediaStore {
  readonly root: string
  constructor(dataDir: string) {
    this.root = dataDir === ':memory:' ? fs.mkdtempSync(path.join(os.tmpdir(), 'ttc-media-')) : path.join(dataDir, 'media')
    fs.mkdirSync(path.join(this.root, 'proofs'), { recursive: true })
    fs.mkdirSync(path.join(this.root, 'files'), { recursive: true })
  }

  private path(key: string) {
    if (!SAFE_KEY.test(key)) throw bad('bad_path')
    return path.join(this.root, ...key.split('/'))
  }

  async save(key: string, data: Readable | Buffer): Promise<number> {
    const target = this.path(key)
    fs.mkdirSync(path.dirname(target), { recursive: true })
    const tmp = `${target}.${process.pid}.part`
    if (Buffer.isBuffer(data)) fs.writeFileSync(tmp, data)
    else await pipeline(data, fs.createWriteStream(tmp))
    fs.renameSync(tmp, target)
    return fs.statSync(target).size
  }

  async open(key: string) {
    const file = this.path(key)
    if (!fs.existsSync(file)) return null
    return { body: fs.createReadStream(file), size: fs.statSync(file).size }
  }

  async exists(key: string) {
    return fs.existsSync(this.path(key))
  }

  remove(keys: string[]) {
    for (const k of keys) fs.rmSync(this.path(k), { force: true })
  }
  removePrefix(prefix: string) {
    if (prefix) fs.rmSync(this.path(prefix.replace(/\/$/, '')), { recursive: true, force: true })
  }
}

export interface B2Config {
  /** S3 endpoint host, e.g. s3.eu-central-003.backblazeb2.com */
  endpoint: string
  bucket: string
  keyId: string
  appKey: string
}

/**
 * Photos in a private Backblaze B2 bucket over its S3 API. The server still checks who may
 * see what (routes/media.ts) and streams the bytes through, so the site's URLs don't change.
 */
export class B2Media implements MediaStore {
  readonly root: string
  private aws: AwsClient
  private base: string

  constructor(cfg: B2Config, dataDir: string, private log: (m: string) => void = console.error) {
    this.root = path.join(dataDir, 'media')
    fs.mkdirSync(this.root, { recursive: true })
    const region = /^s3\.([a-z0-9-]+)\.backblazeb2\.com$/.exec(cfg.endpoint)?.[1] ?? 'us-east-1'
    this.aws = new AwsClient({ accessKeyId: cfg.keyId, secretAccessKey: cfg.appKey, service: 's3', region })
    this.base = `https://${cfg.endpoint}/${cfg.bucket}`
  }

  async save(key: string, data: Readable | Buffer, type: string): Promise<number> {
    if (!SAFE_KEY.test(key)) throw bad('bad_path')
    // Previews are a few MB at most (30 MB cap in app.ts), so one buffered PUT is simplest.
    const body = Buffer.isBuffer(data) ? data : Buffer.concat(await data.toArray())
    const res = await this.aws.fetch(`${this.base}/${key}`, { method: 'PUT', body: new Uint8Array(body), headers: { 'Content-Type': type } })
    if (!res.ok) throw new Error(`B2 upload failed (${res.status}): ${(await res.text()).slice(0, 300)}`)
    return body.length
  }

  async open(key: string) {
    const res = await this.aws.fetch(`${this.base}/${key}`)
    if (res.status === 404) return null
    if (!res.ok || !res.body) throw new Error(`B2 read failed (${res.status})`)
    return { body: Readable.fromWeb(res.body as any), size: Number(res.headers.get('content-length')) || 0 }
  }

  async exists(key: string) {
    const res = await this.aws.fetch(`${this.base}/${key}`, { method: 'HEAD' })
    return res.ok
  }

  remove(keys: string[]) {
    for (const k of keys) void this.removeOne(k)
  }
  removePrefix(prefix: string) {
    if (prefix) void this.removeAll(prefix)
  }

  private async removeOne(key: string) {
    try {
      const res = await this.aws.fetch(`${this.base}/${key}`, { method: 'DELETE' })
      if (!res.ok && res.status !== 404) this.log(`B2 delete ${key} failed (${res.status})`)
    } catch (e) {
      this.log(`B2 delete ${key} failed: ${e}`)
    }
  }

  private async removeAll(prefix: string) {
    try {
      let token = ''
      do {
        const q = new URLSearchParams({ 'list-type': '2', prefix })
        if (token) q.set('continuation-token', token)
        const res = await this.aws.fetch(`${this.base}?${q}`)
        const xml = await res.text()
        if (!res.ok) throw new Error(`list ${res.status}`)
        const keys = [...xml.matchAll(/<Key>([^<]+)<\/Key>/g)].map(m => m[1])
        for (const k of keys) await this.removeOne(k)
        token = /<IsTruncated>true<\/IsTruncated>/.test(xml) ? (/<NextContinuationToken>([^<]+)</.exec(xml)?.[1] ?? '') : ''
      } while (token)
    } catch (e) {
      this.log(`B2 delete ${prefix} failed: ${e}`)
    }
  }
}

export const MIME: Record<string, string> = {
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif',
  webm: 'audio/webm', ogg: 'audio/ogg', m4a: 'audio/mp4', mp3: 'audio/mpeg',
}
export const EXT_FOR: Record<string, string> = Object.fromEntries(Object.entries(MIME).filter(([e]) => e !== 'jpeg').map(([e, m]) => [m, e]))
