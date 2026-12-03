import { useEffect, useMemo, useRef } from "react"
import { useFrame, useThree } from "@react-three/fiber"
import * as THREE from "three"
import type { ScrollClock } from "../../core/ScrollClock"
import type { V2ThemeConfig } from "../../core/types"
import { disposeObject3D } from "../../utils/dispose"
import { mix, smoothstep } from "../../utils/easings"
import { THAMIRA_FLAME_FRAGMENT, THAMIRA_FLAME_VERTEX } from "./thamiraFlame.glsl"

const JASMINE_BUD_COUNT = 24
const ARCH_BELL_X = [-0.88, -0.45, 0.45, 0.88]

/**
 * THAMIRA — Secular South Indian Heritage Craftsmanship:
 * Turned antique bronze pillars & capitals widen smoothly around the invitation,
 * while a sculpted catenary white-jasmine garland (malli) drapes overhead,
 * brass mani bells suspend softly along the crown arch, and warm diya flames live at the base.
 */
export function ThamiraHeritageScene({
  scrollClock,
}: {
  config: V2ThemeConfig
  scrollClock: ScrollClock
}) {
  const groupRef = useRef<THREE.Group>(null)
  const leftPillar = useRef<THREE.Group>(null)
  const rightPillar = useRef<THREE.Group>(null)
  const archGroupRef = useRef<THREE.Group>(null)
  const jasmineRef = useRef<THREE.InstancedMesh>(null)
  const flameL = useRef<THREE.ShaderMaterial>(null)
  const flameR = useRef<THREE.ShaderMaterial>(null)

  const size = useThree((s) => s.size)
  const isPortrait = size.width / Math.max(1, size.height) < 0.92
  const dummy = useMemo(() => new THREE.Object3D(), [])

  const flameUniformsL = useMemo(
    () => ({
      uTime: { value: 0 },
      uGlowIntensity: { value: 0.72 },
      uFlameCore: { value: new THREE.Color("#FFE9B8") },
      uFlameOuter: { value: new THREE.Color("#C78D42") },
    }),
    [],
  )
  const flameUniformsR = useMemo(
    () => ({
      uTime: { value: 1.5 },
      uGlowIntensity: { value: 0.72 },
      uFlameCore: { value: new THREE.Color("#FFE9B8") },
      uFlameOuter: { value: new THREE.Color("#C78D42") },
    }),
    [],
  )

  useEffect(() => {
    const g = groupRef.current
    return () => disposeObject3D(g)
  }, [])

  useFrame((state) => {
    const p = scrollClock.progress
    const elapsed = state.clock.elapsedTime
    const open = smoothstep(p, 0.16, 0.44)

    const archRadius = 1.38
    const pillarX = isPortrait ? mix(0.88, 1.24, open) : mix(1.06, 1.62, open)
    if (leftPillar.current) leftPillar.current.position.x = -pillarX
    if (rightPillar.current) rightPillar.current.position.x = pillarX

    const archScaleY = mix(0.92, 1.04, open)
    if (archGroupRef.current) {
      archGroupRef.current.position.y = 0.86
      archGroupRef.current.scale.set(pillarX / archRadius, archScaleY, 1)
    }

    // Sculpted overhead white jasmine (malli) swag hanging gently between brass pillar capitals
    const jMesh = jasmineRef.current
    if (jMesh) {
      const garlandScale = smoothstep(p, 0.08, 0.34)
      for (let i = 0; i < JASMINE_BUD_COUNT; i++) {
        const u = (i / (JASMINE_BUD_COUNT - 1)) * 2 - 1 // -1 .. +1
        const x = u * pillarX
        const sag = 0.36 * (1 - u * u) + (1 - open) * 0.14
        const sway = Math.sin(elapsed * 0.7 + i * 0.4) * 0.014
        const y = 0.86 - sag + sway
        dummy.position.set(x, y, -0.2)
        dummy.rotation.set(0.2 * Math.sin(i), 0, u * 0.55)
        dummy.scale.setScalar((0.88 + 0.16 * (1 - Math.abs(u))) * garlandScale)
        dummy.updateMatrix()
        jMesh.setMatrixAt(i, dummy.matrix)
      }
      jMesh.instanceMatrix.needsUpdate = true
    }

    const glow = 0.72 + 0.28 * smoothstep(p, 0.24, 0.85)
    if (flameL.current) {
      flameL.current.uniforms.uTime.value = elapsed
      flameL.current.uniforms.uGlowIntensity.value = glow
    }
    if (flameR.current) {
      flameR.current.uniforms.uTime.value = elapsed + 1.3
      flameR.current.uniforms.uGlowIntensity.value = glow
    }
  })

  const brassMat = { color: "#A98449", roughness: 0.42, metalness: 0.46 }
  const bronzeMat = { color: "#6E5636", roughness: 0.56, metalness: 0.38 }
  const pillarProps = (
    <>
      {/* Stepped turned bronze shaft & ornamental rings */}
      <mesh position={[0, 0.05, 0]}>
        <cylinderGeometry args={[0.048, 0.066, 2.32, 24]} />
        <meshStandardMaterial {...bronzeMat} />
      </mesh>
      <mesh position={[0, 0.35, 0]}>
        <torusGeometry args={[0.062, 0.012, 12, 24]} />
        <meshStandardMaterial {...brassMat} />
      </mesh>
      <mesh position={[0, -0.45, 0]}>
        <torusGeometry args={[0.072, 0.014, 12, 24]} />
        <meshStandardMaterial {...brassMat} />
      </mesh>
      {/* Capital collar meeting arch springer */}
      <mesh position={[0, 1.21, 0]}>
        <cylinderGeometry args={[0.105, 0.062, 0.11, 24]} />
        <meshStandardMaterial {...brassMat} />
      </mesh>
      {/* Grounded Chettinad pedestal & brass diya oil dish */}
      <mesh position={[0, -1.08, 0]}>
        <cylinderGeometry args={[0.15, 0.2, 0.18, 24]} />
        <meshStandardMaterial {...brassMat} />
      </mesh>
      <mesh position={[0, -0.95, 0.16]}>
        <cylinderGeometry args={[0.085, 0.05, 0.05, 20]} />
        <meshStandardMaterial {...brassMat} />
      </mesh>
    </>
  )

  return (
    <group ref={groupRef}>
      {/* Antique brass arch crown + hanging brass mani bells (pure architectural craft) */}
      <group ref={archGroupRef} position={[0, 0.86, -0.25]}>
        <mesh>
          <torusGeometry args={[1.38, 0.026, 20, 96, Math.PI]} />
          <meshStandardMaterial {...brassMat} />
        </mesh>
        <mesh>
          <torusGeometry args={[1.29, 0.008, 12, 96, Math.PI]} />
          <meshStandardMaterial color="#8A6C3D" roughness={0.5} metalness={0.4} />
        </mesh>
        {ARCH_BELL_X.map((bx, i) => {
          const arcY = Math.sqrt(Math.max(0.05, 1.29 * 1.29 - bx * bx))
          return (
            <group key={i} position={[bx, arcY - 0.05, 0]}>
              <mesh position={[0, -0.02, 0]}>
                <cylinderGeometry args={[0.012, 0.028, 0.055, 16]} />
                <meshStandardMaterial {...brassMat} />
              </mesh>
            </group>
          )
        })}
      </group>

      {/* Delicate sculpted white jasmine flower garland draped overhead */}
      <instancedMesh ref={jasmineRef} args={[undefined, undefined, JASMINE_BUD_COUNT]}>
        <sphereGeometry args={[0.036, 12, 10]} />
        <meshStandardMaterial
          color="#FCF8F0"
          roughness={0.62}
          metalness={0.02}
          emissive="#F6EBDC"
          emissiveIntensity={0.22}
        />
      </instancedMesh>

      {/* Left turned temple pillar & warm diya */}
      <group ref={leftPillar} position={[-1.2, -0.35, -0.25]}>
        {pillarProps}
        <mesh position={[0, -0.78, 0.18]}>
          <planeGeometry args={[0.72, 0.72]} />
          <shaderMaterial
            ref={flameL}
            vertexShader={THAMIRA_FLAME_VERTEX}
            fragmentShader={THAMIRA_FLAME_FRAGMENT}
            uniforms={flameUniformsL}
            transparent
            depthWrite={false}
          />
        </mesh>
      </group>

      {/* Right turned temple pillar & warm diya */}
      <group ref={rightPillar} position={[1.2, -0.35, -0.25]}>
        {pillarProps}
        <mesh position={[0, -0.78, 0.18]}>
          <planeGeometry args={[0.72, 0.72]} />
          <shaderMaterial
            ref={flameR}
            vertexShader={THAMIRA_FLAME_VERTEX}
            fragmentShader={THAMIRA_FLAME_FRAGMENT}
            uniforms={flameUniformsR}
            transparent
            depthWrite={false}
          />
        </mesh>
      </group>
    </group>
  )
}
