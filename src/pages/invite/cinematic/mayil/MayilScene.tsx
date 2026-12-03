import { useEffect, useMemo, useRef } from "react"
import { useFrame, useThree } from "@react-three/fiber"
import * as THREE from "three"
import { disposeObject3D } from "../../cinematic-v2/utils/dispose"
import { mix, smoothstep } from "../../cinematic-v2/utils/easings"
import {
  MAYIL_FEATHER_FRAGMENT,
  MAYIL_FEATHER_VERTEX,
  MAYIL_MIST_FRAGMENT,
  MAYIL_MIST_VERTEX,
  MAYIL_SUN_FRAGMENT,
} from "./mayilShaders.glsl"
import { evaluateMayilTimeline } from "./story"

/** Builds a smoothly tapered, softly arched botanical leaf mesh without angular internal facets. */
function createBotanicalLeafGeo(): THREE.PlaneGeometry {
  const g = new THREE.PlaneGeometry(0.52, 1.48, 8, 12)
  g.translate(0, 0.74, 0)
  const pos = g.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const ny = Math.max(0, Math.min(1, y / 1.48))
    const widthProfile = Math.sin(Math.pow(ny, 0.72) * Math.PI)
    const taperedX = x * widthProfile
    const archZ = Math.sin(ny * Math.PI) * 0.14 - taperedX * taperedX * 0.42
    pos.setXYZ(i, taperedX, y, archZ)
  }
  g.computeVertexNormals()
  return g
}

interface LeafSeed {
  angle: number
  radius: number
  y: number
  z: number
  tiltZ: number
  tiltX: number
  scale: number
  phase: number
  color: THREE.Color
}

const LEAF_COUNT = 38

/**
 * MAYIL 3D Botanical Garden & Macro Peacock Feather:
 * Combines our high-resolution peacock feather macro shader mesh with
 * 38 layered emerald-teal botanical fronds, morning mist vapor shaders,
 * and shifting dappled golden garden light across scenes 1..5 (0-22s).
 */
export function MayilScene({
  timeRef,
}: {
  timeRef: React.MutableRefObject<number>
}) {
  const groupRef = useRef<THREE.Group>(null)
  const featherRef = useRef<THREE.Mesh>(null)
  const leavesRef = useRef<THREE.InstancedMesh>(null)
  const featherMatRef = useRef<THREE.ShaderMaterial>(null)
  const mistMatRef = useRef<THREE.ShaderMaterial>(null)
  const sunMatRef = useRef<THREE.ShaderMaterial>(null)
  const keyRef = useRef<THREE.DirectionalLight>(null)

  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera
  const size = useThree((s) => s.size)
  const isPortrait = size.width / Math.max(1, size.height) < 0.88

  const leafGeo = useMemo(() => createBotanicalLeafGeo(), [])
  const dummy = useMemo(() => new THREE.Object3D(), [])
  const lookTarget = useMemo(() => new THREE.Vector3(), [])
  const hasMapRef = useRef(0)

  const featherMap = useMemo(() => {
    const loader = new THREE.TextureLoader()
    const tex = loader.load("/mayil/feather-macro.jpg", () => {
      hasMapRef.current = 1
    })
    tex.colorSpace = THREE.SRGBColorSpace
    return tex
  }, [])

  const leafSeeds = useMemo<LeafSeed[]>(() => {
    const shades = [
      new THREE.Color("#103427"),
      new THREE.Color("#164635"),
      new THREE.Color("#0D2B22"),
      new THREE.Color("#1B5246"),
      new THREE.Color("#143E36"),
    ]
    return Array.from({ length: LEAF_COUNT }, (_, i) => {
      const a = i * 2.399963
      const nearTopCenter = Math.abs(Math.cos(a)) < 0.36 && Math.sin(a) > 0
      return {
        angle: a,
        radius: (nearTopCenter ? 2.18 : 1.88) + ((i * 23) % 100) / 48,
        y: (nearTopCenter ? 0.45 : 0) + (((i * 37) % 100) / 100 - 0.5) * 3.1,
        z: -0.6 - ((i * 19) % 100) / 42,
        tiltZ: Math.cos(a) * -0.92 + (((i * 13) % 100) / 100 - 0.5) * 0.3,
        tiltX: 0.16 + ((i * 29) % 100) / 280,
        scale: 0.78 + ((i * 31) % 100) / 130,
        phase: i * 0.63,
        color: shades[i % shades.length],
      }
    })
  }, [])

  const featherUniforms = useMemo(
    () => ({
      uFeatherMap: { value: featherMap },
      uHasMap: { value: 0 },
      uTime: { value: 0 },
      uBreeze: { value: 1 },
      uSettle: { value: 0 },
      uDimFactor: { value: 0 },
      uKeyDir: { value: new THREE.Vector3(2.2, 3.0, 3.2).normalize() },
    }),
    [featherMap],
  )

  const mistUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uDensity: { value: 0 },
      uMistColor: { value: new THREE.Color("#DCE7DF") },
    }),
    [],
  )

  const sunUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uIntensity: { value: 0.7 },
    }),
    [],
  )

  useEffect(() => {
    const lm = leavesRef.current
    if (lm) {
      for (let i = 0; i < LEAF_COUNT; i++) {
        lm.setColorAt(i, leafSeeds[i].color)
      }
      if (lm.instanceColor) lm.instanceColor.needsUpdate = true
    }
    const g = groupRef.current
    return () => {
      disposeObject3D(g)
      leafGeo.dispose()
      featherMap.dispose()
    }
  }, [leafSeeds, leafGeo, featherMap])

  useFrame((state) => {
    const tFilm = timeRef.current
    const tl = evaluateMayilTimeline(tFilm)
    const liveT = state.clock.elapsedTime

    // 1. Cinematics Camera Movement (0-22s):
    // 0-5s Macro feather -> 5-10s Pull back into layered garden -> 10-14s Return toward eye -> 18-22s Balanced final pull back
    const s1To2 = smoothstep(tFilm, 4.6, 9.5)
    const s2To3 = smoothstep(tFilm, 9.6, 13.5)
    const s4To5 = smoothstep(tFilm, 17.5, 21.5)

    const portraitScale = isPortrait ? 1.24 : 1.0
    const zPos =
      (mix(1.52, 4.55, s1To2) - s2To3 * 0.92 + s4To5 * 1.12) * portraitScale
    const xPos =
      mix(0.08, -0.34, s1To2) +
      s2To3 * 0.34 +
      Math.sin(liveT * 0.24) * 0.018
    const yPos =
      mix(0.04, 0.14, s1To2) -
      s2To3 * 0.12 +
      Math.cos(liveT * 0.2) * 0.014

    camera.fov = isPortrait ? 46 : 34
    camera.updateProjectionMatrix()
    camera.position.set(xPos, yPos, zPos)
    lookTarget.set(0, mix(0.04, 0.0, s2To3), 0)
    camera.lookAt(lookTarget)

    // 2. Sweeping Light Angle for Natural Feather Iridescence
    const lightX = Math.sin(tFilm * 0.32 + liveT * 0.18) * 3.0
    const lightDir = featherMatRef.current?.uniforms.uKeyDir.value as THREE.Vector3 | undefined
    if (lightDir) {
      lightDir.set(lightX, 2.8, 3.0).normalize()
    }
    if (keyRef.current) {
      keyRef.current.position.set(lightX, 3.2, 3.4)
    }

    // 3. Feather Placement & Shader Uniforms
    if (featherRef.current) {
      const featherShiftY = mix(0.0, -0.14, smoothstep(tFilm, 12.0, 20.0))
      const featherScale = isPortrait ? 0.86 : 1.04
      featherRef.current.position.set(0, featherShiftY, 0.05)
      featherRef.current.scale.setScalar(featherScale)
      featherRef.current.rotation.set(
        -0.06 + Math.sin(liveT * 0.38) * 0.018,
        Math.sin(tFilm * 0.16) * 0.09,
        Math.cos(liveT * 0.3) * 0.02,
      )
    }

    if (featherMatRef.current) {
      featherMatRef.current.uniforms.uTime.value = liveT
      featherMatRef.current.uniforms.uHasMap.value = hasMapRef.current
      featherMatRef.current.uniforms.uBreeze.value = mix(0.55, 1.0, tl.gardenReveal)
      featherMatRef.current.uniforms.uSettle.value = tl.layers.finale
      featherMatRef.current.uniforms.uDimFactor.value = smoothstep(tFilm, 10.2, 16.5)
    }

    if (mistMatRef.current) {
      mistMatRef.current.uniforms.uTime.value = liveT
      mistMatRef.current.uniforms.uDensity.value = tl.mistDensity
    }

    if (sunMatRef.current) {
      sunMatRef.current.uniforms.uTime.value = liveT
      sunMatRef.current.uniforms.uIntensity.value = mix(0.45, 0.92, tl.gardenReveal)
    }

    // 4. Layered Emerald Garden Fronds gently breathing with breeze
    const lm = leavesRef.current
    if (lm) {
      const leafExpand = mix(0.5, 1.0, tl.gardenReveal)
      const spreadX = isPortrait ? 0.72 : 1.08
      for (let i = 0; i < LEAF_COUNT; i++) {
        const l = leafSeeds[i]
        const sway = Math.sin(liveT * 0.55 + l.phase) * 0.045
        const r = l.radius * (0.9 + 0.18 * leafExpand) * spreadX
        dummy.position.set(Math.cos(l.angle) * r, l.y, l.z)
        dummy.rotation.set(l.tiltX + sway * 0.5, l.angle * 0.25, l.tiltZ + sway)
        dummy.scale.setScalar(l.scale * (0.65 + 0.35 * tl.gardenReveal))
        dummy.updateMatrix()
        lm.setMatrixAt(i, dummy.matrix)
      }
      lm.instanceMatrix.needsUpdate = true
    }
  })

  return (
    <group ref={groupRef}>
      <ambientLight color="#E2ECE5" intensity={0.48} />
      <hemisphereLight args={["#F5EAD0", "#081C15", 0.55]} />
      <directionalLight ref={keyRef} position={[2.2, 3.2, 3.4]} color="#FFF3D6" intensity={1.25} />
      <directionalLight position={[-3.0, 1.5, -2.5]} color="#1F7A70" intensity={0.55} />

      {/* Layered Botanical Garden Foliage (visible cleanly in Scenes 2-5) */}
      <instancedMesh ref={leavesRef} args={[leafGeo, undefined, LEAF_COUNT]}>
        <meshStandardMaterial
          roughness={0.56}
          metalness={0.08}
          emissive="#0F3528"
          emissiveIntensity={0.28}
          side={THREE.DoubleSide}
        />
      </instancedMesh>

      {/* Morning Garden Mist drifting across depth */}
      <mesh position={[0, -0.15, -0.32]}>
        <planeGeometry args={[10, 6]} />
        <shaderMaterial
          ref={mistMatRef}
          vertexShader={MAYIL_MIST_VERTEX}
          fragmentShader={MAYIL_MIST_FRAGMENT}
          uniforms={mistUniforms}
          transparent
          depthWrite={false}
        />
      </mesh>

      {/* Dappled Golden Light Filtering Through Garden Canopy */}
      <mesh position={[0.35, 0.3, -0.15]} rotation={[0, 0, -0.2]}>
        <planeGeometry args={[8.5, 6.2]} />
        <shaderMaterial
          ref={sunMatRef}
          vertexShader={MAYIL_MIST_VERTEX}
          fragmentShader={MAYIL_SUN_FRAGMENT}
          uniforms={sunUniforms}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>

      {/* Dimensional Iridescent Hero Peacock Feather */}
      <mesh ref={featherRef} position={[0, 0, 0.05]}>
        <planeGeometry args={[1.05, 1.05, 72, 96]} />
        <shaderMaterial
          ref={featherMatRef}
          vertexShader={MAYIL_FEATHER_VERTEX}
          fragmentShader={MAYIL_FEATHER_FRAGMENT}
          uniforms={featherUniforms}
          transparent
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>
    </group>
  )
}
