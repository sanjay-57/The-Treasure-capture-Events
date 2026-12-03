import { useEffect, useMemo } from "react"
import { Canvas, useFrame, useThree } from "@react-three/fiber"
import * as THREE from "three"
import type { Quality } from "../madurai/timeline"
import { createCinema, type FilmLook } from "../cinema/post"
import type { Builder, WorldCopy } from "./kit"
import type { Progress } from "./progress"

/*
 * The one canvas behind a short invitation. Loaded lazily, so a guest who never sees
 * the film never downloads Three.js. It draws only when the progress store says so:
 * while the film plays, while the stage is on screen for its idle shimmer, and on resize.
 */

export interface StageProps {
  build: Builder
  progress: Progress
  quality: Quality
  look: FilmLook
  copy: WorldCopy
  /** Field of view for landscape and for portrait screens. */
  fov: [number, number]
  onReady: () => void
  onError: () => void
}

function Director({ build, progress, quality, look, copy, fov, onReady, onError }: StageProps) {
  const gl = useThree(s => s.gl)
  const camera = useThree(s => s.camera) as THREE.PerspectiveCamera
  const invalidate = useThree(s => s.invalidate)
  const size = useThree(s => s.size)
  const dpr = useThree(s => s.viewport.dpr)
  const world = useMemo(() => build(gl, quality, copy), [build, gl, quality, copy])
  const cinema = useMemo(() => createCinema(gl, world.scene, camera, quality, look), [gl, world, camera, quality, look])

  useEffect(() => () => cinema.dispose(), [cinema])
  useEffect(() => () => world.dispose(), [world])
  useEffect(() => {
    cinema.setSize(size.width, size.height, dpr)
    camera.fov = size.width / size.height < 0.8 ? fov[1] : fov[0]
    camera.updateProjectionMatrix()
    invalidate()
  }, [cinema, size, dpr, camera, fov, invalidate])
  useEffect(() => progress.subscribe(() => invalidate()), [progress, invalidate])

  useEffect(() => {
    const lost = (e: Event) => {
      e.preventDefault()
      onError()
    }
    gl.domElement.addEventListener("webglcontextlost", lost)
    return () => gl.domElement.removeEventListener("webglcontextlost", lost)
  }, [gl, onError])

  // Compile every shader and upload every texture up front, hidden objects included,
  // so nothing stalls the first time it comes into view.
  useEffect(() => {
    let live = true
    const hidden: THREE.Object3D[] = []
    const textures = new Set<THREE.Texture>()
    world.scene.traverse(o => {
      if (!o.visible) {
        hidden.push(o)
        o.visible = true
      }
      const m = (o as THREE.Mesh).material
      for (const mat of Array.isArray(m) ? m : m ? [m] : []) {
        for (const v of Object.values(mat)) if (v instanceof THREE.Texture) textures.add(v)
      }
    })
    for (const t of textures) {
      try { gl.initTexture(t) } catch { /* uploads on first use instead */ }
    }
    const restore = () => {
      for (const o of hidden) o.visible = false
      if (live) invalidate()
    }
    try {
      gl.compileAsync(world.scene, camera).then(restore, restore)
    } catch {
      restore()
    }
    return () => { live = false }
  }, [gl, world, camera, invalidate])

  // Inspection, for development only.
  useEffect(() => {
    if (!import.meta.env.DEV) return
    const w = window as unknown as { __vignetteScene?: unknown }
    w.__vignetteScene = { scene: world.scene, camera, gl, world, cinema }
    return () => { delete w.__vignetteScene }
  }, [world, camera, gl, cinema])

  const told = useMemo(() => ({ done: false }), [])
  useFrame(({ size: s }) => {
    world.apply(progress.value, camera, s.width / s.height, performance.now() / 1000)
    cinema.render(1, Math.floor(performance.now() / 42))
    if (!told.done) {
      told.done = true
      onReady()
    }
  }, 1)
  return null
}

export default function Stage(props: StageProps) {
  const screen = typeof window === "undefined" ? 1 : window.devicePixelRatio
  const dpr = props.quality === "low" ? Math.min(1.5, screen) : Math.min(2, Math.max(props.quality === "high" ? 1.5 : 1.25, screen))
  return (
    <Canvas
      frameloop="demand"
      dpr={dpr}
      shadows={props.quality !== "low" ? "soft" : false}
      gl={{ antialias: false, powerPreference: "high-performance", alpha: false }}
      camera={{ fov: props.fov[0], position: [0, 1, 4], near: 0.02, far: 80 }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.NeutralToneMapping
        gl.toneMappingExposure = 1
      }}
      style={{ position: "absolute", inset: 0 }}
      aria-hidden="true"
    >
      <Director {...props} />
    </Canvas>
  )
}
