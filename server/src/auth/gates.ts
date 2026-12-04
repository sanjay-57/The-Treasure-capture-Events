import type { Docs } from '../docs'
import { sha256 } from '../util'
import type { Grants } from './grants'

type D = Record<string, any>

/** The project a gallery was made for (same studio only); its PIN guards the gallery too. */
export function projectOf(docs: Docs, event: D | undefined): D | undefined {
  return event ? docs.by('projects', 'parent', event.id).map(d => d.doc).find(p => p.studioId === event.studioId) : undefined
}

/** The record whose PIN opens this link: the project, or for a gallery its project when that has a PIN. */
export function pinOwner(docs: Docs, kind: 'project' | 'event', id: string): D | undefined {
  if (kind === 'project') return docs.get('projects', id)
  const event = docs.get('events', id)
  if (!event) return undefined
  const p = projectOf(docs, event)
  return p?.pin ? p : event
}

/** A cancelled project closes its customer links (the gallery made for it too). */
export function linkClosed(docs: Docs, kind: 'project' | 'event', id: string): boolean {
  const p = kind === 'project' ? docs.get('projects', id) : projectOf(docs, docs.get('events', id))
  return p?.status === 'cancelled'
}

/**
 * Fingerprint of the PIN a device typed, kept in its session. When the studio changes or
 * regenerates the PIN the fingerprint no longer matches, so devices let in before have to
 * type the new one. Never sent to the browser.
 */
export const pinStamp = (owner: D | undefined) => sha256(`${owner?.id ?? ''}\u0000${owner?.pin ?? ''}`).slice(0, 16)

/**
 * The session's customer-link grants, minus links whose PIN changed since the device opened
 * them and links of cancelled projects. Checked on every read, so un-cancelling a project
 * opens its links again on devices that have not saved new grants since.
 */
export function liveGates(docs: Docs, g: Grants): Grants {
  const stamps = g.gates.stamps ?? {}
  const ok = (kind: 'project' | 'event') => (id: string) => stamps[id] === pinStamp(pinOwner(docs, kind, id)) && !linkClosed(docs, kind, id)
  const projects = g.gates.projects.filter(ok('project'))
  const events = g.gates.events.filter(ok('event'))
  if (projects.length === g.gates.projects.length && events.length === g.gates.events.length) return g
  return { ...g, gates: { ...g.gates, projects, events } }
}
