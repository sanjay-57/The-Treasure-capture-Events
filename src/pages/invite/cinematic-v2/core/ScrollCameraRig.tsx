import { useMemo, useRef } from "react"
import { useFrame, useThree } from "@react-three/fiber"
import * as THREE from "three"
import { computeResponsiveFraming, detectV2Quality } from "../responsive/framing"
import { clamp01, mix, smoothstep } from "../utils/easings"
import type { ScrollClock } from "./ScrollClock"
import type { V2CameraConfig } from "./types"

export interface CameraKeyframe {
  p: number
  pos: readonly [number, number, number]
  look: readonly [number, number, number]
}

const DEFAULT_PATH: readonly CameraKeyframe[] = [
  { p: 0.0, pos: [0.0, 0.25, 5.4], look: [0.0, 0.08, 0.0] },
  { p: 0.34, pos: [-0.36, 0.08, 4.55], look: [0.08, 0.02, 0.0] },
  { p: 0.66, pos: [0.32, -0.05, 4.15], look: [-0.06, -0.02, 0.0] },
  { p: 1.0, pos: [0.0, 0.02, 4.45], look: [0.0, 0.0, 0.0] },
]

/**
 * Scroll-driven + living-ambient 3D camera controller.
 * Shifts perspective smoothly across the 4 narrative chapters as the guest scrolls,
 * while maintaining subtle breathing motion even when scrolling pauses.
 */
export function ScrollCameraRig({
  scrollClock,
  cameraConfig,
  keyframes = DEFAULT_PATH,
}: {
  scrollClock: ScrollClock
  cameraConfig: V2CameraConfig
  keyframes?: readonly CameraKeyframe[]
}) {
  const camera = useThree((s) => s.camera)
  const size = useThree((s) => s.size)
  const quality = useMemo(() => detectV2Quality(), [])
  const lookTarget = useRef(new THREE.Vector3(...keyframes[0].look))

  useFrame((state) => {
    const p = clamp01(scrollClock.progress)
    const framing = computeResponsiveFraming(size.width, size.height, cameraConfig, quality)

    let i = 0
    while (i < keyframes.length - 2 && p >= keyframes[i + 1].p) i++
    const a = keyframes[i]
    const b = keyframes[i + 1]
    const k = smoothstep(p, a.p, b.p)

    const elapsed = state.clock.elapsedTime
    const swayX = Math.sin(elapsed * cameraConfig.swayFrequency) * cameraConfig.swayAmplitude
    const swayY = Math.cos(elapsed * cameraConfig.swayFrequency * 0.72) * (cameraConfig.swayAmplitude * 0.6)

    const x = mix(a.pos[0], b.pos[0], k) + swayX
    const y = mix(a.pos[1], b.pos[1], k) + swayY
    const z = mix(a.pos[2], b.pos[2], k) * framing.distanceScale

    camera.position.set(x, y, z)

    lookTarget.current.set(
      mix(a.look[0], b.look[0], k),
      mix(a.look[1], b.look[1], k),
      mix(a.look[2], b.look[2], k),
    )
    camera.lookAt(lookTarget.current)
  })

  return null
}
