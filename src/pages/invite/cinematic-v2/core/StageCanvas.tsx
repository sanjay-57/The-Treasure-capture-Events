import { Component, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { Canvas, useFrame, useThree } from "@react-three/fiber"
import * as THREE from "three"
import { computeResponsiveFraming, detectV2Quality } from "../responsive/framing"
import type { V2ThemeConfig } from "./types"

class WebGLBoundary extends Component<{ onError: () => void; children: ReactNode }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch() {
    this.props.onError()
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}

function StageController({
  config,
  onFirstFrame,
  onContextLost,
}: {
  config: V2ThemeConfig
  onFirstFrame?: () => void
  onContextLost: () => void
}) {
  const gl = useThree((s) => s.gl)
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera
  const scene = useThree((s) => s.scene)
  const size = useThree((s) => s.size)
  const quality = useMemo(() => detectV2Quality(), [])
  const reported = useRef(false)

  useEffect(() => {
    gl.toneMapping = THREE.ACESFilmicToneMapping
    gl.toneMappingExposure = config.lighting.toneMappingExposure
  }, [gl, config.lighting.toneMappingExposure])

  useEffect(() => {
    const framing = computeResponsiveFraming(size.width, size.height, config.camera, quality)
    camera.fov = framing.fov
    camera.updateProjectionMatrix()
  }, [camera, size.width, size.height, config.camera, quality])

  useEffect(() => {
    const canvas = gl.domElement
    const handleLost = (e: Event) => {
      e.preventDefault()
      onContextLost()
    }
    canvas.addEventListener("webglcontextlost", handleLost)
    return () => canvas.removeEventListener("webglcontextlost", handleLost)
  }, [gl, onContextLost])

  // Pre-compile scene shaders before the first visible frame to prevent t=0 stutter.
  useEffect(() => {
    try {
      gl.compile(scene, camera)
    } catch {
      /* compile warms up shaders opportunistically */
    }
  }, [gl, scene, camera, config.id])

  useFrame(() => {
    if (!reported.current) {
      reported.current = true
      onFirstFrame?.()
    }
  })

  return null
}

export interface StageCanvasProps {
  config: V2ThemeConfig
  width?: number
  height?: number
  frameloop?: "always" | "demand"
  onFirstFrame?: () => void
  onFallback?: () => void
  children: ReactNode
}

/**
 * Single shared WebGL <Canvas> host for Cinematic v2 scenes.
 * Handles ACESFilmicToneMapping, responsive FOV/DPR, shader pre-compilation,
 * and clean context-loss fallback.
 */
export function StageCanvas({
  config,
  width,
  height,
  frameloop = "always",
  onFirstFrame,
  onFallback,
  children,
}: StageCanvasProps) {
  const [lost, setLost] = useState(false)
  const quality = useMemo(() => detectV2Quality(), [])
  const initialDpr = useMemo(() => {
    const w = width ?? (typeof window !== "undefined" ? window.innerWidth : 1280)
    const h = height ?? (typeof window !== "undefined" ? window.innerHeight : 720)
    return computeResponsiveFraming(w, h, config.camera, quality).dpr
  }, [width, height, config.camera, quality])

  const handleFail = () => {
    setLost(true)
    onFallback?.()
  }

  if (lost) return null

  return (
    <WebGLBoundary onError={handleFail}>
      <Canvas
        dpr={initialDpr}
        frameloop={frameloop}
        camera={{
          fov: config.camera.fovDesktop,
          near: 0.1,
          far: 40,
          position: [...config.camera.startPos],
        }}
        gl={{
          antialias: quality !== "low",
          alpha: true,
          powerPreference: "high-performance",
        }}
        resize={{ debounce: 0, scroll: false }}
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", display: "block" }}
      >
        <StageController config={config} onFirstFrame={onFirstFrame} onContextLost={handleFail} />
        {children}
      </Canvas>
    </WebGLBoundary>
  )
}
