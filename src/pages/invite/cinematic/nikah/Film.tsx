import { useEffect, useMemo } from "react"
import { Canvas, useFrame, useThree } from "@react-three/fiber"
import * as THREE from "three"
import { span, type MasterClock, type Quality } from "../madurai/timeline"
import { buildNikah, type NikahCopy } from "./scene"
import { NIKAH_LANDED } from "./story"
import { createCinema, type FilmLook } from "../cinema/post"

/** Golden hour on a long lens: warm highlights, teal-cool shade, lantern light that blooms. */
const NIKAH_LOOK: FilmLook = {
  contrast: 0.36,
  saturation: 1.08,
  shadowTint: [0.92, 0.97, 1.03],
  highlightTint: [1.05, 1.0, 0.92],
  vignette: 0.55,
  grain: 0.024,
  bloom: { strength: 0.34, radius: 0.5, threshold: 2.6 },
  ao: { radius: 1.1, intensity: 1, thickness: 1.4 },
}

/*
 * The real-time film, loaded lazily after a guest chooses to enter, so direct readers
 * never download Three.js. One canvas renders only when the scroll moves the story.
 */

export interface FilmProps {
  clock: MasterClock
  quality: Quality
  copy: NikahCopy
  onReady: () => void
  onError: () => void
}

function Director({ clock, quality, copy, onReady, onError }: FilmProps) {
  const gl = useThree(s => s.gl)
  const camera = useThree(s => s.camera) as THREE.PerspectiveCamera
  const invalidate = useThree(s => s.invalidate)
  const setDpr = useThree(s => s.setDpr)
  const size = useThree(s => s.size)
  const world = useMemo(() => buildNikah(gl, quality, copy, invalidate), [gl, quality, copy, invalidate])
  const dpr = useThree(s => s.viewport.dpr)
  const cinema = useMemo(() => createCinema(gl, world.scene, camera, quality, NIKAH_LOOK), [gl, world, camera, quality])
  useEffect(() => () => cinema.dispose(), [cinema])
  useEffect(() => {
    cinema.setSize(size.width, size.height, dpr)
    invalidate()
  }, [cinema, size, dpr, invalidate])

  // Portrait gets a wider lens so the dome and gateway stay whole; the lens never changes during the journey.
  useEffect(() => {
    camera.fov = size.width / size.height < 0.8 ? 62 : 40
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

  const perf = useMemo(() => ({ frames: 0, time: 0, level: 0, last: 0, told: false }), [])
  useFrame(({ camera: cam, size: s }) => {
    world.apply(clock.time, cam as THREE.PerspectiveCamera, s.width / s.height)
    // The filmic look eases away as the folio fills the screen, so the HTML invitation takes over the plain render.
    cinema.render(1 - span(clock.time, 20.4, NIKAH_LANDED), Math.floor(clock.time * 24))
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
  const dpr = props.quality === "low" ? Math.max(1, screen) : Math.min(2, Math.max(props.quality === "high" ? 1.6 : 1.4, screen))
  return (
    <Canvas
      frameloop="demand"
      dpr={dpr}
      // Soft-edged sun shadows: the lattice screens throw patterned light, not hard stencils.
      shadows={props.quality !== "low" ? "soft" : false}
      gl={{ antialias: false, powerPreference: "high-performance", alpha: false }}
      camera={{ fov: 40, position: [0, 2, 32], near: 0.05, far: 1000 }}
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
