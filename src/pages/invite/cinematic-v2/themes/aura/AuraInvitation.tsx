import { MotionIntegratedShell } from "../../components/MotionIntegratedShell"
import { EditorialLightRig } from "../../core/EditorialLightRig"
import { ScrollCameraRig, type CameraKeyframe } from "../../core/ScrollCameraRig"
import { V2_THEMES } from "../../core/designTokens"
import type { V2SceneProps } from "../../core/types"
import { AuraSilkMesh } from "./AuraSilkMesh"

const AURA_CAMERA_PATH: readonly CameraKeyframe[] = [
  { p: 0.0, pos: [0.0, 0.22, 5.1], look: [0.0, 0.06, 0.0] },
  { p: 0.30, pos: [-0.24, 0.08, 4.48], look: [0.0, 0.02, 0.0] },
  { p: 0.50, pos: [0.16, 0.02, 4.3], look: [0.0, 0.0, 0.0] },
  { p: 0.72, pos: [-0.14, -0.04, 4.2], look: [0.0, 0.0, 0.0] },
  { p: 1.0, pos: [0.0, 0.02, 4.5], look: [0.0, 0.0, 0.0] },
]

function AuraFallbackArt({ accent }: { accent: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 800 340"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-x-0 top-0 h-[36%] w-full opacity-80"
    >
      <defs>
        <linearGradient id="aura-silk-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFFDF9" stopOpacity="0.95" />
          <stop offset="52%" stopColor="#EADBC8" stopOpacity="0.65" />
          <stop offset="100%" stopColor="#FAF7F2" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path
        d="M0,0 L800,0 L800,155 C650,220 510,120 380,185 C240,255 120,165 0,210 Z"
        fill="url(#aura-silk-grad)"
      />
      <path
        d="M0,85 C160,145 290,75 440,138 C590,200 700,118 800,145"
        fill="none"
        stroke={accent}
        strokeOpacity="0.24"
        strokeWidth="1.2"
      />
    </svg>
  )
}

/**
 * AURA — Floating Silk (Motion-Integrated Cinematic Invitation)
 * Scroll-driven dual 3D silk drapes + continuous evolving warm ivory atmosphere.
 */
export function AuraInvitation(props: V2SceneProps) {
  const config = V2_THEMES.aura

  return (
    <MotionIntegratedShell
      {...props}
      config={config}
      fallbackArtwork={<AuraFallbackArt accent={config.palette.accent} />}
      renderBackdrop={(p) => (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background: `radial-gradient(70% 55% at ${(48 + p * 12).toFixed(1)}% ${(38 + p * 10).toFixed(1)}%, rgba(216,193,157,${(0.14 + p * 0.14).toFixed(3)}), transparent 72%)`,
          }}
        />
      )}
      renderScene={({ scrollClock }) => (
        <>
          <EditorialLightRig lighting={config.lighting} scrollClock={scrollClock} />
          <ScrollCameraRig scrollClock={scrollClock} cameraConfig={config.camera} keyframes={AURA_CAMERA_PATH} />
          <AuraSilkMesh config={config} scrollClock={scrollClock} />
        </>
      )}
    />
  )
}
