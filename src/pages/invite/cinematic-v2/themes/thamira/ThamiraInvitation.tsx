import { MotionIntegratedShell } from "../../components/MotionIntegratedShell"
import { EditorialLightRig } from "../../core/EditorialLightRig"
import { ScrollCameraRig, type CameraKeyframe } from "../../core/ScrollCameraRig"
import { V2_THEMES } from "../../core/designTokens"
import type { V2SceneProps } from "../../core/types"
import { ThamiraHeritageScene } from "./ThamiraHeritageScene"

const THAMIRA_CAMERA_PATH: readonly CameraKeyframe[] = [
  { p: 0.0, pos: [0.0, 0.16, 5.1], look: [0.0, 0.04, 0.0] },
  { p: 0.30, pos: [-0.14, 0.06, 4.48], look: [0.0, 0.02, 0.0] },
  { p: 0.50, pos: [0.1, 0.02, 4.28], look: [0.0, 0.0, 0.0] },
  { p: 0.72, pos: [0.0, -0.04, 4.16], look: [0.0, 0.0, 0.0] },
  { p: 1.0, pos: [0.0, 0.02, 4.45], look: [0.0, 0.0, 0.0] },
]

function ThamiraFallbackArt({ metallic, accent }: { metallic: string; accent: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 400 400"
      className="pointer-events-none absolute inset-0 m-auto h-[74vmin] w-[74vmin] opacity-20"
    >
      <circle cx="200" cy="200" r="165" fill="none" stroke={metallic} strokeWidth="1.2" />
      <circle cx="200" cy="200" r="145" fill="none" stroke={accent} strokeWidth="0.7" />
    </svg>
  )
}

/**
 * THAMIRA — The Living Heritage (Motion-Integrated Cinematic Invitation)
 */
export function ThamiraInvitation(props: V2SceneProps) {
  const config = V2_THEMES.thamira

  return (
    <MotionIntegratedShell
      {...props}
      config={config}
      fallbackArtwork={<ThamiraFallbackArt metallic={config.palette.metallic} accent={config.palette.accent} />}
      renderBackdrop={(p) => (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background: `radial-gradient(64% 52% at 50% ${(42 + p * 12).toFixed(1)}%, rgba(157,124,71,${(0.18 + p * 0.14).toFixed(3)}), transparent 75%)`,
          }}
        />
      )}
      renderScene={({ scrollClock }) => (
        <>
          <EditorialLightRig lighting={config.lighting} scrollClock={scrollClock} />
          <ScrollCameraRig scrollClock={scrollClock} cameraConfig={config.camera} keyframes={THAMIRA_CAMERA_PATH} />
          <ThamiraHeritageScene config={config} scrollClock={scrollClock} />
        </>
      )}
    />
  )
}
