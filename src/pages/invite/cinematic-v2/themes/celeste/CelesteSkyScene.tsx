import { useEffect, useMemo, useRef } from "react"
import { useFrame, useThree } from "@react-three/fiber"
import * as THREE from "three"
import type { ScrollClock } from "../../core/ScrollClock"
import type { V2ThemeConfig } from "../../core/types"
import { disposeObject3D } from "../../utils/dispose"
import { smoothstep } from "../../utils/easings"
import {
  CELESTE_ORBIT_FRAGMENT,
  CELESTE_ORBIT_VERTEX,
  CELESTE_SKY_FRAGMENT,
  CELESTE_SKY_VERTEX,
  CELESTE_STAR_FRAGMENT,
  CELESTE_STAR_VERTEX,
} from "./celesteSky.glsl"

const QUIET_STAR_COUNT = 44
const ORBIT_PARTICLE_COUNT = 260

/**
 * CELESTE — Deep midnight-blue atmospheric sky with restrained quiet stars and
 * 260 champagne/silver light particles that gather smoothly from spatial depth
 * into a luminous concentric circular crown framing the typography.
 */
export function CelesteSkyScene({
  config,
  scrollClock,
}: {
  config: V2ThemeConfig
  scrollClock: ScrollClock
}) {
  const groupRef = useRef<THREE.Group>(null)
  const ringGoldRef = useRef<THREE.Mesh>(null)
  const ringSilverRef = useRef<THREE.Mesh>(null)
  const skyMat = useRef<THREE.ShaderMaterial>(null)
  const starMat = useRef<THREE.ShaderMaterial>(null)
  const orbitMat = useRef<THREE.ShaderMaterial>(null)
  const ringGoldMat = useRef<THREE.MeshStandardMaterial>(null)
  const ringSilverMat = useRef<THREE.MeshStandardMaterial>(null)

  const size = useThree((s) => s.size)
  const isPortrait = size.width / Math.max(1, size.height) < 0.92
  const ringScale = isPortrait ? 0.76 : 1.0

  // Restrained distant sky stars
  const { starPos, starSeeds } = useMemo(() => {
    const pos = new Float32Array(QUIET_STAR_COUNT * 3)
    const sd = new Float32Array(QUIET_STAR_COUNT)
    for (let i = 0; i < QUIET_STAR_COUNT; i++) {
      const a = i * 2.39996
      const r = 1.8 + ((i * 37) % 100) / 14
      pos[i * 3] = Math.cos(a) * r
      pos[i * 3 + 1] = (((i * 29) % 100) / 100 - 0.45) * 5.2
      pos[i * 3 + 2] = -2.8 - ((i * 17) % 100) / 20
      sd[i] = ((i * 53) % 100) / 100
    }
    return { starPos: pos, starSeeds: sd }
  }, [])

  // Converging orbital particle crown: scattered cloud -> twin circular halos
  const { orbitStart, orbitTarget, orbitSeeds } = useMemo(() => {
    const start = new Float32Array(ORBIT_PARTICLE_COUNT * 3)
    const target = new Float32Array(ORBIT_PARTICLE_COUNT * 3)
    const sd = new Float32Array(ORBIT_PARTICLE_COUNT)

    for (let i = 0; i < ORBIT_PARTICLE_COUNT; i++) {
      const tNorm = i / ORBIT_PARTICLE_COUNT
      const scatterAngle = i * 2.399963
      const scatterR = 0.95 + ((i * 31) % 100) / 36
      start[i * 3] = Math.cos(scatterAngle) * scatterR
      start[i * 3 + 1] = Math.sin(scatterAngle) * scatterR * 0.85 + (((i * 19) % 100) / 100 - 0.5) * 0.8
      start[i * 3 + 2] = -1.6 + (((i * 43) % 100) / 100) * 1.9

      const ringChoice = i % 3 === 0 ? 1.24 : 1.54
      const jitterR = (((i * 13) % 100) / 100 - 0.5) * 0.06
      const theta = tNorm * Math.PI * 2 * (i % 3 === 0 ? 1 : 2)
      target[i * 3] = Math.cos(theta) * (ringChoice + jitterR)
      target[i * 3 + 1] = Math.sin(theta) * (ringChoice + jitterR) + 0.03
      target[i * 3 + 2] = -0.25 + (((i * 7) % 100) / 100 - 0.5) * 0.14

      sd[i] = ((i * 59) % 100) / 100
    }
    return { orbitStart: start, orbitTarget: target, orbitSeeds: sd }
  }, [])

  const skyUniforms = useMemo(
    () => ({
      uProgress: { value: 0 },
      uZenith: { value: new THREE.Color("#070D1B") },
      uHorizon: { value: new THREE.Color("#14254A") },
      uGlow: { value: new THREE.Color("#D4B679") },
    }),
    [],
  )

  const starUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uProgress: { value: 0 },
      uStarColor: { value: new THREE.Color("#F3EAD2") },
    }),
    [],
  )

  const orbitUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uProgress: { value: 0 },
      uScale: { value: 1.0 },
      uGold: { value: new THREE.Color("#E2C68D") },
      uSilver: { value: new THREE.Color("#D4DFEE") },
    }),
    [],
  )

  useEffect(() => {
    const g = groupRef.current
    return () => disposeObject3D(g)
  }, [])

  useFrame((state) => {
    const p = scrollClock.progress
    const t = state.clock.elapsedTime
    const ringShow = smoothstep(p, 0.24, 0.54)

    if (skyMat.current) skyMat.current.uniforms.uProgress.value = p
    if (starMat.current) {
      starMat.current.uniforms.uTime.value = t
      starMat.current.uniforms.uProgress.value = p
    }
    if (orbitMat.current) {
      orbitMat.current.uniforms.uTime.value = t
      orbitMat.current.uniforms.uProgress.value = p
      orbitMat.current.uniforms.uScale.value = ringScale
    }

    if (ringGoldMat.current) ringGoldMat.current.opacity = ringShow * 0.46
    if (ringSilverMat.current) ringSilverMat.current.opacity = ringShow * 0.36

    if (ringGoldRef.current) {
      ringGoldRef.current.scale.setScalar(ringScale)
      ringGoldRef.current.rotation.set(0.06 * (1 - ringShow), -0.05 * (1 - ringShow), t * 0.025 + p * 0.35)
    }
    if (ringSilverRef.current) {
      ringSilverRef.current.scale.setScalar(ringScale)
      ringSilverRef.current.rotation.set(-0.08 * (1 - ringShow), 0.06 * (1 - ringShow), -t * 0.03 - p * 0.45)
    }
  })

  return (
    <group ref={groupRef}>
      {/* Deep midnight sapphire sky dome */}
      <mesh scale={[-1, 1, 1]}>
        <sphereGeometry args={[16, 32, 24]} />
        <shaderMaterial
          ref={skyMat}
          vertexShader={CELESTE_SKY_VERTEX}
          fragmentShader={CELESTE_SKY_FRAGMENT}
          uniforms={skyUniforms}
          side={THREE.BackSide}
          depthWrite={false}
        />
      </mesh>

      {/* Subtle distant night stars */}
      <points>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[starPos, 3]} />
          <bufferAttribute attach="attributes-aSeed" args={[starSeeds, 1]} />
        </bufferGeometry>
        <shaderMaterial
          ref={starMat}
          vertexShader={CELESTE_STAR_VERTEX}
          fragmentShader={CELESTE_STAR_FRAGMENT}
          uniforms={starUniforms}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>

      {/* Converging circular luminous dust particles */}
      <points>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[orbitStart, 3]} />
          <bufferAttribute attach="attributes-aTarget" args={[orbitTarget, 3]} />
          <bufferAttribute attach="attributes-aSeed" args={[orbitSeeds, 1]} />
        </bufferGeometry>
        <shaderMaterial
          ref={orbitMat}
          vertexShader={CELESTE_ORBIT_VERTEX}
          fragmentShader={CELESTE_ORBIT_FRAGMENT}
          uniforms={orbitUniforms}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>

      {/* Delicate fine metallic hairline crowns stabilizing inside the converged particles */}
      <mesh ref={ringGoldRef} position={[0, 0.03, -0.25]}>
        <torusGeometry args={[1.54, 0.0055, 16, 128]} />
        <meshStandardMaterial
          ref={ringGoldMat}
          color={config.palette.accent}
          roughness={0.34}
          metalness={0.44}
          transparent
          opacity={0}
        />
      </mesh>
      <mesh ref={ringSilverRef} position={[0, 0.03, -0.22]}>
        <torusGeometry args={[1.24, 0.0045, 16, 128]} />
        <meshStandardMaterial
          ref={ringSilverMat}
          color={config.palette.metallic}
          roughness={0.3}
          metalness={0.48}
          transparent
          opacity={0}
        />
      </mesh>
    </group>
  )
}
