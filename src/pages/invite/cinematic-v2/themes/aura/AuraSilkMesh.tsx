import { useEffect, useMemo, useRef } from "react"
import { useFrame, useThree } from "@react-three/fiber"
import * as THREE from "three"
import type { ScrollClock } from "../../core/ScrollClock"
import type { V2ThemeConfig } from "../../core/types"
import { disposeObject3D } from "../../utils/dispose"
import { mix, smoothstep } from "../../utils/easings"
import { AURA_SILK_FRAGMENT, AURA_SILK_VERTEX } from "./auraSilk.glsl"

const SHADOW_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

const SHADOW_FRAG = /* glsl */ `
uniform vec3 uColor;
uniform float uOpacity;
varying vec2 vUv;
void main() {
  float d = length((vUv - 0.5) * 2.0);
  float falloff = 1.0 - smoothstep(0.0, 0.92, d);
  float a = falloff * falloff * uOpacity;
  gl_FragColor = vec4(uColor, a);
}
`

/**
 * Dual-layered scroll-driven 3D silk drapes for AURA.
 * At scroll 0, the silk veils gather near center; as the guest scrolls,
 * they part gracefully and sweep around the emerging invitation typography,
 * continuing a gentle living breath whenever scrolling pauses.
 */
export function AuraSilkMesh({
  config,
  scrollClock,
}: {
  config: V2ThemeConfig
  scrollClock: ScrollClock
}) {
  const groupRef = useRef<THREE.Group>(null)
  const leftRef = useRef<THREE.Mesh>(null)
  const rightRef = useRef<THREE.Mesh>(null)
  const canopyRef = useRef<THREE.Mesh>(null)
  const leftMat = useRef<THREE.ShaderMaterial>(null)
  const rightMat = useRef<THREE.ShaderMaterial>(null)
  const canopyMat = useRef<THREE.ShaderMaterial>(null)
  const shadowMat = useRef<THREE.ShaderMaterial>(null)
  const size = useThree((s) => s.size)
  const isPortrait = size.width / Math.max(1, size.height) < 0.92

  const makeUniforms = (primary: string, secondary: string, opacity: number) => ({
    uTime: { value: 0 },
    uProgress: { value: 0.4 },
    uWindStrength: { value: 0.55 },
    uFoldIntensity: { value: 0.95 },
    uLightIntensity: { value: 1.0 },
    uPrimary: { value: new THREE.Color(primary) },
    uSecondary: { value: new THREE.Color(secondary) },
    uRimColor: { value: new THREE.Color("#FFFDF9") },
    uKeyDir: { value: new THREE.Vector3(...config.lighting.key.position).normalize() },
    uOpacity: { value: opacity },
  })

  const leftUniforms = useMemo(() => makeUniforms("#FFFDF8", "#E6D6C1", 0.9), [config.lighting.key.position])
  const rightUniforms = useMemo(() => makeUniforms("#FAF4EB", "#DEC9B0", 0.78), [config.lighting.key.position])
  const canopyUniforms = useMemo(() => makeUniforms("#FFFDF9", "#EFE2D1", 0.46), [config.lighting.key.position])

  const shadowUniforms = useMemo(
    () => ({
      uColor: { value: new THREE.Color(config.shadows.groundColor) },
      uOpacity: { value: config.shadows.groundOpacity * 0.45 },
    }),
    [config.shadows.groundColor, config.shadows.groundOpacity],
  )

  useEffect(() => {
    const g = groupRef.current
    return () => disposeObject3D(g)
  }, [])

  useFrame((state) => {
    const p = scrollClock.progress
    const elapsed = state.clock.elapsedTime

    // Phase 1 establishes gathered silk drapes; Phase 2–3 sweeps them gracefully open around names
    const part = smoothstep(p, 0.16, 0.46)
    const settle = smoothstep(p, 0.78, 1.0)
    const spreadX = isPortrait ? mix(0.22, 1.08, part) : mix(0.26, 1.56, part)
    const spreadY = isPortrait ? mix(0.08, 0.96, part) : 0.0

    // Keep shader progress in active sculpted unfolding band with gentle lingering wind in landing
    const shaderP = mix(0.26, 0.98, p)
    const wind = mix(0.84, 0.48, settle)
    const fold = mix(1.22, 0.86, p)

    if (leftRef.current) {
      leftRef.current.position.set(-spreadX, spreadY + 0.08, -0.15 - p * 0.14)
      leftRef.current.rotation.set(-0.06, 0.28 - part * 0.12, -0.1 + p * 0.08)
    }
    if (rightRef.current) {
      rightRef.current.position.set(spreadX, -spreadY * 0.65 - 0.04, -0.35 + p * 0.12)
      rightRef.current.rotation.set(0.08, -0.26 + part * 0.12, 0.12 - p * 0.06)
    }
    if (canopyRef.current) {
      canopyRef.current.position.set(Math.sin(elapsed * 0.25) * 0.05, 0.62 - p * 0.18, -1.25)
      canopyRef.current.rotation.set(0.42, Math.sin(p * Math.PI) * 0.14, 1.46 + Math.cos(elapsed * 0.2) * 0.04)
    }

    if (leftMat.current) {
      leftMat.current.uniforms.uTime.value = elapsed
      leftMat.current.uniforms.uProgress.value = shaderP
      leftMat.current.uniforms.uWindStrength.value = wind
      leftMat.current.uniforms.uFoldIntensity.value = fold
    }
    if (rightMat.current) {
      rightMat.current.uniforms.uTime.value = elapsed * 0.92 + 2.4
      rightMat.current.uniforms.uProgress.value = shaderP
      rightMat.current.uniforms.uWindStrength.value = wind * 0.9
      rightMat.current.uniforms.uFoldIntensity.value = fold * 0.92
    }
    if (canopyMat.current) {
      canopyMat.current.uniforms.uTime.value = elapsed * 0.78 + 4.8
      canopyMat.current.uniforms.uProgress.value = mix(0.48, 0.96, p)
      canopyMat.current.uniforms.uWindStrength.value = wind * 0.65
      canopyMat.current.uniforms.uFoldIntensity.value = fold * 0.72
    }
    if (shadowMat.current) {
      shadowMat.current.uniforms.uOpacity.value = config.shadows.groundOpacity * mix(0.55, 0.35, settle)
    }
  })

  const scale: [number, number, number] = isPortrait ? [0.68, 0.84, 1.0] : [0.84, 0.9, 1.0]

  return (
    <group ref={groupRef}>
      {/* Rear horizontal sheer silk canopy maintaining atmospheric depth through landing */}
      <mesh ref={canopyRef} scale={[scale[0] * 1.45, scale[1] * 1.15, 1]}>
        <planeGeometry args={[1, 1, 72, 52]} />
        <shaderMaterial
          ref={canopyMat}
          vertexShader={AURA_SILK_VERTEX}
          fragmentShader={AURA_SILK_FRAGMENT}
          uniforms={canopyUniforms}
          transparent
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>

      <mesh ref={leftRef} scale={scale}>
        <planeGeometry args={[1, 1, 96, 72]} />
        <shaderMaterial
          ref={leftMat}
          vertexShader={AURA_SILK_VERTEX}
          fragmentShader={AURA_SILK_FRAGMENT}
          uniforms={leftUniforms}
          transparent
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>

      <mesh ref={rightRef} scale={[scale[0] * 0.94, scale[1] * 0.96, 1]}>
        <planeGeometry args={[1, 1, 88, 64]} />
        <shaderMaterial
          ref={rightMat}
          vertexShader={AURA_SILK_VERTEX}
          fragmentShader={AURA_SILK_FRAGMENT}
          uniforms={rightUniforms}
          transparent
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>

      <mesh position={[0, -1.65, -0.3]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[4.4, 2.8]} />
        <shaderMaterial
          ref={shadowMat}
          vertexShader={SHADOW_VERT}
          fragmentShader={SHADOW_FRAG}
          uniforms={shadowUniforms}
          transparent
          depthWrite={false}
        />
      </mesh>
    </group>
  )
}
