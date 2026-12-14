import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { WaConfig } from './whatsapp'
import type { B2Config } from './storage/media'
import type { FirebaseConfig } from './auth/firebase'

const here = path.dirname(fileURLToPath(import.meta.url))
export const SERVER_ROOT = path.resolve(here, '..')
export const REPO_ROOT = path.resolve(SERVER_ROOT, '..')

export interface Config {
  port: number
  host: string
  /** ':memory:' in tests. */
  dataDir: string
  distDir: string
  lanOnly: boolean
  /** Serve dist/ (lan:start). In dev, Vite serves the site and proxies /api here. */
  serveSite: boolean
  adminName: string
  adminPassword?: string
  backupDir?: string
  /** Print OTP codes to the console too. */
  logOtp: boolean
  /** TESTING ONLY: every login code is this one, nothing is sent or shown, no code limits. Ignored unless lanOnly. */
  fixedCode?: string
  /** WhatsApp Cloud API; undefined = off (codes read out by staff). */
  wa?: WaConfig
  /** Backblaze B2 bucket for photos; undefined = this machine's disk. */
  b2?: B2Config
  /** Firebase phone sign-in (SMS OTP) for studios; undefined = off (4-digit codes as before). */
  firebase?: FirebaseConfig
  /** Behind Caddy on the VPS: take the visitor's IP and https from X-Forwarded-* (only from 127.0.0.1). */
  trustProxy?: boolean
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  try {
    process.loadEnvFile(path.join(SERVER_ROOT, '.env'))
  } catch {
    // no .env: defaults
  }
  const prod = env.NODE_ENV === 'production'
  const dataDir = env.DATA_DIR ? path.resolve(SERVER_ROOT, env.DATA_DIR) : path.join(SERVER_ROOT, 'data')
  return {
    port: Number(env.PORT) || (prod ? 8080 : 8787),
    host: env.HOST || '0.0.0.0',
    dataDir,
    distDir: path.join(REPO_ROOT, 'dist'),
    lanOnly: env.LAN_ONLY !== 'false',
    serveSite: prod || env.SERVE_SITE === 'true',
    adminName: env.ADMIN_NAME || 'admin',
    adminPassword: env.ADMIN_PASSWORD || undefined,
    backupDir: env.BACKUP_DIR ? path.resolve(SERVER_ROOT, env.BACKUP_DIR) : undefined,
    logOtp: env.LOG_OTP !== 'false',
    fixedCode: env.LAN_ONLY !== 'false' && /^\d{4}$/.test(env.FIXED_CODE ?? '') ? env.FIXED_CODE : undefined,
    wa:
      env.WA_TOKEN && env.WA_PHONE_ID && env.WA_APP_SECRET
        ? {
            token: env.WA_TOKEN,
            phoneId: env.WA_PHONE_ID,
            appSecret: env.WA_APP_SECRET,
            verifyToken: env.WA_VERIFY_TOKEN || '',
            otpTemplate: env.WA_OTP_TEMPLATE || 'login_code',
            otpLang: env.WA_OTP_LANG || 'en',
            apiVersion: env.WA_API_VERSION || 'v23.0',
            remind:
              env.WA_REMINDERS === 'on'
                ? { renewal: env.WA_REMIND_RENEWAL_TEMPLATE || 'studio_renewal', due: env.WA_REMIND_DUE_TEMPLATE || 'studio_payment_due' }
                : undefined,
          }
        : undefined,
    b2:
      env.B2_ENDPOINT && env.B2_BUCKET && env.B2_KEY_ID && env.B2_APP_KEY
        ? { endpoint: env.B2_ENDPOINT, bucket: env.B2_BUCKET, keyId: env.B2_KEY_ID, appKey: env.B2_APP_KEY }
        : undefined,
    firebase:
      env.FIREBASE_PROJECT_ID && env.FIREBASE_CREDENTIALS
        ? { projectId: env.FIREBASE_PROJECT_ID, credentialsPath: path.resolve(SERVER_ROOT, env.FIREBASE_CREDENTIALS) }
        : undefined,
    trustProxy: env.TRUST_PROXY === 'true',
  }
}

export function testConfig(over: Partial<Config> = {}): Config {
  return { port: 0, host: '127.0.0.1', dataDir: ':memory:', distDir: '', lanOnly: true, serveSite: false, adminName: 'admin', adminPassword: 'test-pass-123', logOtp: false, ...over }
}
