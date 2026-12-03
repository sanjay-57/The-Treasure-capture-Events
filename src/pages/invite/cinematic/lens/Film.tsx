import { useEffect, useMemo } from "react"
import { Canvas, useFrame, useThree } from "@react-three/fiber"
import * as THREE from "three"
import { span, type MasterClock, type Quality } from "../madurai/timeline"
import { buildLens, type LensCopy } from "./scene"
import { LENS_LANDED } from "./story"
import { createCinema, type FilmLook } from "../cinema/post"

/** A fast prime in a dark studio: deep neutral blacks, warm highlights, fine grain. */
const LENS_LOOK: FilmLook = {
  contrast: 0.32,
  saturation: 1.02,
  shadowTint: [0.95, 0.97, 1.02],
  highlightTint: [1.04, 1.0, 0.94],
  vignette: 0.6,
  grain: 0.028,
  bloom: { strength: 0.42, radius: 0.55, threshold: 2.4 },
  ao: { radius: 0.5, intensity: 0.9, thickness: 0.8 },
}

/*
 * The real-time film, loaded lazily after a guest chooses to enter, so direct readers
 * never download Three.js. One canvas renders only when the scroll moves the story.
 */

export interface FilmProps {
  clock: MasterClock
  quality: Quality
  copy: LensCopy
  onReady: () => void
  onError: () => void
}

function Director({ clock, quality, copy, onReady, onError }: FilmProps) {
  const gl = useThree(s => s.gl)
  const camera = useThree(s => s.camera) as THREE.PerspectiveCamera
  const invalidate = useThree(s => s.invalidate)
  const setDpr = useThree(s => s.setDpr)
  const size = useThree(s => s.size)
  const world = useMemo(() => buildLens(gl, quality, copy, invalidate), [gl, quality, copy, invalidate])
  const dpr = useThree(s => s.viewport.dpr)
  const cinema = useMemo(() => createCinema(gl, world.scene, camera, quality, LENS_LOOK), [gl, world, camera, quality])
  useEffect(() => () => cinema.dispose(), [cinema])
  useEffect(() => {
    cinema.setSize(size.width, size.height, dpr)
    invalidate()
  }, [cinema, size, dpr, invalidate])

  // Portrait gets a wider lens so the subject stays whole; the lens never changes during the film.
  useEffect(() => {
    camera.fov = size.width / size.height < 0.8 ? 58 : 38
    camera.updateProjectionMatrix()
    invalidate()
  }, [camera, size, invalidate])

  useEffect(() => clock.subscribe(() => invalidate()), [clock, invalidate])

  useEffect(() => {
    const canvas = gl.domElement
    const lost = (e: Event) => {
      e.preventDefault()
      onError()
    }
    canvas.addEventListener("webglcontextlost", lost)
    return () => canvas.removeEventListener("webglcontextlost", lost)
  }, [gl, onError])

  useEffect(() => () => world.dispose(), [world])

  // Compile every chapter's shaders up front, hidden objects included, so no chapter
  // stalls the first time it comes into view.
  useEffect(() => {
    let live = true
    const hidden: THREE.Object3D[] = []
    world.scene.traverse(o => {
      if (!o.visible) {
        hidden.push(o)
        o.visible = true
      }
    })
    // Upload every texture now too: the painted prints and pages are large canvases.
    const seen = new Set<THREE.Texture>()
    world.scene.traverse(o => {
      const m = (o as THREE.Mesh).material
      for (const mat of Array.isArray(m) ? m : m ? [m] : []) {
        for (const v of Object.values(mat)) if (v instanceof THREE.Texture && !seen.has(v)) seen.add(v)
        const u = (mat as THREE.ShaderMaterial).uniforms
        if (u) for (const k in u) if (u[k].value instanceof THREE.Texture) seen.add(u[k].value)
      }
    })
    for (const tex of seen) {
      try { gl.initTexture(tex) } catch { /* uploads lazily instead */ }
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

  // Inspection, for development and verification only.
  useEffect(() => {
    if (!import.meta.env.DEV) return
    const w = window as unknown as { __lensScene?: unknown }
    w.__lensScene = { scene: world.scene, camera, gl }
    return () => { delete w.__lensScene }
  }, [world, camera, gl])

  const perf = useMemo(() => ({ frames: 0, time: 0, level: 0, last: 0, told: false }), [])
  useFrame(({ camera: cam, size: s }) => {
    world.apply(clock.time, cam as THREE.PerspectiveCamera, s.width / s.height)
    // The filmic look eases away as the album page fills the screen, so the HTML invitation takes over the plain render.
    cinema.render(1 - span(clock.time, 33.8, LENS_LANDED - 0.3), Math.floor(clock.time * 24))
    if (!perf.told) {
      perf.told = true
      onReady()
    }
    // If frames run truly slow, give up the extra supersampling. The picture never drops below native.
    const now = performance.now()
    const frame = now - perf.last
    if (clock.state === "playing" && clock.time !== clock.target && perf.last && frame < 250 && !document.hidden) {
      perf.time += frame
      perf.frames++
      if (perf.frames >= 90) {
        if (perf.time / perf.frames > 45 && perf.level < 1) {
          perf.level++
          setDpr(Math.max(1, window.devicePixelRatio))
        }
        perf.frames = 0
        perf.time = 0
      }
    }
    perf.last = now
  }, 1)

  return null
}

export default function Film(props: FilmProps) {
  const screen = typeof window === "undefined" ? 1 : window.devicePixelRatio
  const dpr = props.quality === "low" ? Math.max(1, Math.min(1.5, screen)) : Math.min(2, Math.max(props.quality === "high" ? 1.5 : 1.3, screen))
  return (
    <Canvas
      frameloop="demand"
      dpr={dpr}
      shadows={props.quality !== "low" ? "soft" : false}
      gl={{ antialias: false, powerPreference: "high-performance", alpha: false }}
      camera={{ fov: 38, position: [2.7, 0.95, 5.4], near: 0.03, far: 200 }}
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
