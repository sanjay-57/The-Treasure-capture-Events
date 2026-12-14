import { lazy, Suspense, type ReactNode } from 'react'
import { Navigate, Route, Routes } from 'react-router'
import { BACKEND } from './api/mode'
import { ReactLenis } from 'lenis/react'
import { MotionConfig } from 'motion/react'
import { LangSync, RequireAdmin, Toaster } from './components/layout/Shell'
import { ThemeSync } from './lib/theme'
import { LampLoader } from './components/Lamp'

// This build is the photographer product only: the studio app, its customers'
// pages and the admin that runs it. The studio is reached only at /studio; the
// plain address shows a holding page for the full website until that site returns.
const ComingSoon = lazy(() => import('./pages/ComingSoon'))

// Admin is for staff only, so it's split out of the studio bundle.
const AdminLogin = lazy(() => import('./pages/admin/AdminLogin'))
const AdminLayout = lazy(() => import('./pages/admin/AdminLayout'))
const AdminServer = lazy(() => import('./pages/admin/Server'))
const AdminPoses = lazy(() => import('./pages/admin/Poses'))
const AdminStudios = lazy(() => import('./pages/admin/photographers/Studios'))
const AdminStudioDetail = lazy(() => import('./pages/admin/photographers/StudioDetail'))
const AdminApprovals = lazy(() => import('./pages/admin/photographers/Approvals'))
const AdminPlans = lazy(() => import('./pages/admin/photographers/Plans'))
const AdminCustomerDetail = lazy(() => import('./pages/admin/photographers/CustomerDetail'))

// Studio app (src/saas): own layouts.
const StudioService = lazy(() => import('./saas/studio/ServicePage'))
const StudioLogin = lazy(() => import('./saas/studio/StudioLogin'))
const StudioLayout = lazy(() => import('./saas/studio/StudioLayout'))
const StudioOnboarding = lazy(() => import('./saas/studio/Onboarding'))
const StudioEventNew = lazy(() => import('./saas/studio/EventNew'))
const StudioEventDetail = lazy(() => import('./saas/studio/EventDetail'))
const StudioAccount = lazy(() => import('./saas/studio/Account'))
const StudioDrives = lazy(() => import('./saas/drives/Drives'))
const StudioDriveSearch = lazy(() => import('./saas/drives/Search'))
const StudioDriveDetail = lazy(() => import('./saas/drives/DriveDetail'))
const StudioDriveEvents = lazy(() => import('./saas/drives/EventsView'))
const OsDashboard = lazy(() => import('./saas/os/screens/Dashboard'))
const OsProjects = lazy(() => import('./saas/os/screens/Projects'))
const OsProjectEditor = lazy(() => import('./saas/os/screens/ProjectEditor'))
const OsPostProduction = lazy(() => import('./saas/os/screens/PostProduction'))
const OsProfile = lazy(() => import('./saas/os/screens/Profile'))
const OsPoseGallery = lazy(() => import('./saas/os/screens/PoseGallery'))
const OsHow = lazy(() => import('./saas/os/screens/How'))
// Preview board (docs/shotcut-design-plan.md 7.1): dev builds or VITE_PREVIEW=true, browser-only backend only.
const SHOW_PREVIEW = (import.meta.env.DEV || import.meta.env.VITE_PREVIEW === 'true') && BACKEND === 'mock'
const PreviewBoard = SHOW_PREVIEW ? lazy(() => import('./saas/preview/PreviewBoard')) : null

// The studio's customers: white-labelled pages opened from links the studio shares.
const ClientGallery = lazy(() => import('./saas/client/ClientGallery'))
const PoseChooser = lazy(() => import('./saas/poses/PoseChooser'))
const ShotList = lazy(() => import('./saas/poses/ShotList'))
const ClientPortal = lazy(() => import('./saas/portal/Portal'))

/** Blank placeholder while a lazy page loads. */
const Lazy = ({ children }: { children: ReactNode }) => <Suspense fallback={<LampLoader />}>{children}</Suspense>

const adminFallback = <div className="min-h-screen bg-ink" />

export default function App() {
  return (
    <ReactLenis root options={{ lerp: 0.1, wheelMultiplier: 1, smoothWheel: true }}>
      <MotionConfig reducedMotion="user">
        <LangSync />
        <ThemeSync />
        <Routes>
          <Route index element={<Lazy><ComingSoon /></Lazy>} />
          <Route path="for-photographers" element={<Navigate to="/studio" replace />} />
          <Route path="for-photographers/:service" element={<Lazy><StudioService /></Lazy>} />

          <Route path="gallery/:slug" element={<Lazy><ClientGallery /></Lazy>} />
          <Route path="s/:code" element={<Lazy><ClientGallery /></Lazy>} />
          <Route path="poses/:code" element={<Lazy><PoseChooser /></Lazy>} />
          <Route path="shots/:code" element={<Lazy><ShotList /></Lazy>} />
          <Route path="p/:code/*" element={<Lazy><ClientPortal /></Lazy>} />

          {PreviewBoard && <Route path="studio/preview" element={<Lazy><PreviewBoard /></Lazy>} />}
          <Route path="studio/login" element={<Lazy><StudioLogin /></Lazy>} />
          <Route path="studio" element={<Lazy><StudioLayout /></Lazy>}>
            <Route index element={<Lazy><OsDashboard /></Lazy>} />
            <Route path="welcome" element={<Lazy><StudioOnboarding /></Lazy>} />
            <Route path="events" element={<Lazy><OsProjects /></Lazy>} />
            <Route path="events/:id" element={<Lazy><OsProjectEditor /></Lazy>} />
            <Route path="galleries" element={<Lazy><OsPostProduction /></Lazy>} />
            <Route path="galleries/new" element={<Lazy><StudioEventNew /></Lazy>} />
            <Route path="galleries/:id" element={<Lazy><StudioEventDetail /></Lazy>} />
            <Route path="projects" element={<Navigate to="/studio/events" replace />} />
            <Route path="drives" element={<Lazy><StudioDrives /></Lazy>} />
            <Route path="drives/search" element={<Lazy><StudioDriveSearch /></Lazy>} />
            <Route path="drives/events" element={<Lazy><StudioDriveEvents /></Lazy>} />
            <Route path="drives/:id" element={<Lazy><StudioDriveDetail /></Lazy>} />
            <Route path="account" element={<Lazy><StudioAccount /></Lazy>} />
            <Route path="poses" element={<Lazy><OsPoseGallery /></Lazy>} />
            <Route path="profile" element={<Lazy><OsProfile /></Lazy>} />
            <Route path="settings" element={<Navigate to="/studio" replace />} />
            <Route path="how" element={<Lazy><OsHow /></Lazy>} />
            <Route path="*" element={<Navigate to="/studio" replace />} />
          </Route>

          <Route path="admin/login" element={<Suspense fallback={adminFallback}><AdminLogin /></Suspense>} />
          <Route path="admin" element={<RequireAdmin><Suspense fallback={adminFallback}><AdminLayout /></Suspense></RequireAdmin>}>
            <Route index element={<Navigate to="/admin/photographers" replace />} />
            <Route path="photographers" element={<AdminStudios />} />
            <Route path="photographers/approvals" element={<AdminApprovals />} />
            <Route path="photographers/plans" element={<AdminPlans />} />
            <Route path="photographers/:id" element={<AdminStudioDetail />} />
            <Route path="photographers/:id/customers/:code" element={<AdminCustomerDetail />} />
            <Route path="poses" element={<AdminPoses />} />
            <Route path="server" element={<AdminServer />} />
          </Route>

          {/* Everything else, including the old main-site pages, opens the Coming soon page. */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        <Toaster />
      </MotionConfig>
    </ReactLenis>
  )
}
