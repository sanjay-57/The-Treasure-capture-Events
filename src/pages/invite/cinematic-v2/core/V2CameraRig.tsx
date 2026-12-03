import { useMemo, useRef } from "react"
import { useFrame, useThree } from "@react-three/fiber"
import * as THREE from "three"
import { computeResponsiveFraming, detectV2Quality } from "../responsive/framing"
import { CURVES, mix } from "../utils/easings"
import type { TimelineClock } from "./TimelineClock"
import type { V2CameraConfig, V2EasingConfig } from "./types"

/**
 * Shared 5-second luxury camera controller.
 * Moves along a calm, unhurried curve and adapts distance to viewport aspect ratio.
 */
export function V2CameraRig({
  clock,
  cameraConfig,
  easing,
}: {
  clock: TimelineClock
  cameraConfig: V2CameraConfig
  easing: V2EasingConfig
}) {
  const camera = useThree((s) => s.camera)
  const size = useThree((s) => s.size)
  const quality = useMemo(() => detectV2Quality(), [])
  const lookTarget = useRef(new THREE.Vector3(...cameraConfig.startLook))

  useFrame((state) => {
    const t = clock.time
    const progress = clock.progress
    const curve = CURVES[easing.cameraCurve](progress)
    const framing = computeResponsiveFraming(size.width, size.height, cameraConfig, quality)

    const swayX = Math.sin(state.clock.elapsedTime * cameraConfig.swayFrequency) * cameraConfig.swayAmplitude
    const swayY = Math.cos(state.clock.elapsedTime * cameraConfig.swayFrequency * 0.72) * (cameraConfig.swayAmplitude * 0.6)

    // Ease sway down gently once settled so typography reads with rock-steady composure.
    const swayWeight = 1 - CURVES.settle(Math.max(0, (t - 3.6) / 1.4))

    const x = mix(cameraConfig.startPos[0], cameraConfig.endPos[0], curve) + swayX * swayWeight
    const y = mix(cameraConfig.startPos[1], cameraConfig.endPos[1], curve) + swayY * swayWeight
    const z = mix(cameraConfig.startPos[2], cameraConfig.endPos[2], curve) * framing.distanceScale

    camera.position.set(x, y, z)

    lookTarget.current.set(
      mix(cameraConfig.startLook[0], cameraConfig.endLook[0], curve),
      mix(cameraConfig.startLook[1], cameraConfig.endLook[1], curve),
      mix(cameraConfig.startLook[2], cameraConfig.endLook[2], curve),
    )
    camera.lookAt(lookTarget.current)
  })

  return null
}
