import { useEffect, useMemo, useRef } from "react"
import { useFrame, useThree } from "@react-three/fiber"
import * as THREE from "three"
import { clamp01, mix, smoothstep } from "../../cinematic-v2/utils/easings"
import { disposeObject3D } from "../../cinematic-v2/utils/dispose"
import {
  MALLIGAI_BOKEH_FRAGMENT,
  MALLIGAI_BOKEH_VERTEX,
  MALLIGAI_PETAL_FRAGMENT,
  MALLIGAI_PETAL_VERTEX,
  MALLIGAI_SILK_FRAGMENT,
  MALLIGAI_SILK_VERTEX,
  MALLIGAI_SUN_FRAGMENT,
  MALLIGAI_SUN_VERTEX,
} from "./malligaiShaders.glsl"
import { evaluateMalligaiTimeline } from "./story"

/** Builds one sculpted cupped Malligai (Jasminum sambac) petal with rounded tip & center-mapped macro UVs. */
function createJasminePetalGeo(): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(0.125, 0.24, 8, 10)
  const pos = g.attributes.position
  const uv = g.attributes.uv
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const ny = (y + 0.12) / 0.24 // 0 (base) -> 1 (tip)
    const nx = x / 0.0625
    // Organic Jasminum sambac petal: slender base flaring softly to a creamy rounded apex
    const widthProfile = Math.sin(Math.pow(ny, 0.56) * Math.PI) * 0.94 + 0.16 * Math.sin(ny * Math.PI * 0.5)
    pos.setX(i, x * widthProfile)
    pos.setY(i, y + 0.12) // pivot from base center at (0,0,0)
    const cup = (1 - nx * nx * 0.55) * 0.02 + Math.sin(ny * Math.PI) * 0.028
    pos.setZ(i, cup)

    // Crop UVs cleanly inside the studio macro photo petal interior
    uv.setXY(i, 0.5 + nx * 0.22 * widthProfile, 0.08 + ny * 0.8)
  }
  g.computeVertexNormals()
  return g
}

/** Builds a pointed teardrop woven Malligai jasmine bud (motu). */
function createJasmineBudGeo(): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = []
  for (let i = 0; i <= 14; i++) {
    const t = i / 14
    const profile = Math.sin(t * Math.PI) * (1 - t * 0.28)
    pts.push(new THREE.Vector2(Math.max(0.002, profile * 0.044), t * 0.22))
  }
  const g = new THREE.LatheGeometry(pts, 14)
  g.computeVertexNormals()
  return g
}

interface StrandSpec {
  baseX: number
  topY: number
  length: number
  z: number
  partDir: number
  partWeight: number
  phase: number
  isHeroMacro?: boolean
}

const STRANDS: readonly StrandSpec[] = [
  // Hero foreground macro cluster centered right in front of the Scene 1 lens (0-4s)
  { baseX: -0.06, topY: 1.55, length: 2.35, z: 0.36, partDir: -1, partWeight: 1.38, phase: 0.2, isHeroMacro: true },
  { baseX: 0.16, topY: 1.68, length: 2.45, z: 0.18, partDir: 1, partWeight: 1.42, phase: 1.4, isHeroMacro: true },
  // Near foreground veil strands (part cleanly in Scene 2-3)
  { baseX: -0.68, topY: 2.25, length: 3.15, z: 0.72, partDir: -1, partWeight: 1.25, phase: 2.1 },
  { baseX: 0.74, topY: 2.3, length: 3.2, z: 0.65, partDir: 1, partWeight: 1.25, phase: 3.2 },
  // Framed permanent side wings across left and right perimeter
  { baseX: -1.42, topY: 2.45, length: 4.1, z: -0.25, partDir: -1, partWeight: 0.55, phase: 0.8 },
  { baseX: 1.44, topY: 2.48, length: 4.1, z: -0.28, partDir: 1, partWeight: 0.55, phase: 2.7 },
  // Deep lush atmospheric courtyard strands
  { baseX: -2.05, topY: 2.6, length: 4.4, z: -0.95, partDir: -1, partWeight: 0.25, phase: 1.9 },
  { baseX: 2.08, topY: 2.6, length: 4.4, z: -1.0, partDir: 1, partWeight: 0.25, phase: 4.1 },
]

const BLOOMS_PER_STRAND = 9
const BUDS_PER_STRAND = 14
const PETALS_PER_BLOOM = 7
const OPEN_PETAL_INSTANCES = STRANDS.length * BLOOMS_PER_STRAND * PETALS_PER_BLOOM
const BUD_INSTANCES = STRANDS.length * BUDS_PER_STRAND
const CALYX_INSTANCES = STRANDS.length * (BLOOMS_PER_STRAND + BUDS_PER_STRAND)
const DRIFT_PETAL_COUNT = 44
const BOKEH_COUNT = 96

/**
 * Photorealistic 3D South Indian Jasmine Garden for the 20-second MALLIGAI wedding film.
 * Plays deterministically from `timeRef.current` (0 -> 20s) without scroll binding,
 * maintaining imperceptible air motion after holding on Scene 5 (17-20s+).
 */
export function MalligaiScene({
  timeRef,
}: {
  timeRef: React.MutableRefObject<number>
}) {
  const rootRef = useRef<THREE.Group>(null)
  const petalInstRef = useRef<THREE.InstancedMesh>(null)
  const budInstRef = useRef<THREE.InstancedMesh>(null)
  const calyxInstRef = useRef<THREE.InstancedMesh>(null)
  const driftInstRef = useRef<THREE.InstancedMesh>(null)

  const silkMatRef = useRef<THREE.ShaderMaterial>(null)
  const sunMatRef = useRef<THREE.ShaderMaterial>(null)
  const bokehMatRef = useRef<THREE.ShaderMaterial>(null)
  const petalShaderRefs = useRef<(THREE.ShaderMaterial | null)[]>([])

  const keyLightRef = useRef<THREE.DirectionalLight>(null)
  const rimLightRef = useRef<THREE.DirectionalLight>(null)
  const ambLightRef = useRef<THREE.AmbientLight>(null)

  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera
  const size = useThree((s) => s.size)
  const isPortrait = size.width / Math.max(1, size.height) < 0.88

  const petalGeo = useMemo(() => createJasminePetalGeo(), [])
  const budGeo = useMemo(() => createJasmineBudGeo(), [])
  const calyxGeo = useMemo(() => new THREE.CylinderGeometry(0.016, 0.008, 0.045, 8), [])

  // Per-instance natural cream/ivory botanical imperfection attributes
  useMemo(() => {
    const attachTint = (count: number, seedOffset: number) => {
      const arr = new Float32Array(count * 3)
      for (let i = 0; i < count; i++) {
        const j = i + seedOffset
        arr[i * 3] = ((j * 37) % 100) / 100
        arr[i * 3 + 1] = ((j * 61) % 100) / 100
        arr[i * 3 + 2] = ((j * 83) % 100) / 100
      }
      return arr
    }
    petalGeo.setAttribute("aTint", new THREE.InstancedBufferAttribute(attachTint(Math.max(OPEN_PETAL_INSTANCES, DRIFT_PETAL_COUNT), 11), 3))
    budGeo.setAttribute("aTint", new THREE.InstancedBufferAttribute(attachTint(BUD_INSTANCES, 97), 3))
  }, [petalGeo, budGeo])

  const hasMapRef = useRef(0)
  const petalMap = useMemo(() => {
    const loader = new THREE.TextureLoader()
    const tex = loader.load("/malligai/petal-macro.jpg", () => {
      hasMapRef.current = 1
    })
    tex.colorSpace = THREE.SRGBColorSpace
    return tex
  }, [])

  const driftSeeds = useMemo(
    () =>
      Array.from({ length: DRIFT_PETAL_COUNT }, (_, i) => ({
        x: (((i * 37) % 100) / 100 - 0.5) * 4.6,
        y: (((i * 53) % 100) / 100 - 0.35) * 3.8,
        z: 1.8 - ((i * 29) % 100) / 28, // depth spread across foreground macro to mid
        speed: 0.14 + ((i * 19) % 100) / 480,
        phase: i * 0.87,
        scale: 0.85 + ((i * 17) % 100) / 140,
      })),
    [],
  )

  const { bokehPos, bokehSeeds } = useMemo(() => {
    const pos = new Float32Array(BOKEH_COUNT * 3)
    const sd = new Float32Array(BOKEH_COUNT)
    for (let i = 0; i < BOKEH_COUNT; i++) {
      const a = i * 2.39996
      const r = 0.65 + ((i * 41) % 100) / 36
      pos[i * 3] = Math.cos(a) * r
      pos[i * 3 + 1] = (((i * 23) % 100) / 100 - 0.45) * 3.8
      pos[i * 3 + 2] = 1.9 - (i / BOKEH_COUNT) * 4.1
      sd[i] = ((i * 67) % 100) / 100
    }
    return { bokehPos: pos, bokehSeeds: sd }
  }, [])

  const makePetalUniforms = () => ({
    uPetalMap: { value: petalMap },
    uHasMap: { value: 0 },
    uWarmth: { value: 0 },
    uKeyDir: { value: new THREE.Vector3(2.8, 3.8, 2.2).normalize() },
    uCalyxColor: { value: new THREE.Color("#C9CEB2") },
  })

  const petalMatUniforms = useMemo(makePetalUniforms, [petalMap])
  const budMatUniforms = useMemo(makePetalUniforms, [petalMap])
  const driftMatUniforms = useMemo(makePetalUniforms, [petalMap])

  const silkUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uWarmth: { value: 0 },
      uKeyDir: { value: new THREE.Vector3(2.4, 3.5, 2.6).normalize() },
    }),
    [],
  )
  const sunUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uWarmth: { value: 0 },
    }),
    [],
  )
  const bokehUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uFocusZ: { value: 0.35 },
      uGlowColor: { value: new THREE.Color("#FBF0DA") },
    }),
    [],
  )

  const dummy = useMemo(() => new THREE.Object3D(), [])
  const petalDummy = useMemo(() => new THREE.Object3D(), [])
  const calyxDummy = useMemo(() => new THREE.Object3D(), [])
  const lookTarget = useMemo(() => new THREE.Vector3(), [])

  useEffect(() => {
    const g = rootRef.current
    return () => {
      disposeObject3D(g)
      petalGeo.dispose()
      budGeo.dispose()
      calyxGeo.dispose()
      petalMap.dispose()
    }
  }, [petalGeo, budGeo, calyxGeo, petalMap])

  useFrame((state) => {
    const tFilm = timeRef.current
    const tl = evaluateMalligaiTimeline(tFilm)
    const liveT = state.clock.elapsedTime

    // 1. Cinematographic Camera Rig across all 5 timed scenes (0 -> 20s)
    // Smooth crane pull-back from extreme macro cluster (z=1.42) to tranquil framing (z=5.15)
    const pullBack1 = smoothstep(tFilm, 0.0, 4.2)
    const passage2 = smoothstep(tFilm, 3.8, 8.6)
    const settle3 = smoothstep(tFilm, 8.2, 16.5)

    const baseZ = mix(1.42, 3.25, pullBack1) + passage2 * 1.42 + settle3 * 0.48
    const portraitScale = isPortrait ? 1.24 : 1.0
    const camZ = baseZ * portraitScale

    const camX =
      mix(0.06, -0.22, pullBack1) +
      Math.sin(passage2 * Math.PI) * 0.24 -
      settle3 * 0.02 +
      Math.sin(liveT * 0.26) * 0.015
    const camY =
      mix(0.08, -0.08, pullBack1) +
      passage2 * 0.06 +
      Math.cos(liveT * 0.22) * 0.012

    camera.fov = isPortrait ? 46 : 34
    camera.updateProjectionMatrix()
    camera.position.set(camX, camY, camZ)
    lookTarget.set(mix(0.02, 0.0, passage2), mix(0.04, 0.0, passage2), 0)
    camera.lookAt(lookTarget)

    // 2. Update directional dawn lighting (morning white -> warm champagne)
    if (keyLightRef.current) {
      keyLightRef.current.color.set("#FFFDF7").lerp(new THREE.Color("#FFE9C8"), tl.champagneWarmth)
      keyLightRef.current.intensity = mix(1.05, 1.3, tl.champagneWarmth)
    }
    if (rimLightRef.current) {
      rimLightRef.current.color.set("#F4F6FA").lerp(new THREE.Color("#F4D7A8"), tl.champagneWarmth)
    }
    if (ambLightRef.current) {
      ambLightRef.current.color.set("#FAF9F6").lerp(new THREE.Color("#FBF1E3"), tl.champagneWarmth)
    }

    // 3. Update Shader Uniforms
    if (silkMatRef.current) {
      silkMatRef.current.uniforms.uTime.value = liveT
      silkMatRef.current.uniforms.uOpacity.value = tl.silkMix * 0.88
      silkMatRef.current.uniforms.uWarmth.value = tl.champagneWarmth
    }
    if (sunMatRef.current) {
      sunMatRef.current.uniforms.uTime.value = liveT
      sunMatRef.current.uniforms.uWarmth.value = tl.champagneWarmth
    }
    if (bokehMatRef.current) {
      bokehMatRef.current.uniforms.uTime.value = liveT
      bokehMatRef.current.uniforms.uFocusZ.value = tl.focusZ
    }
    for (const mat of petalShaderRefs.current) {
      if (mat) {
        mat.uniforms.uWarmth.value = tl.champagneWarmth
        mat.uniforms.uHasMap.value = hasMapRef.current
      }
    }

    // 4. Populate Woven Malligai Jasmine Strands (7-petal blooms + buds + calyxes)
    const pMesh = petalInstRef.current
    const bMesh = budInstRef.current
    const cMesh = calyxInstRef.current
    if (pMesh && bMesh && cMesh) {
      let pIdx = 0
      let bIdx = 0
      let cIdx = 0
      const portraitSpread = isPortrait ? 0.72 : 1.0
      // Ambient sway tapers smoothly in Scene 5 so flowers stay almost imperceptibly alive
      const swayAmp = mix(0.022, 0.008, smoothstep(tFilm, 14.0, 19.0))

      for (let s = 0; s < STRANDS.length; s++) {
        const st = STRANDS[s]
        const partShift = st.partDir * st.partWeight * tl.garlandPart * portraitSpread
        const strandX = st.baseX * portraitSpread + partShift

        // Subtle lift & opacity tuck for hero close-up once passed behind lens
        const heroLift = st.isHeroMacro ? smoothstep(tFilm, 5.0, 9.5) * 0.65 : 0

        // Open 7-petal jasmine blossoms along the strand
        for (let bi = 0; bi < BLOOMS_PER_STRAND; bi++) {
          const v = bi / (BLOOMS_PER_STRAND - 1)
          const bx = strandX + Math.sin(liveT * 0.55 + st.phase + v * 2.4) * swayAmp * (0.3 + v)
          const by = st.topY + heroLift - v * st.length
          const bz = st.z + Math.cos(liveT * 0.45 + st.phase + v * 1.9) * swayAmp
          const bloomRotY = st.phase + bi * 1.15 + Math.sin(liveT * 0.3 + bi) * 0.08
          const bloomTilt = (bi % 2 === 0 ? 0.48 : -0.45) + Math.sin(st.phase + bi) * 0.16
          const bScale = st.isHeroMacro ? 1.15 : 0.88 + (bi % 3) * 0.08

          calyxDummy.position.set(bx, by, bz)
          calyxDummy.rotation.set(bloomTilt, bloomRotY, 0)
          calyxDummy.scale.setScalar(bScale)
          calyxDummy.updateMatrix()
          cMesh.setMatrixAt(cIdx++, calyxDummy.matrix)

          for (let k = 0; k < PETALS_PER_BLOOM; k++) {
            const ang = (k / PETALS_PER_BLOOM) * Math.PI * 2 + (bi % 2) * 0.3
            petalDummy.position.set(bx, by, bz)
            petalDummy.rotation.set(bloomTilt, bloomRotY, 0)
            petalDummy.rotateY(ang)
            petalDummy.rotateX(0.95 + Math.sin(k * 1.7 + bi) * 0.14)
            petalDummy.scale.setScalar(bScale)
            petalDummy.updateMatrix()
            pMesh.setMatrixAt(pIdx++, petalDummy.matrix)
          }
        }

        // Woven tight pointed Malligai buds paired along the cord
        for (let di = 0; di < BUDS_PER_STRAND; di++) {
          const v = (di + 0.5) / BUDS_PER_STRAND
          const side = di % 2 === 0 ? 1 : -1
          const dx =
            strandX +
            side * 0.032 +
            Math.sin(liveT * 0.55 + st.phase + v * 2.4) * swayAmp * (0.3 + v)
          const dy = st.topY + heroLift - v * st.length
          const dz = st.z + Math.cos(liveT * 0.45 + st.phase + v * 1.9) * swayAmp

          dummy.position.set(dx, dy, dz)
          dummy.rotation.set(0.55 * side, di * 0.9 + st.phase, side * 0.82)
          dummy.scale.setScalar(st.isHeroMacro ? 1.1 : 0.92)
          dummy.updateMatrix()
          bMesh.setMatrixAt(bIdx++, dummy.matrix)

          calyxDummy.position.set(dx, dy, dz)
          calyxDummy.rotation.copy(dummy.rotation)
          calyxDummy.scale.setScalar(0.85)
          calyxDummy.updateMatrix()
          cMesh.setMatrixAt(cIdx++, calyxDummy.matrix)
        }
      }

      pMesh.instanceMatrix.needsUpdate = true
      bMesh.instanceMatrix.needsUpdate = true
      cMesh.instanceMatrix.needsUpdate = true
    }

    // 5. Individual Drifting Jasmine Petals across foreground & depth (strongest in Scenes 2-4)
    const dMesh = driftInstRef.current
    if (dMesh) {
      const driftPresence = mix(0.28, 1.0, smoothstep(tFilm, 2.2, 5.2))
      const settleSlow = mix(1.0, 0.35, smoothstep(tFilm, 15.0, 19.5))
      for (let i = 0; i < DRIFT_PETAL_COUNT; i++) {
        const s = driftSeeds[i]
        const fall = ((liveT * s.speed * settleSlow + s.phase) % 1) * 4.2
        const py = 2.1 - fall + Math.sin(liveT * 0.6 + s.phase) * 0.1
        const px = s.x + Math.sin(liveT * 0.42 + s.phase) * 0.25
        // Gently bias central foreground petals outward cleanly once couple overlay appears
        const avoidCenter =
          Math.abs(px) < 0.85 ? px + Math.sign(px || 1) * tl.garlandPart * 0.85 : px

        dummy.position.set(avoidCenter, py, s.z)
        dummy.rotation.set(
          Math.sin(liveT * 0.7 + s.phase) * 0.85,
          liveT * 0.35 + s.phase,
          Math.cos(liveT * 0.55 + s.phase) * 0.65,
        )
        dummy.scale.setScalar(s.scale * clamp01(driftPresence))
        dummy.updateMatrix()
        dMesh.setMatrixAt(i, dummy.matrix)
      }
      dMesh.instanceMatrix.needsUpdate = true
    }
  })

  return (
    <group ref={rootRef}>
      {/* Morning light that gradually warms from pearl white to golden champagne */}
      <ambientLight ref={ambLightRef} color="#FAF9F6" intensity={0.78} />
      <hemisphereLight args={["#FFFDF9", "#E5D7C3", 0.62]} />
      <directionalLight ref={keyLightRef} position={[2.8, 3.8, 2.4]} color="#FFFDF7" intensity={1.1} />
      <directionalLight ref={rimLightRef} position={[-2.6, 2.2, -3.2]} color="#F4F6FA" intensity={0.72} />

      {/* Background Translucent Ivory Silk Surface emerging across Scene 2 (4-8s) */}
      <mesh position={[0, 0, -2.35]}>
        <planeGeometry args={[9.5, 6.2, 48, 32]} />
        <shaderMaterial
          ref={silkMatRef}
          vertexShader={MALLIGAI_SILK_VERTEX}
          fragmentShader={MALLIGAI_SILK_FRAGMENT}
          uniforms={silkUniforms}
          transparent
          depthWrite={false}
        />
      </mesh>

      {/* Volumetric Dawn Sunbeams */}
      <mesh position={[0.45, 0.45, -1.2]} rotation={[0, 0, -0.22]}>
        <planeGeometry args={[7.4, 5.8]} />
        <shaderMaterial
          ref={sunMatRef}
          vertexShader={MALLIGAI_SUN_VERTEX}
          fragmentShader={MALLIGAI_SUN_FRAGMENT}
          uniforms={sunUniforms}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>

      {/* Open 7-petal Malligai Blossoms */}
      <instancedMesh ref={petalInstRef} args={[petalGeo, undefined, OPEN_PETAL_INSTANCES]}>
        <shaderMaterial
          ref={(el) => {
            petalShaderRefs.current[0] = el
          }}
          vertexShader={MALLIGAI_PETAL_VERTEX}
          fragmentShader={MALLIGAI_PETAL_FRAGMENT}
          uniforms={petalMatUniforms}
          side={THREE.DoubleSide}
        />
      </instancedMesh>

      {/* Woven Tight Malligai Buds */}
      <instancedMesh ref={budInstRef} args={[budGeo, undefined, BUD_INSTANCES]}>
        <shaderMaterial
          ref={(el) => {
            petalShaderRefs.current[1] = el
          }}
          vertexShader={MALLIGAI_PETAL_VERTEX}
          fragmentShader={MALLIGAI_PETAL_FRAGMENT}
          uniforms={budMatUniforms}
          side={THREE.DoubleSide}
        />
      </instancedMesh>

      {/* Subtle Pale Sage-Ivory Floral Calyx Stems */}
      <instancedMesh ref={calyxInstRef} args={[calyxGeo, undefined, CALYX_INSTANCES]}>
        <meshStandardMaterial color="#B7BF9B" roughness={0.78} metalness={0.02} />
      </instancedMesh>

      {/* Individual Drifting Jasmine Petals */}
      <instancedMesh ref={driftInstRef} args={[petalGeo, undefined, DRIFT_PETAL_COUNT]}>
        <shaderMaterial
          ref={(el) => {
            petalShaderRefs.current[2] = el
          }}
          vertexShader={MALLIGAI_PETAL_VERTEX}
          fragmentShader={MALLIGAI_PETAL_FRAGMENT}
          uniforms={driftMatUniforms}
          side={THREE.DoubleSide}
        />
      </instancedMesh>

      {/* Optical Shallow-DOF Aperture Bokeh Light Dust */}
      <points>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[bokehPos, 3]} />
          <bufferAttribute attach="attributes-aSeed" args={[bokehSeeds, 1]} />
        </bufferGeometry>
        <shaderMaterial
          ref={bokehMatRef}
          vertexShader={MALLIGAI_BOKEH_VERTEX}
          fragmentShader={MALLIGAI_BOKEH_FRAGMENT}
          uniforms={bokehUniforms}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
    </group>
  )
}
