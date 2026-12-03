import { useEffect, useMemo, useRef } from "react"
import { useFrame, useThree } from "@react-three/fiber"
import * as THREE from "three"
import { mix } from "../../cinematic-v2/utils/easings"
import {
  DEEPAM_FLAME_FRAGMENT,
  DEEPAM_FLAME_VERTEX,
  DEEPAM_HALO_FRAGMENT,
  DEEPAM_HALO_VERTEX,
  DEEPAM_SMOKE_FRAGMENT,
  DEEPAM_SMOKE_VERTEX,
} from "./deepamShaders.glsl"
import { DEEPAM_DURATION, evaluateDeepamTimeline } from "./story"

interface DeepamSceneProps {
  timeRef: React.MutableRefObject<number>
  quality: "high" | "balanced"
}

/** Generates brushed antique-brass roughness & delicate engraved ring bump textures offscreen. */
function createBrassMaps(): { roughnessMap: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const w = 256
  const h = 256

  const roughCanvas = document.createElement("canvas")
  roughCanvas.width = w
  roughCanvas.height = h
  const rCtx = roughCanvas.getContext("2d")!

  rCtx.fillStyle = "#565656"
  rCtx.fillRect(0, 0, w, h)
  for (let y = 0; y < h; y++) {
    const latheGrain = Math.sin(y * 0.75) * 14 + Math.cos(y * 2.3) * 9
    const v = Math.max(40, Math.min(130, Math.round(78 + latheGrain)))
    rCtx.fillStyle = `rgb(${v},${v},${v})`
    rCtx.fillRect(0, y, w, 1)
  }

  const bumpCanvas = document.createElement("canvas")
  bumpCanvas.width = w
  bumpCanvas.height = h
  const bCtx = bumpCanvas.getContext("2d")!
  bCtx.fillStyle = "#808080"
  bCtx.fillRect(0, 0, w, h)

  // Subtle horizontal temple engraving lines & delicate beaded collar
  bCtx.fillStyle = "#9C9C9C"
  for (const bandY of [42, 48, 108, 114, 178, 184, 218]) {
    bCtx.fillRect(0, bandY, w, 2)
  }
  bCtx.fillStyle = "#B8B8B8"
  for (let x = 0; x < w; x += 8) {
    bCtx.beginPath()
    bCtx.arc(x + 4, 181, 1.7, 0, Math.PI * 2)
    bCtx.fill()
  }

  const roughnessMap = new THREE.CanvasTexture(roughCanvas)
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping
  roughnessMap.repeat.set(2, 2)

  const bumpMap = new THREE.CanvasTexture(bumpCanvas)
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping
  bumpMap.repeat.set(2, 1)

  return { roughnessMap, bumpMap }
}

/** Creates an internal warm candlelit reflection environment map so antique brass gleams naturally. */
function createWarmHallEnv(gl: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(gl)
  const envScene = new THREE.Scene()
  envScene.background = new THREE.Color("#080605")

  const makePanel = (color: string, intensity: number, pos: [number, number, number], size: [number, number]) => {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(size[0], size[1]),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), side: THREE.DoubleSide }),
    )
    mesh.position.set(...pos)
    mesh.lookAt(0, 0, 0)
    envScene.add(mesh)
  }

  makePanel("#FFCA7A", 3.6, [3.2, 2.2, 3.8], [3.5, 2.6])
  makePanel("#E8A44A", 2.2, [-3.6, 1.4, 2.6], [2.4, 3.2])
  makePanel("#FFF1D6", 2.8, [0.4, 4.2, -1.8], [3.0, 1.6])
  makePanel("#7D4E1D", 1.3, [0, -3.5, 2.4], [5.0, 2.5])

  const rt = pmrem.fromScene(envScene, 0.04)
  pmrem.dispose()
  return rt.texture
}

/** Builds a traditional turned South Indian Kuthu Vilakku body via LatheGeometry. */
function createKuthuVilakkuLathe(): THREE.LatheGeometry {
  const profile: Array<[number, number]> = [
    [0.0, -0.96],
    [0.44, -0.96],
    [0.46, -0.93],
    [0.42, -0.90],
    [0.37, -0.84],
    [0.24, -0.78],
    [0.14, -0.71],
    [0.16, -0.66],
    [0.105, -0.62],
    [0.088, -0.42],
    [0.125, -0.37],
    [0.082, -0.32],
    [0.075, -0.06],
    [0.118, 0.0],
    [0.08, 0.05],
    [0.105, 0.14],
    [0.28, 0.17],
    [0.30, 0.19],
    [0.14, 0.21],
    // Oil vessel basin (madai)
    [0.13, 0.25],
    [0.29, 0.30],
    [0.33, 0.35],
    [0.28, 0.355],
    [0.11, 0.30],
    // Central lotus finial (kalasam)
    [0.078, 0.38],
    [0.102, 0.45],
    [0.068, 0.51],
    [0.082, 0.58],
    [0.052, 0.66],
    [0.065, 0.72],
    [0.032, 0.82],
    [0.008, 0.91],
    [0.0, 0.94],
  ]
  const rawPts = profile.map(([r, y]) => new THREE.Vector2(r, y))
  const smoothPts = new THREE.SplineCurve(rawPts).getPoints(128)
  const geo = new THREE.LatheGeometry(smoothPts, 64)
  geo.computeVertexNormals()
  return geo
}

/** Builds a smooth curved ivory jasmine petal blade for loose blossoms at the lamp foot. */
function createJasminePetalGeo(): THREE.PlaneGeometry {
  const g = new THREE.PlaneGeometry(0.055, 0.125, 4, 8)
  g.translate(0, 0.062, 0)
  const pos = g.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const ny = Math.max(0, Math.min(1, y / 0.125))
    const widthScale = Math.sin(Math.pow(ny, 0.72) * Math.PI)
    const nx = x * widthScale
    const cup = Math.sin(ny * Math.PI) * 0.014 - nx * nx * 1.4
    pos.setXYZ(i, nx, y, cup)
  }
  g.computeVertexNormals()
  return g
}

interface JasmineSeed {
  x: number
  y: number
  z: number
  rotX: number
  rotY: number
  rotZ: number
  scale: number
  tint: THREE.Color
}

/**
 * 3D Kuthu Vilakku temple lamp, realistic shader oil flame, smoke filament,
 * and jasmine blossoms at the stepped plinth base across an 18-second sequence.
 */
export function DeepamScene({ timeRef, quality }: DeepamSceneProps) {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const size = useThree((s) => s.size)
  const isMobile = size.width < 680

  const lampGroupRef = useRef<THREE.Group>(null)
  const flameBillboardRef = useRef<THREE.Group>(null)
  const flameLightRef = useRef<THREE.PointLight>(null)
  const rimLightRef = useRef<THREE.DirectionalLight>(null)
  const jasmineRef = useRef<THREE.InstancedMesh>(null)

  const latheGeo = useMemo(() => createKuthuVilakkuLathe(), [])
  const spoutGeo = useMemo(() => new THREE.ConeGeometry(0.048, 0.15, 16, 1, false), [])
  const wickGeo = useMemo(() => new THREE.CylinderGeometry(0.009, 0.014, 0.055, 10), [])
  const jasmineGeo = useMemo(() => createJasminePetalGeo(), [])
  const brassMaps = useMemo(() => createBrassMaps(), [])

  const jasmineSeeds = useMemo<JasmineSeed[]>(() => {
    const count = quality === "high" ? 48 : 32
    const tones = [new THREE.Color("#FBF6EA"), new THREE.Color("#F5ECD8"), new THREE.Color("#EAE2CB")]
    return Array.from({ length: count }, (_, i) => {
      const a = -0.35 + (i / count) * Math.PI * 1.45
      const r = 0.49 + ((i * 19) % 10) * 0.017
      return {
        x: Math.cos(a) * r,
        y: -0.955 + ((i % 3) * 0.008),
        z: Math.sin(a) * r,
        rotX: -Math.PI * 0.44 + ((i * 7) % 10) * 0.02,
        rotY: a + ((i * 11) % 10) * 0.45,
        rotZ: ((i * 13) % 10) * 0.08 - 0.35,
        scale: 0.78 + ((i * 17) % 10) * 0.045,
        tint: tones[i % tones.length],
      }
    })
  }, [quality])

  useEffect(() => {
    const envTex = createWarmHallEnv(gl)
    scene.environment = envTex
    return () => {
      scene.environment = null
      envTex.dispose()
    }
  }, [gl, scene])

  useEffect(() => {
    const jm = jasmineRef.current
    if (!jm) return
    const dummy = new THREE.Object3D()
    jasmineSeeds.forEach((s, i) => {
      dummy.position.set(s.x, s.y, s.z)
      dummy.rotation.set(s.rotX, s.rotY, s.rotZ)
      dummy.scale.setScalar(s.scale)
      dummy.updateMatrix()
      jm.setMatrixAt(i, dummy.matrix)
      jm.setColorAt(i, s.tint)
    })
    jm.instanceMatrix.needsUpdate = true
    if (jm.instanceColor) jm.instanceColor.needsUpdate = true
  }, [jasmineSeeds])

  useEffect(() => {
    return () => {
      latheGeo.dispose()
      spoutGeo.dispose()
      wickGeo.dispose()
      jasmineGeo.dispose()
      brassMaps.roughnessMap.dispose()
      brassMaps.bumpMap.dispose()
    }
  }, [latheGeo, spoutGeo, wickGeo, jasmineGeo, brassMaps])

  const flameMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: DEEPAM_FLAME_VERTEX,
        fragmentShader: DEEPAM_FLAME_FRAGMENT,
        uniforms: {
          uTime: { value: 0 },
          uIgnite: { value: 1 },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.NormalBlending,
        side: THREE.DoubleSide,
      }),
    [],
  )

  const haloMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: DEEPAM_HALO_VERTEX,
        fragmentShader: DEEPAM_HALO_FRAGMENT,
        uniforms: {
          uTime: { value: 0 },
          uIgnite: { value: 1 },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [],
  )

  const smokeMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: DEEPAM_SMOKE_VERTEX,
        fragmentShader: DEEPAM_SMOKE_FRAGMENT,
        uniforms: {
          uTime: { value: 0 },
          uOpacity: { value: 0.12 },
        },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    [],
  )

  useEffect(() => {
    return () => {
      flameMat.dispose()
      haloMat.dispose()
      smokeMat.dispose()
    }
  }, [flameMat, haloMat, smokeMat])

  const lookTarget = useMemo(() => new THREE.Vector3(), [])
  const spoutAngle = 0.62 // Front-right spout so flame stands unobstructed beside kalasam spire
  const spoutX = Math.sin(spoutAngle) * 0.34
  const spoutZ = Math.cos(spoutAngle) * 0.34

  useFrame((state, delta) => {
    const t = Math.min(DEEPAM_DURATION, timeRef.current)
    const tl = evaluateDeepamTimeline(t)
    const liveT = state.clock.elapsedTime

    flameMat.uniforms.uTime.value = liveT
    flameMat.uniforms.uIgnite.value = tl.flameIgnite

    haloMat.uniforms.uTime.value = liveT
    haloMat.uniforms.uIgnite.value = tl.flameIgnite

    smokeMat.uniforms.uTime.value = liveT
    smokeMat.uniforms.uOpacity.value = 0.13 * tl.macroSmoke

    // Realistic organic flicker on main flame point light
    if (flameLightRef.current) {
      const flicker = 1 + Math.sin(liveT * 7.8) * 0.06 + Math.cos(liveT * 13.4) * 0.035
      flameLightRef.current.intensity = mix(2.2, 5.4, tl.flameIgnite) * flicker * (0.85 + 0.15 * tl.brassReveal)
    }

    if (rimLightRef.current) {
      rimLightRef.current.intensity = mix(0.08, 1.35, tl.brassReveal)
    }

    // Billboard flame & subtle smoke always face camera horizontally cleanly
    if (flameBillboardRef.current) {
      flameBillboardRef.current.lookAt(state.camera.position.x, 0.56, state.camera.position.z)
    }

    // 5-scene camera choreography (0–18s)
    // Desktop shifts lamp gracefully to the left of the central ivory plaque after 8s;
    // Mobile frames the lamp slightly lower-left so it glows harmoniously below/beside the plaque.
    let cx = 0
    let cy = 0.52
    let cz = 1.25
    let lx = spoutX
    let ly = 0.50
    let lz = spoutZ

    if (t < 4) {
      // Scene 1: Macro flame in darkness, slow deliberate push toward flame
      const p = t / 4
      cx = mix(0.32, 0.25, p)
      cy = mix(0.56, 0.49, p)
      cz = mix(1.42, 1.12, p)
      lx = spoutX
      ly = 0.50
      lz = spoutZ
    } else if (t < 8) {
      // Scene 2: Smooth pullback revealing full sculpted brass Kuthu Vilakku & jasmine plinth
      const p = (t - 4) / 4
      const s = p * p * (3 - 2 * p)
      cx = mix(0.25, -0.22, s)
      cy = mix(0.49, 0.05, s)
      cz = mix(1.12, isMobile ? 3.85 : 3.45, s)
      lx = mix(spoutX, 0.0, s)
      ly = mix(0.50, -0.05, s)
      lz = mix(spoutZ, 0.0, s)
    } else if (t < 15) {
      // Scene 3–4: Camera sweeps smoothly rightward past lamp so Kuthu Vilakku stays luminous on left
      const p = Math.min(1, (t - 8) / 4.2)
      const s = p * p * (3 - 2 * p)
      const endX = isMobile ? 0.44 : 1.08
      const endY = isMobile ? -0.26 : 0.02
      const endZ = isMobile ? 3.95 : 3.25
      cx = mix(-0.22, endX, s)
      cy = mix(0.05, endY, s)
      cz = mix(isMobile ? 3.85 : 3.45, endZ, s)
      lx = mix(0.0, isMobile ? 0.30 : 0.92, s)
      ly = mix(-0.05, isMobile ? -0.18 : 0.04, s)
      lz = 0
    } else {
      // Scene 5 (15–18s): Settle quietly with microscopic breathing sway
      const p = (t - 15) / 3
      const endX = isMobile ? 0.44 : 1.08
      const endY = isMobile ? -0.26 : 0.02
      const endZ = isMobile ? 3.95 : 3.25
      cx = endX + Math.sin(p * Math.PI) * 0.02
      cy = endY
      cz = endZ
      lx = isMobile ? 0.30 : 0.92
      ly = isMobile ? -0.18 : 0.04
      lz = 0
    }

    const alpha = Math.min(1, delta * 7.5 + 0.12)
    state.camera.position.lerp(lookTarget.set(cx, cy, cz), alpha)
    state.camera.lookAt(lx, ly, lz)
  })

  return (
    <>
      <color attach="background" args={["#0B0806"]} />
      <fog attach="fog" args={["#0B0806", 3.6, 8.8]} />

      <ambientLight intensity={0.07} color="#FFE4BD" />

      {/* Warm brass key & rim sculpting lights */}
      <directionalLight
        ref={rimLightRef}
        position={[-2.2, 2.8, 2.4]}
        intensity={0.3}
        color="#FFCF86"
      />
      <directionalLight position={[2.8, 1.4, -2.0]} intensity={0.45} color="#B87F32" />

      {/* Ground plinth & Ceremonial Brass Kuthu Vilakku */}
      <group ref={lampGroupRef} position={[0, -0.05, 0]}>
        {/* Dark carved granite pedestal underneath the brass base */}
        <mesh position={[0, -1.02, 0]} receiveShadow>
          <cylinderGeometry args={[0.92, 1.0, 0.12, 48]} />
          <meshStandardMaterial color="#15100D" roughness={0.78} metalness={0.14} />
        </mesh>

        {/* Main Lathe Kuthu Vilakku Body */}
        <mesh geometry={latheGeo} castShadow receiveShadow>
          <meshStandardMaterial
            color="#C99D4E"
            metalness={0.92}
            roughness={0.34}
            roughnessMap={brassMaps.roughnessMap}
            bumpMap={brassMaps.bumpMap}
            bumpScale={0.008}
          />
        </mesh>

        {/* 5 Traditional Radial Oil Spouts (Madai) */}
        {[0, 1, 2, 3, 4].map((idx) => {
          const ang = spoutAngle + (idx * Math.PI * 2) / 5
          return (
            <group key={idx} rotation={[0, ang, 0]}>
              <mesh
                geometry={spoutGeo}
                position={[0, 0.345, 0.305]}
                rotation={[Math.PI * 0.44, 0, 0]}
              >
                <meshStandardMaterial
                  color="#C99D4E"
                  metalness={0.92}
                  roughness={0.35}
                  roughnessMap={brassMaps.roughnessMap}
                />
              </mesh>
            </group>
          )
        })}

        {/* Dark glistening sesame oil pool inside basin */}
        <mesh position={[0, 0.315, 0]} rotation={[-Math.PI * 0.5, 0, 0]}>
          <circleGeometry args={[0.25, 32]} />
          <meshStandardMaterial color="#1F1207" roughness={0.12} metalness={0.25} />
        </mesh>

        {/* Cotton Wick inside the primary front-right spout */}
        <mesh geometry={wickGeo} position={[spoutX * 0.96, 0.352, spoutZ * 0.96]} rotation={[0.24, spoutAngle, 0]}>
          <meshStandardMaterial color="#D98A3A" emissive="#7A360B" emissiveIntensity={0.45} roughness={0.9} />
        </mesh>

        {/* Delicate jasmine petal blossoms nestled at the foot of the lamp */}
        <instancedMesh ref={jasmineRef} args={[jasmineGeo, undefined, jasmineSeeds.length]}>
          <meshStandardMaterial roughness={0.72} metalness={0.04} side={THREE.DoubleSide} />
        </instancedMesh>

        {/* Primary Warm Flame Light */}
        <pointLight
          ref={flameLightRef}
          position={[spoutX * 1.05, 0.56, spoutZ * 1.05]}
          color="#FFA838"
          intensity={3.5}
          distance={7.5}
          decay={1.8}
        />

        {/* Flame, Volumetric Halo & Subtle Smoke Filament */}
        <group ref={flameBillboardRef} position={[spoutX, 0.56, spoutZ + 0.016]}>
          <mesh material={haloMat} position={[0, 0.04, -0.02]}>
            <planeGeometry args={[1.25, 1.25]} />
          </mesh>
          <mesh material={flameMat} position={[0, 0.02, 0.01]}>
            <planeGeometry args={[0.31, 0.52, 12, 20]} />
          </mesh>
          <mesh material={smokeMat} position={[0, 0.52, -0.01]}>
            <planeGeometry args={[0.38, 0.85, 8, 16]} />
          </mesh>
        </group>
      </group>
    </>
  )
}
