import { useRef } from "react"
import { useFrame } from "@react-three/fiber"
import * as THREE from "three"
import { mix, smoothstep } from "../utils/easings"
import type { ScrollClock } from "./ScrollClock"
import type { V2LightingConfig } from "./types"

/**
 * Reusable studio & daylight rig driven by V2LightingConfig and optional ScrollClock.
 * Lighting establishes gently during Phase 1 (0–2s), sculpts directional depth during
 * Phase 2 (2–4s), and balances warmly for typography across Phases 3–5.
 */
export function EditorialLightRig({
  lighting,
  scrollClock,
}: {
  lighting: V2LightingConfig
  scrollClock?: ScrollClock
}) {
  const ambientRef = useRef<THREE.AmbientLight>(null)
  const keyRef = useRef<THREE.DirectionalLight>(null)
  const rimRef = useRef<THREE.DirectionalLight>(null)

  useFrame(() => {
    if (!scrollClock) return
    const p = scrollClock.progress
    const establish = smoothstep(p, 0.0, 0.22)
    const transformArc = Math.sin(smoothstep(p, 0.16, 0.65) * Math.PI)

    if (ambientRef.current) {
      ambientRef.current.intensity = lighting.ambient.intensity * mix(0.76, 1.04, establish)
    }
    if (keyRef.current) {
      keyRef.current.intensity = lighting.key.intensity * (mix(0.68, 1.02, establish) + transformArc * 0.12)
      keyRef.current.position.set(
        lighting.key.position[0] + Math.sin(p * Math.PI) * 1.1,
        lighting.key.position[1] + (0.5 - p) * 0.4,
        lighting.key.position[2],
      )
    }
    if (rimRef.current) {
      rimRef.current.intensity = lighting.rim.intensity * (0.7 + transformArc * 0.42)
    }
  })

  return (
    <group name="editorial-light-rig">
      <ambientLight ref={ambientRef} color={lighting.ambient.color} intensity={lighting.ambient.intensity} />
      <hemisphereLight
        args={[lighting.hemisphere.sky, lighting.hemisphere.ground, lighting.hemisphere.intensity]}
      />
      <directionalLight
        ref={keyRef}
        position={[...lighting.key.position]}
        color={lighting.key.color}
        intensity={lighting.key.intensity}
      />
      <directionalLight
        ref={rimRef}
        position={[...lighting.rim.position]}
        color={lighting.rim.color}
        intensity={lighting.rim.intensity}
      />
    </group>
  )
}
