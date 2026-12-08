import { lazy, Suspense } from 'react'
import { useParams } from 'react-router'
import { SiteLayout } from '../../components/layout/Shell'
import { STORIES } from '../../lib/gallery'
import { resolveGalleryCode } from '../links'
import { useOsStore } from '../os/store'
import { useStudioStore } from '../store'

const ClientGallery = lazy(() => import('./ClientGallery'))

/**
 * /gallery/:slug is shared by the TTC story pages and photographer customer
 * galleries. A project or event code opens the white-labelled gallery outside
 * the TTC layout; anything else renders SiteLayout, whose outlet is this
 * route's index child (the Story page). Order codes are 8 lowercase
 * alphanumerics and story slugs are hyphenated words, so they don't collide.
 * A code-shaped slug that is neither (a mistyped link) gets the plain,
 * unbranded "not found" of the customer gallery, never our own 404 and its
 * "Book a date", since the customer came from a white-labelled link.
 */
const CODE_SHAPE = /^[a-z0-9]{4,32}$/i

export default function GalleryRoute() {
  const { slug = '' } = useParams()
  const projects = useOsStore(s => s.projects)
  const events = useStudioStore(s => s.events)
  if (!resolveGalleryCode(slug, projects, events) && (STORIES.some(s => s.slug === slug) || !CODE_SHAPE.test(slug))) return <SiteLayout />
  return (
    <Suspense fallback={<div className="min-h-[100svh] bg-white" />}>
      <ClientGallery />
    </Suspense>
  )
}
