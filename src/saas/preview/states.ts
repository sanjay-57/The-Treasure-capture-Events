import { setTheme } from '../../lib/theme'
import { useOsStore } from '../os/store'
import { DEMO_STUDIO_PHONE, useStudioStore } from '../store'
import { storageBytes } from '../usage'

/**
 * The preview board's named states (docs/shotcut-design-plan.md 7.1). Each `run` puts the demo
 * data into the state by calling the real store actions, then the board opens `to`.
 * Nothing here is drawn: every screen opened is the real one.
 * States no existing action can reach are listed in GAPS with the reason, never faked.
 */

export interface PreviewState {
  label: string
  to: string
  run: () => void
  /** One line under the link: what to type or look for. */
  note?: string
}
export interface PreviewGroup {
  key: string
  title: string
  states: PreviewState[]
  gaps?: { label: string; why: string }[]
}

const LENS = 'st_lens'
const DAY = 86_400_000
const iso = (days: number) => new Date(Date.now() + days * DAY).toISOString()

const studio = () => useStudioStore.getState()
const os = () => useOsStore.getState()

/** Fresh demo data in both stores, signed in as the demo studio. */
function fresh() {
  studio().resetStudioDemo()
  os().resetOsDemo()
  studio().loginStudio(DEMO_STUDIO_PHONE)
}

/** Fresh data, then the demo studio's paid term moved so it ends `days` from now (TTC admin edits the term). */
function termEnds(days: number) {
  fresh()
  const st = studio().studios.find(x => x.id === LENS)
  if (st) studio().updateStudio(LENS, { sub: { ...st.sub, payment: 'paid', endsAt: iso(days), changedAt: iso(Math.min(days, 0)) } })
}

/** TTC admin's per-studio storage limit set so the demo studio's proofs fill `share` of it. */
function storageAt(share: number) {
  fresh()
  const s = studio()
  const used = storageBytes(LENS, s.events, s.proofs)
  if (used > 0) s.updateStudio(LENS, { storageGb: used / share / 1e9 })
}

/** The open demo gallery (ev_sharma, code demo4821, PIN 2026) with its quota set relative to the saved picks. */
function quotaAt(delta: number) {
  fresh()
  const picks = studio().picks.ev_sharma?.length ?? 0
  studio().updateEvent('ev_sharma', { quota: Math.max(1, picks + delta) })
}

const GALLERY = '/s/demo4821'
const GALLERY_NOTE = 'PIN 2026'

export const GROUPS: PreviewGroup[] = [
  {
    key: 'landing',
    title: 'Landing',
    states: [
      { label: 'Light', to: '/studio', run: () => { studio().logoutStudio(); setTheme('light') } },
      { label: 'Dark', to: '/studio', run: () => { studio().logoutStudio(); setTheme('dark') } },
    ],
  },
  {
    key: 'account',
    title: 'Studio account',
    states: [
      { label: 'Signed out', to: '/studio/login', run: () => studio().logoutStudio() },
      { label: 'New, payment pending', to: '/studio', run: () => { fresh(); studio().markPending(LENS) } },
      { label: 'Active', to: '/studio', run: fresh },
      { label: 'Plan ends in 5 days', to: '/studio', run: () => termEnds(5) },
      { label: 'Ended, links still open', to: '/studio', run: () => termEnds(-2), note: '2 days into the 7-day grace' },
      { label: 'Ended, links stopped', to: '/studio', run: () => termEnds(-10) },
      { label: 'Payment revoked', to: '/studio', run: () => { fresh(); studio().revokePaid(LENS) } },
      { label: 'Account closed', to: '/studio', run: () => { fresh(); studio().cancelStudio(LENS) } },
      { label: 'Storage at 85%', to: '/studio', run: () => storageAt(0.85), note: 'Per-studio limit set by TTC admin' },
      { label: 'Storage full', to: '/studio', run: () => storageAt(1) },
      { label: 'Not onboarded', to: '/studio/welcome', run: () => { fresh(); studio().updateStudio(LENS, { onboarded: false }) } },
    ],
  },
  {
    key: 'select-studio',
    title: 'Select, studio side',
    states: [
      { label: 'Draft, no proofs', to: '/studio/galleries/ev_draft', run: fresh },
      { label: 'Open', to: '/studio/galleries/ev_sharma', run: fresh },
      { label: 'Submitted', to: '/studio/galleries/ev_anbu', run: fresh },
      { label: 'Reopen asked', to: '/studio/galleries/ev_anbu', run: () => { fresh(); studio().askReopen('ev_anbu') } },
      { label: 'Reopened', to: '/studio/galleries/ev_anbu', run: () => { fresh(); studio().reopenEvent('ev_anbu', 7) } },
      { label: 'Closed', to: '/studio/galleries/ev_anbu', run: () => { fresh(); studio().closeEvent('ev_anbu') } },
      { label: 'Archived', to: '/studio/galleries/ev_anbu', run: () => { fresh(); studio().archiveEvent('ev_anbu') } },
    ],
    gaps: [{ label: 'Uploading', why: 'addProofs needs real photo files; the board cannot pick files for you. Upload a few on "Draft, no proofs".' }],
  },
  {
    key: 'select-customer',
    title: 'Select, customer side',
    states: [
      { label: 'Gate', to: GALLERY, run: fresh, note: GALLERY_NOTE },
      { label: 'Wrong PIN', to: GALLERY, run: fresh, note: 'Type any PIN but 2026' },
      { label: 'Open, under quota', to: GALLERY, run: () => quotaAt(10), note: GALLERY_NOTE },
      { label: 'Quota reached', to: GALLERY, run: () => quotaAt(0), note: GALLERY_NOTE },
      { label: 'Over quota', to: GALLERY, run: () => quotaAt(-3), note: GALLERY_NOTE },
      { label: 'With a note on a photo', to: GALLERY, run: () => {
        fresh()
        const first = studio().picks.ev_sharma?.[0]
        if (first) studio().setPickNote('ev_sharma', first.proofId, 'Brighten this one a little')
      }, note: GALLERY_NOTE },
      { label: 'Submitted', to: GALLERY, run: () => { fresh(); studio().submitSelection('ev_sharma') }, note: GALLERY_NOTE },
      { label: 'Request sent', to: GALLERY, run: () => { fresh(); studio().submitSelection('ev_sharma'); studio().askReopen('ev_sharma') }, note: GALLERY_NOTE },
      { label: 'Closed', to: GALLERY, run: () => { fresh(); studio().closeEvent('ev_sharma') }, note: GALLERY_NOTE },
      { label: 'Archived', to: GALLERY, run: () => { fresh(); studio().archiveEvent('ev_sharma') } },
      { label: 'Paused (studio links stopped)', to: GALLERY, run: () => termEnds(-10) },
      { label: 'Not found', to: '/s/nosuch00', run: fresh },
      { label: 'One-by-one mode on', to: GALLERY, run: () => { fresh(); studio().updateStudio(LENS, { pickerVersion: 'swipe' }) }, note: GALLERY_NOTE },
      { label: 'Portal (divya2rk)', to: '/p/divya2rk', run: fresh, note: 'PIN 4821' },
      { label: 'Portal (meera7wq)', to: '/p/meera7wq', run: fresh, note: 'PIN 1234' },
    ],
  },
  {
    key: 'poses',
    title: 'Poses',
    states: [
      { label: 'Not sent', to: '/studio/events/pj_divya', run: () => {
        fresh()
        if (os().projects.find(p => p.id === 'pj_divya')?.poses?.sentAt) os().togglePoseSend('pj_divya')
      } },
      { label: 'Sent, none liked', to: '/poses/divya2rk', run: () => {
        fresh()
        const p = os().projects.find(x => x.id === 'pj_divya')
        if (p?.poses && !p.poses.sentAt) os().togglePoseSend('pj_divya')
        os().reopenPoses('pj_divya')
        for (const id of Object.keys(p?.poses?.picks ?? {})) os().setPosePick('pj_divya', id, undefined)
      }, note: 'PIN 4821' },
      { label: 'Some liked', to: '/poses/divya2rk', run: () => {
        fresh()
        const p = os().projects.find(x => x.id === 'pj_divya')
        if (p?.poses && !p.poses.sentAt) os().togglePoseSend('pj_divya')
        os().reopenPoses('pj_divya')
        for (const id of p?.poses?.ids.slice(0, 4) ?? []) os().setPosePick('pj_divya', id, 'yes')
      }, note: 'PIN 4821' },
      { label: 'Sent to the studio', to: '/poses/divya2rk', run: () => {
        fresh()
        const p = os().projects.find(x => x.id === 'pj_divya')
        if (p?.poses && !p.poses.sentAt) os().togglePoseSend('pj_divya')
        for (const id of p?.poses?.ids.slice(0, 4) ?? []) os().setPosePick('pj_divya', id, 'yes')
        os().submitPoses('pj_divya')
      }, note: 'PIN 4821' },
      { label: 'Shot list', to: '/shots/divya2rk', run: fresh, note: 'PIN 4821' },
    ],
  },
  {
    key: 'files',
    title: 'Files & Backup',
    states: [
      { label: 'No drives', to: '/studio/drives', run: () => { fresh(); studio().removeDrive('dr_a') } },
      { label: 'Never scanned', to: '/studio/drives', run: fresh },
      { label: 'Missing', to: '/studio/drives', run: () => { fresh(); studio().updateDrive('dr_a', { status: 'missing' }) } },
      { label: 'Retired', to: '/studio/drives', run: () => { fresh(); studio().updateDrive('dr_a', { status: 'retired' }) } },
    ],
    gaps: [
      { label: 'Scanned', why: 'A scan reads a real drive folder into IndexedDB (ScanFlow); recordScan alone leaves no file list. Scan any folder on "Never scanned".' },
      { label: 'Stale', why: 'Follows from a real scan ageing; needs a scanned drive first.' },
      { label: 'A browser that cannot write to drives', why: 'Decided by the browser (File System Access API). Open /studio/drives in Safari or Firefox.' },
    ],
  },
]
