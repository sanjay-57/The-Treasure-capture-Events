import { MotionIntegratedShell } from "../../components/MotionIntegratedShell"
import { EditorialLightRig } from "../../core/EditorialLightRig"
import { ScrollCameraRig, type CameraKeyframe } from "../../core/ScrollCameraRig"
import { V2_THEMES } from "../../core/designTokens"
import type { V2SceneProps } from "../../core/types"
import { SolenneArchScene } from "./SolenneArchScene"

const SOLENNE_CAMERA_PATH: readonly CameraKeyframe[] = [
  { p: 0.0, pos: [0.36, -0.08, 5.1], look: [0.0, 0.05, -0.4] },
  { p: 0.30, pos: [-0.26, 0.06, 3.25], look: [0.0, 0.02, -1.2] },
  { p: 0.50, pos: [0.16, 0.05, 2.35], look: [0.0, 0.0, -1.75] },
  { p: 0.72, pos: [-0.1, 0.04, 1.4], look: [0.0, 0.0, -2.15] },
  { p: 1.0, pos: [0.0, 0.02, 0.55], look: [0.0, 0.0, -2.5] },
]

function SolenneFallbackArt({ accent }: { accent: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 390 420"
      className="pointer-events-none absolute inset-x-0 top-0 mx-auto h-[55%] w-full max-w-[440px] opacity-35"
    >
      <path d="M55,400 L55,190 A140,140 0 0 1 335,190 L335,400" fill="none" stroke={accent} strokeWidth="1.2" />
      <path d="M75,400 L75,195 A120,120 0 0 1 315,195 L315,400" fill="none" stroke={accent} strokeWidth="0.7" />
    </svg>
  )
}

/**
 * SOLENNE — The Golden Arch (Motion-Integrated Cinematic Invitation)
 */
export function SolenneInvitation(props: V2SceneProps) {
  const config = V2_THEMES.solenne

  return (
    <MotionIntegratedShell
      {...props}
      config={config}
      fallbackArtwork={<SolenneFallbackArt accent={config.palette.accent} />}
      renderBackdrop={(p) => (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background: `radial-gradient(65% 55% at ${(66 - p * 22).toFixed(1)}% ${(28 + p * 18).toFixed(1)}%, rgba(226,198,152,${(0.24 + p * 0.14).toFixed(3)}), transparent 74%)`,
          }}
        />
      )}
      renderScene={({ scrollClock }) => (
        <>
          <EditorialLightRig lighting={config.lighting} scrollClock={scrollClock} />
          <ScrollCameraRig scrollClock={scrollClock} cameraConfig={config.camera} keyframes={SOLENNE_CAMERA_PATH} />
          <SolenneArchScene config={config} scrollClock={scrollClock} />
        </>
      )}
    />
  )
}
