import { useEffect, useMemo } from "react"
import { Canvas, useFrame, useThree } from "@react-three/fiber"
import * as THREE from "three"
import { span, type MasterClock, type Quality } from "../madurai/timeline"
import { buildCovenant, type CovenantCopy } from "./scene"
import { COVENANT_LANDED } from "./story"
import { createCinema, type FilmLook } from "../cinema/post"

/** Soft English morning: gentle contrast, creamy highlights, faintly cool shade, a glow on glass and lilies. */
const COVENANT_LOOK: FilmLook = {
  contrast: 0.32,
  saturation: 1.05,
  shadowTint: [0.95, 0.97, 1.04],
  highlightTint: [1.03, 1.01, 0.95],
  vignette: 0.48,
  grain: 0.026,
  bloom: { strength: 0.26, radius: 0.4, threshold: 2.3 },
  ao: { radius: 0.9, intensity: 1, thickness: 1.2 },
}

/*
 * The real-time film, loaded lazily after a guest chooses to enter, so direct readers
 * never download Three.js. One canvas renders only when the scroll moves the story.
 */

export interface FilmProps {
  clock: MasterClock
  quality: Quality
  copy: CovenantCopy
  onReady: () => void
  onError: () => void
}

function Director({ clock, quality, copy, onReady, onError }: FilmProps) {
  const gl = useThree(s => s.gl)
  const camera = useThree(s => s.camera) as THREE.PerspectiveCamera
  const invalidate = useThree(s => s.invalidate)
  const setDpr = useThree(s => s.setDpr)
  const size = useThree(s => s.size)
  const world = useMemo(() => buildCovenant(gl, quality, copy, invalidate), [gl, quality, copy, invalidate])
  const dpr = useThree(s => s.viewport.dpr)
  const cinema = useMemo(() => createCinema(gl, world.scene, camera, quality, COVENANT_LOOK), [gl, world, camera, quality])
  useEffect(() => () => cinema.dispose(), [cinema])
  useEffect(() => {
    cinema.setSize(size.width, size.height, dpr)
    invalidate()
  }, [cinema, size, dpr, invalidate])

  // Portrait gets a wider lens so the chapel's silhouette stays whole; the lens never changes during the journey.
  useEffect(() => {
    camera.fov = size.width / size.height < 0.8 ? 62 : 38
    camera.updateProjectionMatrix()
    invalidate()
  }, [camera, size, invalidate])

  useEffect(() => {
    const off = clock.subscribe(() => invalidate())
    return () => {
      off()
    }
  }, [clock, invalidate])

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

  const perf = useMemo(() => ({ frames: 0, time: 0, level: 0, last: 0, told: false }), [])
  useFrame(({ camera: cam, size: s }) => {
    world.apply(clock.time, cam as THREE.PerspectiveCamera, s.width / s.height)
    // The filmic look eases away as the folio fills the screen, so the HTML invitation takes over the plain render.
    cinema.render(1 - span(clock.time, 20.4, COVENANT_LANDED), Math.floor(clock.time * 24))
    if (!perf.told) {
      perf.told = true
      onReady()
    }
    // If frames run truly slow, give up the extra supersampling. The picture never drops below native.
    const now = performance.now()
    // Only continuous, visible movement counts: a stalled or background frame says nothing about the GPU.
    const frame = now - perf.last
    if (clock.state === "playing" && clock.time !== clock.target && perf.last && frame < 250 && !document.hidden) {
      perf.time += frame
      perf.frames++
      if (perf.frames >= 90) {
        if (perf.time / perf.frames > 45 && perf.level < 1) {
          perf.level++
          // Never below the screen's own resolution: below that, everything would look soft and pixelated.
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
  // Rendering above the screen's own density is what keeps fine lines and petals clean.
  const screen = typeof window === "undefined" ? 1 : window.devicePixelRatio
  const dpr = props.quality === "low" ? Math.max(1, screen) : Math.min(2, Math.max(props.quality === "high" ? 1.75 : 1.5, screen))
  return (
    <Canvas
      frameloop="demand"
      dpr={dpr}
      shadows={props.quality !== "low" ? "percentage" : false}
      // Antialiasing happens in the film pipeline's multisampled buffer instead.
      gl={{ antialias: false, powerPreference: "high-performance", alpha: false }}
      camera={{ fov: 38, position: [0, 2, 28], near: 0.05, far: 900 }}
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
