import type { ComponentType } from 'react'
import type { ToolKey } from '@/saas/brand/index'
import { studioServicePath, type ServiceSlug } from '../services'
import { EventsProgress } from './EventsProgress'
import { PhotoChoosing } from './PhotoChoosing'
import { PoseManager } from './PoseManager'
import { RawStays } from './RawStays'
import { StorageManager } from './StorageManager'

/**
 * The five numbered tools on the landing, the same in both themes. Only what the
 * `paid` branch does (plan section 4); nothing that is not built is listed.
 */
export interface LandingTool {
  n: string
  title: string
  /** The two-line description under an open row. */
  body: string
  /** The logo tile this row maps to; Events & progress has none. */
  tile?: ToolKey
  caption: string
  Demo: ComponentType<{ active: boolean }>
  /** Where "How it works" goes. */
  service?: ServiceSlug
}

export const LANDING_TOOLS: LandingTool[] = [
  {
    n: '01',
    title: 'Photo choosing',
    body: 'Customers heart photos on their phone, under your logo, within the quota and with notes like “crop tighter”. One WhatsApp link with PIN and QR.',
    tile: 'select',
    caption: 'CUSTOMER VIEW',
    Demo: PhotoChoosing,
    service: 'gallery',
  },
  {
    n: '02',
    title: 'RAW stays with you',
    body: 'Only a 2048 px watermarked proof of about 1 MB goes up. A wedding takes about 2 GB instead of 100 GB, and the picks come back as a filename list for Lightroom.',
    tile: 'select',
    caption: 'POST PRODUCTION',
    Demo: RawStays,
    service: 'gallery',
  },
  {
    n: '03',
    title: 'Pose manager',
    body: 'Pose lists by event and tradition. The customer taps the poses they like, and those become your crew’s shot list for the day.',
    tile: 'poses',
    caption: 'CUSTOMER VIEW',
    Demo: PoseManager,
    service: 'poses',
  },
  {
    n: '04',
    title: 'Files & Backup',
    body: 'Scan each drive once and name its shelf. Search a couple or a filename and see which drive holds the RAWs. Scanning runs in Chrome or Edge on a computer.',
    tile: 'files',
    caption: 'DATA · DRIVES',
    Demo: StorageManager,
    service: 'storage',
  },
  {
    n: '05',
    title: 'Events & progress',
    body: 'Bookings and progress for every event: eight work stages from Booked to Delivered, and a CSV import for the events you already have.',
    caption: 'EVENTS',
    Demo: EventsProgress,
  },
]

export const toolHref = (t: LandingTool) => (t.service ? studioServicePath(t.service) : undefined)
