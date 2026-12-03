import { useEffect, useMemo } from "react"
import { Canvas, useFrame, useThree } from "@react-three/fiber"
import * as THREE from "three"
import type { MasterClock, Quality } from "../madurai/timeline"
import { buildScene, type SceneInput } from "./scene"

/*
 * The 3D scene, loaded lazily so the words show first. One canvas, one camera, posed
 * only from story time, which the page's scroll sets. It draws only when that moves.
 * The drawing buffer follows the displayed size and
 * effective pixel ratio; if frames run truly slow it gives up supersampling, never
 * falling below the screen's own resolution, so glass edges stay clean.
 */

export interface FilmProps {
  clock: MasterClock
  input: SceneInput
  /** The letter's words, captured from the page. May arrive after the first frame. */
  ink: CanvasImageSource | null
  onReady: () => void
  onError: () => void
}

function Director({ clock, input, ink, onReady, onError }: FilmProps) {
  const gl = useThree(s => s.gl)
  const camera = useThree(s => s.camera) as THREE.PerspectiveCamera
  const invalidate = useThree(s => s.invalidate)
  const setDpr = useThree(s => s.setDpr)
  const world = useMemo(() => buildScene(gl, input), [gl, input])

  useEffect(() => {
    const off = clock.subscribe(() => invalidate())
    invalidate()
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

  useEffect(() => {
    world.setInk(ink)
    invalidate()
  }, [world, ink, invalidate])

  useEffect(() => () => world.dispose(), [world])

  const perf = useMemo(() => ({ frames: 0, time: 0, level: 0, last: 0, told: false }), [])
  useFrame(({ gl: renderer, camera: cam }) => {
    world.apply(clock.time, cam as THREE.PerspectiveCamera)
    renderer.render(world.scene, cam)
    if (!perf.told) {
      perf.told = true
      onReady()
    }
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

  void camera
  return null
}

export default function Film(props: FilmProps) {
  const q: Quality = props.input.quality
  const screen = typeof window === "undefined" ? 1 : window.devicePixelRatio
  const dpr = q === "low" ? Math.max(1, screen) : Math.min(2, Math.max(q === "high" ? 1.75 : 1.5, screen))
  return (
    <Canvas
      frameloop="demand"
      dpr={dpr}
      gl={{ antialias: true, powerPreference: "high-performance", alpha: false }}
      camera={{ fov: props.input.layout.fov, position: props.input.layout.camera, near: 0.08, far: 200 }}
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
