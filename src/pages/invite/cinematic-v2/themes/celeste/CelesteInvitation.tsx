import { MotionIntegratedShell } from "../../components/MotionIntegratedShell"
import { EditorialLightRig } from "../../core/EditorialLightRig"
import { ScrollCameraRig, type CameraKeyframe } from "../../core/ScrollCameraRig"
import { V2_THEMES } from "../../core/designTokens"
import type { V2SceneProps } from "../../core/types"
import { CelesteSkyScene } from "./CelesteSkyScene"

const CELESTE_CAMERA_PATH: readonly CameraKeyframe[] = [
  { p: 0.0, pos: [-0.38, 0.24, 5.25], look: [0.0, 0.04, 0.0] },
  { p: 0.30, pos: [0.28, 0.08, 4.48], look: [0.0, 0.02, 0.0] },
  { p: 0.50, pos: [-0.14, 0.0, 4.28], look: [0.0, 0.0, 0.0] },
  { p: 0.72, pos: [0.14, -0.05, 4.18], look: [0.0, 0.0, 0.0] },
  { p: 1.0, pos: [0.0, 0.02, 4.52], look: [0.0, 0.0, 0.0] },
]

function CelesteFallbackArt({ accent }: { accent: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 400 400"
      className="pointer-events-none absolute inset-0 m-auto h-[72vmin] w-[72vmin] opacity-30"
    >
      <circle cx="200" cy="200" r="165" fill="none" stroke={accent} strokeWidth="1" strokeDasharray="4 8" />
      <circle cx="200" cy="200" r="135" fill="none" stroke="#CBD5E1" strokeWidth="0.8" />
    </svg>
  )
}

/**
 * CELESTE — The Celestial Reveal (Motion-Integrated Cinematic Invitation)
 */
export function CelesteInvitation(props: V2SceneProps) {
  const config = V2_THEMES.celeste

  return (
    <MotionIntegratedShell
      {...props}
      config={config}
      fallbackArtwork={<CelesteFallbackArt accent={config.palette.accent} />}
      renderScene={({ scrollClock }) => (
        <>
          <EditorialLightRig lighting={config.lighting} scrollClock={scrollClock} />
          <ScrollCameraRig scrollClock={scrollClock} cameraConfig={config.camera} keyframes={CELESTE_CAMERA_PATH} />
          <CelesteSkyScene config={config} scrollClock={scrollClock} />
        </>
      )}
    />
  )
}
