import { useEffect, useMemo, useRef } from "react"
import { useFrame, useThree } from "@react-three/fiber"
import * as THREE from "three"
import type { ScrollClock } from "../../core/ScrollClock"
import type { V2ThemeConfig } from "../../core/types"
import { disposeObject3D } from "../../utils/dispose"
import { mix, smoothstep } from "../../utils/easings"

/** Creates a smoothly curved sculptural rose petal without pinched bottom normals. */
function createPetalGeometry(): THREE.ShapeGeometry {
  const shape = new THREE.Shape()
  shape.moveTo(0, -0.15)
  shape.bezierCurveTo(0.08, -0.12, 0.14, 0.02, 0.095, 0.13)
  shape.bezierCurveTo(0.055, 0.19, -0.055, 0.19, -0.095, 0.13)
  shape.bezierCurveTo(-0.14, 0.02, -0.08, -0.12, 0, -0.15)

  const g = new THREE.ShapeGeometry(shape, 10)
  const pos = g.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const nx = x / 0.12
    const ny = (y + 0.15) / 0.34
    const cup = (1 - nx * nx * 0.65) * 0.022 + Math.sin(ny * Math.PI) * 0.028
    pos.setZ(i, cup)
  }
  g.computeVertexNormals()
  return g
}

interface PetalSeed {
  angle: number
  radius: number
  baseY: number
  z: number
  speed: number
  phase: number
  scale: number
  color: THREE.Color
}

interface BlossomSeed {
  angle: number
  rx: number
  ry: number
  z: number
  scale: number
  tint: string
}

const PETAL_COUNT = 54

const BLOSSOMS: readonly BlossomSeed[] = [
  { angle: 0.42, rx: 1.52, ry: 1.25, z: -0.35, scale: 0.92, tint: "#F5D6DA" },
  { angle: 1.18, rx: 1.68, ry: 1.32, z: -0.55, scale: 0.76, tint: "#FFFDFC" },
  { angle: 2.02, rx: 1.62, ry: 1.3, z: -0.45, scale: 0.88, tint: "#EABFC5" },
  { angle: 2.74, rx: 1.54, ry: 1.24, z: -0.3, scale: 0.95, tint: "#F5D6DA" },
  { angle: 3.55, rx: 1.58, ry: 1.28, z: -0.5, scale: 0.82, tint: "#FFFDFC" },
  { angle: 4.35, rx: 1.7, ry: 1.34, z: -0.4, scale: 0.74, tint: "#EFE0D0" },
  { angle: 5.12, rx: 1.6, ry: 1.28, z: -0.35, scale: 0.9, tint: "#EABFC5" },
  { angle: 5.88, rx: 1.5, ry: 1.22, z: -0.42, scale: 0.86, tint: "#F5D6DA" },
]

const BLOSSOM_ANGLES = [0, 1.2566, 2.5133, 3.7699, 5.0265]

/**
 * PETALIA — Sophisticated Botanical Garden:
 * Combines 54 curved instanced drifting petals with 8 articulated 5-petal 3D blossoms
 * that gradually bloom and assemble into a calm perimeter botanical frame around the names.
 */
export function PetaliaGardenScene({
  config,
  scrollClock,
}: {
  config: V2ThemeConfig
  scrollClock: ScrollClock
}) {
  const groupRef = useRef<THREE.Group>(null)
  const instRef = useRef<THREE.InstancedMesh>(null)
  const bloomRefs = useRef<(THREE.Group | null)[]>([])
  const size = useThree((s) => s.size)
  const isPortrait = size.width / Math.max(1, size.height) < 0.92

  const petalGeo = useMemo(() => createPetalGeometry(), [])
  const dummy = useMemo(() => new THREE.Object3D(), [])

  const seeds = useMemo<PetalSeed[]>(() => {
    const palette = [
      new THREE.Color("#F6DCDE"),
      new THREE.Color("#FFFDFC"),
      new THREE.Color("#E5BAC0"),
      new THREE.Color("#EFE0D0"),
    ]
    return Array.from({ length: PETAL_COUNT }, (_, i) => {
      const golden = i * 2.399963
      return {
        angle: golden,
        radius: 1.22 + ((i * 23) % 100) / 56,
        baseY: (((i * 41) % 100) / 100 - 0.5) * 3.4,
        z: (((i * 19) % 100) / 100 - 0.5) * 1.9 - 0.45,
        speed: 0.28 + ((i * 13) % 100) / 240,
        phase: i * 0.71,
        scale: 0.7 + ((i * 29) % 100) / 160,
        color: palette[i % palette.length],
      }
    })
  }, [])

  useEffect(() => {
    const mesh = instRef.current
    if (mesh) {
      for (let i = 0; i < PETAL_COUNT; i++) {
        mesh.setColorAt(i, seeds[i].color)
      }
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    }
    const g = groupRef.current
    return () => {
      disposeObject3D(g)
      petalGeo.dispose()
    }
  }, [seeds, petalGeo])

  useFrame((state) => {
    const p = scrollClock.progress
    const t = state.clock.elapsedTime
    const bloomOpen = smoothstep(p, 0.14, 0.48)

    // 1. Loose garden petals drifting across depth
    const mesh = instRef.current
    if (mesh) {
      const portraitScale = isPortrait ? 0.78 : 1.0
      for (let i = 0; i < PETAL_COUNT; i++) {
        const s = seeds[i]
        const drift = t * s.speed + s.phase
        const r = (s.radius + bloomOpen * 0.48 + Math.sin(drift * 0.6) * 0.1) * portraitScale
        const a = s.angle + p * 1.02 + Math.sin(drift * 0.35) * 0.12

        const x = Math.cos(a) * r
        const y = s.baseY * 0.85 + Math.sin(drift * 0.8) * 0.2 + (p - 0.5) * 0.42
        const z = s.z + Math.cos(drift * 0.5) * 0.14

        dummy.position.set(x, y, z)
        dummy.rotation.set(
          Math.sin(drift * 0.85) * 0.55 + p * 0.45,
          a + drift * 0.25,
          Math.cos(drift * 0.65) * 0.42,
        )
        dummy.scale.setScalar(s.scale)
        dummy.updateMatrix()
        mesh.setMatrixAt(i, dummy.matrix)
      }
      mesh.instanceMatrix.needsUpdate = true
    }

    // 2. Sculpted 5-petal flowers gradually blooming & assembling a wreath frame
    const spreadScale = isPortrait ? 0.66 : 1.05
    for (let b = 0; b < BLOSSOMS.length; b++) {
      const bg = bloomRefs.current[b]
      const cfg = BLOSSOMS[b]
      if (!bg) continue
      const gather = mix(0.68, 1.0, bloomOpen)
      const angle = cfg.angle + p * 0.36 + Math.sin(t * 0.25 + b) * 0.04
      bg.position.set(
        Math.cos(angle) * cfg.rx * gather * spreadScale,
        Math.sin(angle) * cfg.ry * gather + Math.cos(t * 0.32 + b) * 0.06,
        cfg.z,
      )
      bg.rotation.set(0.18 * Math.sin(t * 0.4 + b), 0.15 * Math.cos(t * 0.35 + b), t * 0.05 + b * 0.4)
      bg.scale.setScalar(cfg.scale * mix(0.45, 1.0, bloomOpen))

      // Open petals outward from tight bud to full rosette
      for (let pi = 0; pi < bg.children.length - 1; pi++) {
        const petalPivot = bg.children[pi]
        petalPivot.rotation.x = mix(0.95, 0.28, bloomOpen) + Math.sin(t * 0.7 + pi) * 0.04
      }
    }
  })

  return (
    <group ref={groupRef}>
      <instancedMesh ref={instRef} args={[petalGeo, undefined, PETAL_COUNT]}>
        <meshStandardMaterial
          roughness={0.58}
          metalness={0.02}
          emissive="#F6DEE1"
          emissiveIntensity={0.28}
          transparent
          opacity={0.92}
          side={THREE.DoubleSide}
        />
      </instancedMesh>

      {/* 8 Articulated Multi-Petal Botanical Blossoms forming the perimeter wreath */}
      {BLOSSOMS.map((blossom, idx) => (
        <group
          key={idx}
          ref={(el) => {
            bloomRefs.current[idx] = el
          }}
        >
          {BLOSSOM_ANGLES.map((ang, pIdx) => (
            <group key={pIdx} rotation={[0, 0, ang]}>
              <mesh geometry={petalGeo} position={[0, 0.14, 0]} scale={[0.92, 0.92, 1]}>
                <meshStandardMaterial
                  color={blossom.tint}
                  roughness={0.52}
                  metalness={0.02}
                  emissive={blossom.tint}
                  emissiveIntensity={0.25}
                  transparent
                  opacity={0.9}
                  side={THREE.DoubleSide}
                />
              </mesh>
            </group>
          ))}
          {/* Champagne stamen center */}
          <mesh position={[0, 0, 0.02]}>
            <sphereGeometry args={[0.042, 14, 14]} />
            <meshStandardMaterial color={config.palette.metallic} roughness={0.4} metalness={0.28} />
          </mesh>
        </group>
      ))}
    </group>
  )
}
