import { useEffect, useMemo, useRef } from "react"
import { useFrame } from "@react-three/fiber"
import * as THREE from "three"
import type { ScrollClock } from "../../core/ScrollClock"
import type { V2ThemeConfig } from "../../core/types"
import { disposeObject3D } from "../../utils/dispose"
import { SOLENNE_SUN_FRAGMENT, SOLENNE_SUN_VERTEX } from "./solenneSun.glsl"

/** Builds a sculpted architectural arch ExtrudeGeometry with soft chamfered bevels. */
function createArchGeometry(outerR: number, innerR: number, legHeight: number, depth: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape()
  shape.moveTo(-outerR, -legHeight)
  shape.lineTo(-outerR, 0)
  shape.absarc(0, 0, outerR, Math.PI, 0, true)
  shape.lineTo(outerR, -legHeight)
  shape.lineTo(innerR, -legHeight)
  shape.lineTo(innerR, 0)
  shape.absarc(0, 0, innerR, 0, Math.PI, false)
  shape.lineTo(-innerR, -legHeight)
  shape.closePath()

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize: 0.018,
    bevelThickness: 0.018,
    curveSegments: 48,
  })
  geom.center()
  return geom
}

/**
 * SOLENNE — 3D Travertine & Sandstone Colonnade Arches + Golden Sunlight Shafts.
 * As the guest scrolls, the camera glides smoothly through three layered arches
 * while sunlit beams and warm motes drift organically.
 */
export function SolenneArchScene({
  config,
  scrollClock,
}: {
  config: V2ThemeConfig
  scrollClock: ScrollClock
}) {
  const groupRef = useRef<THREE.Group>(null)
  const colonnadeRef = useRef<THREE.Group>(null)
  const sunMatRef = useRef<THREE.ShaderMaterial>(null)
  const motesRef = useRef<THREE.Points>(null)

  const arches = useMemo(
    () => [
      { z: 1.5, geom: createArchGeometry(1.78, 1.48, 2.55, 0.24), color: "#EFE2CF" },
      { z: -0.2, geom: createArchGeometry(1.62, 1.35, 2.5, 0.22), color: "#E6D5BE" },
      { z: -1.9, geom: createArchGeometry(1.46, 1.22, 2.44, 0.2), color: "#DCC7AA" },
      { z: -3.6, geom: createArchGeometry(1.32, 1.08, 2.38, 0.18), color: "#D2BA9B" },
    ],
    [],
  )

  const motePositions = useMemo(() => {
    const arr = new Float32Array(72 * 3)
    for (let i = 0; i < 72; i++) {
      const a = i * 2.39996
      arr[i * 3] = Math.cos(a) * (0.4 + ((i * 17) % 100) / 60)
      arr[i * 3 + 1] = (((i * 31) % 100) / 100 - 0.5) * 3.2
      arr[i * 3 + 2] = 1.6 - (i / 72) * 4.4
    }
    return arr
  }, [])

  const sunUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uProgress: { value: 0 },
      uSunColor: { value: new THREE.Color("#FBE8C8") },
    }),
    [],
  )

  useEffect(() => {
    const g = groupRef.current
    return () => {
      disposeObject3D(g)
      for (const a of arches) a.geom.dispose()
    }
  }, [arches])

  useFrame((state) => {
    const p = scrollClock.progress
    const elapsed = state.clock.elapsedTime

    if (colonnadeRef.current) {
      colonnadeRef.current.rotation.y = Math.sin(p * Math.PI) * 0.09
    }
    if (sunMatRef.current) {
      sunMatRef.current.uniforms.uTime.value = elapsed
      sunMatRef.current.uniforms.uProgress.value = p
    }
    if (motesRef.current) {
      motesRef.current.rotation.y = elapsed * 0.025 + p * 0.3
      motesRef.current.position.y = Math.sin(elapsed * 0.35) * 0.08
    }
  })

  return (
    <group ref={groupRef}>
      <group ref={colonnadeRef}>
        {arches.map((a, idx) => (
          <mesh key={idx} geometry={a.geom} position={[0, -0.42, a.z]}>
            <meshStandardMaterial
              color={a.color}
              roughness={config.material.roughness}
              metalness={config.material.metalness}
            />
          </mesh>
        ))}
      </group>

      {/* Sunlit travertine terrace floor grounding the colonnade */}
      <mesh position={[0, -2.05, -1.1]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[12, 14]} />
        <meshStandardMaterial color="#EFE4D5" roughness={0.92} metalness={0.02} />
      </mesh>

      {/* Sunlit architectural rays */}
      <mesh position={[0.15, 0.35, -1.1]} rotation={[0, 0, -0.2]}>
        <planeGeometry args={[6.2, 5.2]} />
        <shaderMaterial
          ref={sunMatRef}
          vertexShader={SOLENNE_SUN_VERTEX}
          fragmentShader={SOLENNE_SUN_FRAGMENT}
          uniforms={sunUniforms}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>

      {/* Restrained sunlit dust motes */}
      <points ref={motesRef}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[motePositions, 3]} />
        </bufferGeometry>
        <pointsMaterial
          color={config.palette.scene.mote}
          size={0.026}
          transparent
          opacity={0.45}
          depthWrite={false}
        />
      </points>
    </group>
  )
}
