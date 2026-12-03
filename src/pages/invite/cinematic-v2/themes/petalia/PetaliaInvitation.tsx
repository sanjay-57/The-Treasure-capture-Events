import { MotionIntegratedShell } from "../../components/MotionIntegratedShell"
import { EditorialLightRig } from "../../core/EditorialLightRig"
import { ScrollCameraRig, type CameraKeyframe } from "../../core/ScrollCameraRig"
import { V2_THEMES } from "../../core/designTokens"
import type { V2SceneProps } from "../../core/types"
import { PetaliaGardenScene } from "./PetaliaGardenScene"

const PETALIA_CAMERA_PATH: readonly CameraKeyframe[] = [
  { p: 0.0, pos: [0.0, -0.26, 5.0], look: [0.0, -0.04, 0.0] },
  { p: 0.30, pos: [0.28, 0.06, 4.32], look: [0.0, 0.02, 0.0] },
  { p: 0.50, pos: [-0.14, 0.1, 4.18], look: [0.0, 0.02, 0.0] },
  { p: 0.72, pos: [0.16, 0.05, 4.12], look: [0.0, 0.0, 0.0] },
  { p: 1.0, pos: [0.0, 0.03, 4.42], look: [0.0, 0.0, 0.0] },
]

function PetaliaFallbackArt({ accent }: { accent: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 400 220"
      className="pointer-events-none absolute inset-x-0 top-0 mx-auto h-[34%] w-full max-w-[460px] opacity-55"
    >
      <path d="M20,40 C110,90 155,30 220,70 C285,110 340,45 385,65" fill="none" stroke={accent} strokeWidth="1.2" />
      <circle cx="115" cy="65" r="7" fill="#F4D4D6" />
      <circle cx="220" cy="70" r="8" fill="#FDFBFA" stroke={accent} strokeWidth="0.6" />
      <circle cx="315" cy="58" r="6" fill="#E4C8AA" />
    </svg>
  )
}

/**
 * PETALIA — Garden in Motion (Motion-Integrated Cinematic Invitation)
 */
export function PetaliaInvitation(props: V2SceneProps) {
  const config = V2_THEMES.petalia

  return (
    <MotionIntegratedShell
      {...props}
      config={config}
      fallbackArtwork={<PetaliaFallbackArt accent={config.palette.accent} />}
      renderBackdrop={(p) => (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background: `radial-gradient(66% 52% at ${(35 + p * 30).toFixed(1)}% ${(44 - p * 12).toFixed(1)}%, rgba(223,184,188,${(0.2 + p * 0.14).toFixed(3)}), transparent 74%)`,
          }}
        />
      )}
      renderScene={({ scrollClock }) => (
        <>
          <EditorialLightRig lighting={config.lighting} scrollClock={scrollClock} />
          <ScrollCameraRig scrollClock={scrollClock} cameraConfig={config.camera} keyframes={PETALIA_CAMERA_PATH} />
          <PetaliaGardenScene config={config} scrollClock={scrollClock} />
        </>
      )}
    />
  )
}
