import { useEffect, useMemo, useRef } from "react"
import { useFrame, useThree } from "@react-three/fiber"
import * as THREE from "three"
import { mix } from "../../cinematic-v2/utils/easings"
import {
  NILAVU_MOON_FRAGMENT,
  NILAVU_MOON_VERTEX,
  NILAVU_MIST_FRAGMENT,
  NILAVU_MIST_VERTEX,
} from "./nilavuShaders.glsl"
import { evaluateNilavuTimeline, NILAVU_DURATION } from "./story"

interface NilavuSceneProps {
  timeRef: React.MutableRefObject<number>
  quality: "high" | "balanced"
}

/** Creates an internal cool silver moonlit reflection environment map so wet leaves & dew beads glint naturally. */
function createMoonlitEnv(gl: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(gl)
  const envScene = new THREE.Scene()
  envScene.background = new THREE.Color("#060D1A")

  const makePanel = (color: string, intensity: number, pos: [number, number, number], size: [number, number]) => {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(size[0], size[1]),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), side: THREE.DoubleSide }),
    )
    mesh.position.set(...pos)
    mesh.lookAt(0, 0, 0)
    envScene.add(mesh)
  }

  makePanel("#E8F0FC", 3.4, [0.4, 4.2, 2.2], [2.4, 2.4])
  makePanel("#9CB2D4", 1.8, [-3.4, 2.1, 2.8], [3.2, 2.0])
  makePanel("#1B3B2E", 1.1, [2.6, -2.5, 1.8], [4.0, 2.5])

  const rt = pmrem.fromScene(envScene, 0.03)
  pmrem.dispose()
  return rt.texture
}

/** Builds a smoothly tapered arched botanical leaf geometry (no angular facet creases). */
function createBotanicalLeafGeo(): THREE.PlaneGeometry {
  const g = new THREE.PlaneGeometry(0.32, 0.88, 6, 10)
  g.translate(0, 0.44, 0)
  const pos = g.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const ny = Math.max(0, Math.min(1, y / 0.88))
    const widthProfile = Math.sin(Math.pow(ny, 0.7) * Math.PI)
    const nx = x * widthProfile
    const arch = Math.sin(ny * Math.PI) * 0.08 - nx * nx * 0.5
    pos.setXYZ(i, nx, y, arch)
  }
  g.computeVertexNormals()
  return g
}

/** Builds a merged 8-petal botanical jasmine corolla with rounded organic lobes & UVs. */
function createStarJasmineFlowerGeo(): THREE.BufferGeometry {
  const petalParts: THREE.BufferGeometry[] = []
  const petalCount = 8

  for (let p = 0; p < petalCount; p++) {
    const g = new THREE.PlaneGeometry(0.105, 0.21, 6, 10)
    g.translate(0, 0.112, 0)
    const pos = g.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i)
      const y = pos.getY(i)
      const ny = Math.max(0, Math.min(1, (y - 0.007) / 0.21))
      const belly = Math.pow(Math.sin(Math.pow(ny, 0.42) * Math.PI), 0.72)
      const nx = x * Math.max(0.12, belly)
      const cupZ = Math.sin(ny * Math.PI) * 0.026 - Math.abs(nx) * 0.22 - Math.max(0, ny - 0.72) * 0.045
      pos.setXYZ(i, nx, y, cupZ)
    }
    const ang = (p / petalCount) * Math.PI * 2 + (p % 2 === 0 ? 0.04 : -0.04)
    g.rotateX(p % 2 === 0 ? 0.34 : 0.46)
    g.rotateZ(ang)
    g.computeVertexNormals()
    petalParts.push(g)
  }

  // Merge non-indexed attributes cleanly into a single draw call geometry
  const nonIndexed = petalParts.map((part) => {
    const ni = part.toNonIndexed()
    part.dispose()
    return ni
  })
  const totalVerts = nonIndexed.reduce((acc, g) => acc + g.attributes.position.count, 0)
  const positions = new Float32Array(totalVerts * 3)
  const normals = new Float32Array(totalVerts * 3)
  const uvs = new Float32Array(totalVerts * 2)

  let posOffset = 0
  let uvOffset = 0
  for (const g of nonIndexed) {
    const posArr = g.attributes.position.array as Float32Array
    const normArr = g.attributes.normal.array as Float32Array
    const uvArr = g.attributes.uv.array as Float32Array
    positions.set(posArr, posOffset)
    normals.set(normArr, posOffset)
    uvs.set(uvArr, uvOffset)
    posOffset += posArr.length
    uvOffset += uvArr.length
    g.dispose()
  }

  const merged = new THREE.BufferGeometry()
  merged.setAttribute("position", new THREE.BufferAttribute(positions, 3))
  merged.setAttribute("normal", new THREE.BufferAttribute(normals, 3))
  merged.setAttribute("uv", new THREE.BufferAttribute(uvs, 2))
  return merged
}

/** Builds a curved loose drifting jasmine petal blade. */
function createSinglePetalGeo(): THREE.PlaneGeometry {
  const g = new THREE.PlaneGeometry(0.06, 0.16, 4, 6)
  const pos = g.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const ny = (y + 0.08) / 0.16
    const widthScale = Math.sin(Math.max(0, Math.min(1, ny)) * Math.PI)
    pos.setXYZ(i, x * widthScale, y, Math.sin(ny * Math.PI) * 0.022)
  }
  g.computeVertexNormals()
  return g
}

interface LeafSeed {
  x: number
  y: number
  z: number
  rx: number
  ry: number
  rz: number
  scale: number
  phase: number
  color: THREE.Color
}

interface FlowerSeed {
  x: number
  y: number
  z: number
  rx: number
  ry: number
  rz: number
  scale: number
  phase: number
  color: THREE.Color
}

interface DriftSeed {
  x: number
  y: number
  z: number
  speed: number
  sway: number
  phase: number
  rotSpeed: number
  scale: number
}

/**
 * Photorealistic moonlit jasmine garden (20-second sequence):
 * arched botanical leaves, star-jasmine blossoms, glistening dew beads,
 * drifting night mist, and a silver moonlight canopy.
 */
export function NilavuScene({ timeRef, quality }: NilavuSceneProps) {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const size = useThree((s) => s.size)
  const isMobile = size.width < 680

  const leavesRef = useRef<THREE.InstancedMesh>(null)
  const flowersRef = useRef<THREE.InstancedMesh>(null)
  const dewRef = useRef<THREE.InstancedMesh>(null)
  const driftRef = useRef<THREE.InstancedMesh>(null)
  const moonGlowRef = useRef<THREE.Mesh>(null)

  const leafGeo = useMemo(() => createBotanicalLeafGeo(), [])
  const flowerGeo = useMemo(() => createStarJasmineFlowerGeo(), [])
  const dewGeo = useMemo(() => new THREE.SphereGeometry(0.017, 10, 10), [])
  const driftGeo = useMemo(() => createSinglePetalGeo(), [])
  const petalTexture = useMemo(() => {
    const tex = new THREE.TextureLoader().load("/malligai/petal-macro.jpg")
    tex.colorSpace = THREE.SRGBColorSpace
    return tex
  }, [])

  const leafCount = quality === "high" ? 56 : 38
  const flowerCount = quality === "high" ? 44 : 30
  const driftCount = quality === "high" ? 20 : 12

  const leafSeeds = useMemo<LeafSeed[]>(() => {
    const shades = [
      new THREE.Color("#133D2E"),
      new THREE.Color("#184C39"),
      new THREE.Color("#0F3125"),
      new THREE.Color("#1D5642"),
    ]
    return Array.from({ length: leafCount }, (_, i) => {
      const a = i * 2.399963
      const side = Math.cos(a) >= 0 ? 1 : -1
      const ringRadius = 1.08 + ((i * 23) % 100) / 68
      return {
        x: side * ringRadius * (0.82 + ((i * 13) % 10) * 0.04) * (isMobile ? 0.88 : 1.08),
        y: Math.sin(a) * 1.38 + (((i * 29) % 100) / 100 - 0.5) * 0.45,
        z: 1.95 - (i / leafCount) * 3.1,
        rx: 0.22 + ((i * 17) % 10) * 0.04,
        ry: side * 0.35 + (((i * 11) % 10) * 0.08 - 0.4),
        rz: -side * (0.42 + ((i * 7) % 10) * 0.08),
        scale: 1.05 + ((i * 31) % 100) / 130,
        phase: i * 0.58,
        color: shades[i % shades.length],
      }
    })
  }, [leafCount, isMobile])

  const flowerSeeds = useMemo<FlowerSeed[]>(() => {
    const tints = [
      new THREE.Color("#FAF7F0"),
      new THREE.Color("#F1F4FA"),
      new THREE.Color("#EFECE4"),
    ]
    return Array.from({ length: flowerCount }, (_, i) => {
      const a = i * 2.399963 + 0.5
      // Keep hero blooms reachable along z=2.3..1.4 (Scene 2 jasmine passage) and perimeter frame in Scene 3–5
      const inPassage = i < Math.floor(flowerCount * 0.35)
      const radius = inPassage ? 0.52 + ((i * 19) % 100) / 120 : 1.18 + ((i * 23) % 100) / 78
      const angle = inPassage ? (i % 2 === 0 ? 0.45 : -0.45) + (((i * 17) % 10) - 5) * 0.14 : a
      return {
        x: Math.cos(angle) * radius * (isMobile ? 0.84 : 1.08),
        y: Math.sin(angle) * (inPassage ? 0.55 : 1.25) + (i > flowerCount * 0.65 ? 0.42 : -0.1),
        z: inPassage ? 2.45 - (i * 0.12) : 1.05 - ((i * 13) % 100) / 48,
        rx: (((i * 7) % 10) - 5) * 0.09,
        ry: (((i * 11) % 10) - 5) * 0.11,
        rz: ((i * 13) % 10) * 0.6,
        scale: (inPassage ? 0.82 : 0.96) + ((i * 29) % 100) / 160,
        phase: i * 0.72,
        color: tints[i % tints.length],
      }
    })
  }, [flowerCount, isMobile])

  const driftSeeds = useMemo<DriftSeed[]>(() => {
    return Array.from({ length: driftCount }, (_, i) => ({
      x: (((i * 37) % 100) / 100 - 0.5) * 3.6,
      y: (((i * 53) % 100) / 100 - 0.5) * 2.6,
      z: 2.8 - ((i * 19) % 100) / 38,
      speed: 0.14 + ((i * 17) % 10) * 0.015,
      sway: 0.25 + ((i * 11) % 10) * 0.03,
      phase: i * 0.85,
      rotSpeed: 0.4 + ((i * 23) % 10) * 0.06,
      scale: 0.8 + ((i * 13) % 10) * 0.06,
    }))
  }, [driftCount])

  useEffect(() => {
    const envTex = createMoonlitEnv(gl)
    scene.environment = envTex
    return () => {
      scene.environment = null
      envTex.dispose()
    }
  }, [gl, scene])

  useEffect(() => {
    const lm = leavesRef.current
    if (lm) {
      leafSeeds.forEach((s, i) => lm.setColorAt(i, s.color))
      if (lm.instanceColor) lm.instanceColor.needsUpdate = true
    }
    const fm = flowersRef.current
    if (fm) {
      flowerSeeds.forEach((s, i) => fm.setColorAt(i, s.color))
      if (fm.instanceColor) fm.instanceColor.needsUpdate = true
    }
  }, [leafSeeds, flowerSeeds])

  useEffect(() => {
    return () => {
      leafGeo.dispose()
      flowerGeo.dispose()
      dewGeo.dispose()
      driftGeo.dispose()
      petalTexture.dispose()
    }
  }, [leafGeo, flowerGeo, dewGeo, driftGeo, petalTexture])

  const moonMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: NILAVU_MOON_VERTEX,
        fragmentShader: NILAVU_MOON_FRAGMENT,
        uniforms: {
          uTime: { value: 0 },
          uMoonGlow: { value: 0.9 },
          uMoonBloom: { value: 0.0 },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.NormalBlending,
      }),
    [],
  )

  const mistMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: NILAVU_MIST_VERTEX,
        fragmentShader: NILAVU_MIST_FRAGMENT,
        uniforms: {
          uTime: { value: 0 },
          uOpacity: { value: 0.18 },
        },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    [],
  )

  useEffect(() => {
    return () => {
      moonMat.dispose()
      mistMat.dispose()
    }
  }, [moonMat, mistMat])

  const dummy = useMemo(() => new THREE.Object3D(), [])
  const lookTarget = useMemo(() => new THREE.Vector3(), [])

  useFrame((state, delta) => {
    const t = Math.min(NILAVU_DURATION, timeRef.current)
    const tl = evaluateNilavuTimeline(t)
    const liveT = state.clock.elapsedTime

    moonMat.uniforms.uTime.value = liveT
    moonMat.uniforms.uMoonGlow.value = tl.moonGlow
    moonMat.uniforms.uMoonBloom.value = tl.cardReveal

    if (moonGlowRef.current) {
      moonGlowRef.current.position.y = mix(0.62, 0.14, tl.cardReveal)
      moonGlowRef.current.scale.setScalar(mix(0.88, 1.18, tl.cardReveal))
    }

    mistMat.uniforms.uTime.value = liveT
    mistMat.uniforms.uOpacity.value = mix(0.22, 0.11, tl.cardReveal)

    // Leaves sway gently in night breeze
    const lm = leavesRef.current
    if (lm) {
      for (let i = 0; i < leafSeeds.length; i++) {
        const s = leafSeeds[i]
        const breeze = Math.sin(liveT * 0.55 + s.phase) * 0.045
        dummy.position.set(s.x, s.y, s.z)
        dummy.rotation.set(s.rx + breeze * 0.4, s.ry, s.rz + breeze)
        dummy.scale.setScalar(s.scale)
        dummy.updateMatrix()
        lm.setMatrixAt(i, dummy.matrix)
      }
      lm.instanceMatrix.needsUpdate = true
    }

    // Multi-petal star-jasmine flowers & mounted silver dew beads move in sync
    const fm = flowersRef.current
    const dm = dewRef.current
    if (fm && dm) {
      for (let i = 0; i < flowerSeeds.length; i++) {
        const s = flowerSeeds[i]
        const sway = Math.sin(liveT * 0.65 + s.phase) * 0.055
        const fx = s.x + Math.sin(liveT * 0.42 + s.phase) * 0.015
        const fy = s.y + Math.cos(liveT * 0.5 + s.phase) * 0.012
        dummy.position.set(fx, fy, s.z)
        dummy.rotation.set(s.rx + sway * 0.5, s.ry, s.rz + sway)
        dummy.scale.setScalar(s.scale)
        dummy.updateMatrix()
        fm.setMatrixAt(i, dummy.matrix)

        // Dew droplet resting near outer petal tip catching crisp moonlight glint
        dummy.position.set(fx + 0.075 * s.scale, fy + 0.045 * s.scale, s.z + 0.04)
        dummy.rotation.set(0, 0, 0)
        dummy.scale.setScalar((0.75 + (i % 3) * 0.25) * s.scale)
        dummy.updateMatrix()
        dm.setMatrixAt(i, dummy.matrix)
      }
      fm.instanceMatrix.needsUpdate = true
      dm.instanceMatrix.needsUpdate = true
    }

    // Subtle drifting loose petals in the night breeze
    const pm = driftRef.current
    if (pm) {
      for (let i = 0; i < driftSeeds.length; i++) {
        const d = driftSeeds[i]
        const span = 3.2
        const wrappedY = ((d.y - liveT * d.speed + span * 0.5) % span + span) % span - span * 0.5
        dummy.position.set(
          d.x + Math.sin(liveT * 0.52 + d.phase) * d.sway,
          wrappedY,
          d.z,
        )
        dummy.rotation.set(
          liveT * d.rotSpeed + d.phase,
          liveT * d.rotSpeed * 0.6,
          Math.sin(liveT * 0.7 + d.phase) * 0.5,
        )
        dummy.scale.setScalar(d.scale)
        dummy.updateMatrix()
        pm.setMatrixAt(i, dummy.matrix)
      }
      pm.instanceMatrix.needsUpdate = true
    }

    // 5-scene compact nocturnal garden camera glide (0–12s)
    let cx = 0
    let cy = 0.22
    let cz = 5.4
    let lx = 0
    let ly = 0.14
    let lz = 0

    if (t < 2.4) {
      // Scene 1: Wide nocturnal garden advancing toward full moon over jasmine tops
      const p = t / 2.4
      const s = p * p * (3 - 2 * p)
      cx = mix(0.0, 0.12, s)
      cy = mix(0.24, 0.14, s)
      cz = mix(5.2, 3.65, s)
      lx = 0.0
      ly = mix(0.24, 0.14, s)
      lz = -0.5
    } else if (t < 5.0) {
      // Scene 2: Swift intimate passage through close hero jasmine blooms & dew beads toward full moon
      const p = (t - 2.4) / 2.6
      const s = p * p * (3 - 2 * p)
      cx = mix(0.12, -0.04, s) + Math.sin(p * Math.PI) * 0.14
      cy = mix(0.14, 0.08, s)
      cz = mix(3.65, 1.65, s)
      lx = 0.0
      ly = mix(0.14, 0.08, s)
      lz = -0.6
    } else if (t < 10.2) {
      // Scene 3–4: Emerge out of the full moon into framed clearing
      const p = Math.min(1, (t - 5.0) / 2.6)
      const s = p * p * (3 - 2 * p)
      cx = mix(-0.04, 0.0, s)
      cy = mix(0.08, 0.04, s)
      cz = mix(1.65, isMobile ? 3.55 : 2.95, s)
      lx = 0.0
      ly = mix(0.08, 0.04, s)
      lz = -0.5
    } else {
      // Scene 5 (10.2–12s): Balanced pullback holding serene final composition
      const p = (t - 10.2) / 1.8
      const s = p * p * (3 - 2 * p)
      cx = 0.0
      cy = 0.04
      cz = mix(isMobile ? 3.55 : 2.95, isMobile ? 3.8 : 3.22, s)
      lx = 0.0
      ly = 0.04
      lz = -0.5
    }

    const alpha = Math.min(1, delta * 7.0 + 0.12)
    state.camera.position.lerp(lookTarget.set(cx, cy, cz), alpha)
    state.camera.lookAt(lx, ly, lz)
  })

  return (
    <>
      <color attach="background" args={["#070E1B"]} />
      <fog attach="fog" args={["#070E1B", 2.8, 8.5]} />

      <ambientLight intensity={0.14} color="#7B96B8" />

      {/* Cool silver top-back moonlight sculpting petals, wet leaves & dew */}
      <directionalLight position={[0.6, 4.2, 1.8]} intensity={2.15} color="#DCE6F5" />
      <directionalLight position={[-2.6, 1.8, -1.6]} intensity={0.62} color="#8BA5C9" />
      <pointLight position={[0, 1.4, 2.2]} intensity={1.35} distance={7.5} decay={1.6} color="#E6EEF9" />

      {/* Full Moon & Silver Atmospheric Halo Aligned Behind Clearing */}
      <mesh ref={moonGlowRef} material={moonMat} position={[0, 0.62, -2.5]}>
        <planeGeometry args={[5.8, 5.8]} />
      </mesh>

      {/* Botanical Leaves Perimeter Canopy */}
      <instancedMesh ref={leavesRef} args={[leafGeo, undefined, leafSeeds.length]}>
        <meshStandardMaterial
          roughness={0.38}
          metalness={0.05}
          emissive="#0C2E22"
          emissiveIntensity={0.44}
          side={THREE.DoubleSide}
        />
      </instancedMesh>

      {/* Multi-Petal Botanical Jasmine Flowers Textured with Petal Study */}
      <instancedMesh ref={flowersRef} args={[flowerGeo, undefined, flowerSeeds.length]}>
        <meshStandardMaterial
          map={petalTexture}
          roughness={0.48}
          metalness={0.02}
          emissive="#475569"
          emissiveIntensity={0.34}
          side={THREE.DoubleSide}
        />
      </instancedMesh>

      {/* Specular Dew Droplets Resting on Blossoms & Leaves */}
      <instancedMesh ref={dewRef} args={[dewGeo, undefined, flowerSeeds.length]}>
        <meshStandardMaterial
          color="#EFF4FB"
          roughness={0.05}
          metalness={0.18}
          envMapIntensity={2.0}
        />
      </instancedMesh>

      {/* Loose Drifting Jasmine Petals in Night Breeze */}
      <instancedMesh ref={driftRef} args={[driftGeo, undefined, driftSeeds.length]}>
        <meshStandardMaterial
          color="#F7F4EC"
          roughness={0.48}
          emissive="#1D273A"
          emissiveIntensity={0.24}
          side={THREE.DoubleSide}
        />
      </instancedMesh>

      {/* Drifting Night Mist Ribbons */}
      <mesh material={mistMat} position={[0, -0.55, 0.8]}>
        <planeGeometry args={[7.6, 2.6, 12, 6]} />
      </mesh>
      <mesh material={mistMat} position={[0.4, 0.15, -1.2]}>
        <planeGeometry args={[8.4, 3.2, 12, 6]} />
      </mesh>
    </>
  )
}
