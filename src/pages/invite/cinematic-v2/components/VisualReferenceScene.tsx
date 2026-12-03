import { useEffect, useMemo, useRef, useState } from "react"
import { useFrame } from "@react-three/fiber"
import { useReducedMotion } from "motion/react"
import * as THREE from "three"
import { Icon } from "../../../../components/Icon"
import { LangToggle } from "../../../../components/layout/Nav"
import { useLang } from "../../../../lib/i18n"
import type { Invite } from "../../../../lib/invite"
import { ensureFonts } from "../../themes"
import { V2_THEMES, V2_THEME_ORDER } from "../core/designTokens"
import { EditorialLightRig } from "../core/EditorialLightRig"
import { StageCanvas } from "../core/StageCanvas"
import { TimelineClock, type ClockSnapshot } from "../core/TimelineClock"
import type { V2ThemeConfig, V2ThemeId } from "../core/types"
import { V2CameraRig } from "../core/V2CameraRig"
import { REFERENCE_VEIL_FRAGMENT, REFERENCE_VEIL_VERTEX } from "../shaders/reference.glsl"
import { disposeObject3D } from "../utils/dispose"
import { CURVES, smoothstep } from "../utils/easings"
import { V2ReadingSurface } from "./V2ReadingSurface"

const REFERENCE_SAMPLE: Invite = {
  en: ["Meera", "Arjun"],
  ta: ["மீரா", "அர்ஜுன்"],
  parents: {
    en: "With the blessings of the Sundaram & Raghavan families",
    ta: "சுந்தரம் & ராகவன் குடும்பத்தினரின் ஆசியுடன்",
  },
  date: "2027-02-14",
  time: "06:30",
  venue: "Sri Meenakshi Mahal",
  address: "Madurai Main, Madurai 625001",
  lat: 9.9195,
  lng: 78.1193,
  phone: "9876543210",
  theme: "lantern",
  tradition: "hindu",
}

const SHADOW_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

const SHADOW_FRAG = /* glsl */ `
uniform vec3 uColor;
uniform float uOpacity;
varying vec2 vUv;
void main() {
  float d = length((vUv - 0.5) * 2.0);
  float alpha = (1.0 - smoothstep(0.0, 1.0, d)) * uOpacity;
  gl_FragColor = vec4(uColor, alpha);
}
`

/**
 * Minimal, restrained 3D reference centerpiece:
 * one sculpted veil plane + one fine metallic horizon arc + soft grounded shadow.
 * Demonstrates lighting, material sheen, camera drift, negative space, and 5s handoff
 * across all 5 visual identities without decorative clutter or excessive bloom.
 */
function ReferenceCenterpiece({
  config,
  clock,
}: {
  config: V2ThemeConfig
  clock: TimelineClock
}) {
  const groupRef = useRef<THREE.Group>(null)
  const veilMatRef = useRef<THREE.ShaderMaterial>(null)
  const ringRef = useRef<THREE.Mesh>(null)

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uProgress: { value: 0 },
      uDrapeAmp: { value: config.material.drapeAmplitude },
      uPrimary: { value: new THREE.Color(config.palette.scene.primary) },
      uSecondary: { value: new THREE.Color(config.palette.scene.secondary) },
      uRimColor: { value: new THREE.Color(config.palette.scene.rim) },
      uKeyDir: { value: new THREE.Vector3(...config.lighting.key.position).normalize() },
      uOpacity: { value: config.material.opacity },
      uFresnelPower: { value: config.material.fresnelPower },
      uFresnelIntensity: { value: config.material.fresnelIntensity },
      uGrain: { value: config.material.grainStrength },
      uFade: { value: 1 },
    }),
    [config],
  )

  const shadowUniforms = useMemo(
    () => ({
      uColor: { value: new THREE.Color(config.shadows.groundColor) },
      uOpacity: { value: config.shadows.groundOpacity * 0.5 },
    }),
    [config.shadows.groundColor, config.shadows.groundOpacity],
  )

  useEffect(() => {
    const group = groupRef.current
    return () => disposeObject3D(group)
  }, [config.id])

  useFrame((state) => {
    const t = clock.time
    const progress = CURVES[config.easing.cameraCurve](clock.progress)
    // Gentle fade-back during the final handoff so typography stays crisp and primary.
    const settleVeil = 1 - smoothstep(t, config.transition.handoffStart, config.transition.handoffEnd) * 0.48

    if (veilMatRef.current) {
      veilMatRef.current.uniforms.uTime.value = state.clock.elapsedTime
      veilMatRef.current.uniforms.uProgress.value = progress
      veilMatRef.current.uniforms.uFade.value = settleVeil
    }

    if (ringRef.current) {
      ringRef.current.rotation.z = progress * 0.18
      ringRef.current.scale.setScalar(0.92 + progress * 0.08)
    }
  })

  return (
    <group ref={groupRef}>
      {/* Sculpted editorial veil / material reference plane */}
      <mesh position={[0, 0.05, -0.35]} rotation={[-0.08, 0.04, 0]}>
        <planeGeometry args={[3.4, 4.4, 48, 48]} />
        <shaderMaterial
          ref={veilMatRef}
          vertexShader={REFERENCE_VEIL_VERTEX}
          fragmentShader={REFERENCE_VEIL_FRAGMENT}
          uniforms={uniforms}
          transparent
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Restrained architectural metallic ring framing negative space */}
      <mesh ref={ringRef} position={[0, 0.08, -0.05]}>
        <torusGeometry args={[1.18, 0.009, 16, 128]} />
        <meshStandardMaterial
          color={config.palette.metallic}
          roughness={config.material.roughness}
          metalness={Math.min(0.48, config.material.metalness + 0.18)}
          transparent
          opacity={0.76}
        />
      </mesh>

      {/* Soft radial grounded shadow plane */}
      <mesh position={[0, -1.35, -0.25]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[3.2, 3.2]} />
        <shaderMaterial
          vertexShader={SHADOW_VERT}
          fragmentShader={SHADOW_FRAG}
          uniforms={shadowUniforms}
          transparent
          depthWrite={false}
        />
      </mesh>
    </group>
  )
}

/**
 * Interactive Visual Reference Scene for inspecting the shared visual language
 * and all five Cinematic v2 identities before building individual themes.
 */
export default function VisualReferenceScene() {
  const lang = useLang()
  const prefersReduced = !!useReducedMotion()
  const initialParams = useMemo(() => {
    if (typeof window === "undefined") return { theme: "aura" as V2ThemeId, seek: null as number | null }
    const sp = new URLSearchParams(window.location.search)
    const rawTheme = sp.get("theme") as V2ThemeId | null
    const theme = rawTheme && V2_THEME_ORDER.includes(rawTheme) ? rawTheme : ("aura" as V2ThemeId)
    const rawT = sp.get("t")
    const seek = rawT !== null && Number.isFinite(Number(rawT)) ? Number(rawT) : null
    const mobile = sp.get("mobile") === "1"
    return { theme, seek, mobile }
  }, [])
  const [activeId, setActiveId] = useState<V2ThemeId>(initialParams.theme)
  const [pendingSeek, setPendingSeek] = useState<number | null>(initialParams.seek)
  const [viewportMode, setViewportMode] = useState<"full" | "mobile">(initialParams.mobile ? "mobile" : "full")
  const [canvasReady, setCanvasReady] = useState(false)

  const config = V2_THEMES[activeId]
  const clock = useMemo(() => new TimelineClock(config.transition), [config.transition])
  const [snap, setSnap] = useState<ClockSnapshot>(() => clock.snapshot())

  useEffect(() => {
    void ensureFonts(["Cormorant Garamond", "Noto Serif Tamil", "Hind Madurai", "Inter"])
  }, [])

  useEffect(() => {
    const unsub = clock.subscribe(setSnap)
    if (prefersReduced) {
      clock.skip()
    } else if (pendingSeek !== null) {
      clock.seek(pendingSeek)
    } else {
      clock.replay()
    }
    return () => {
      unsub()
      clock.dispose()
    }
  }, [clock, activeId, prefersReduced, pendingSeek])

  const handoffProgress = prefersReduced ? 1 : snap.handoff
  const introTitleOpacity = prefersReduced
    ? 0
    : (1 - smoothstep(snap.time, config.transition.handoffStart - 0.35, config.transition.handoffStart + 0.3)) *
      smoothstep(snap.time, 0.15, 0.85)

  return (
    <div
      className="relative min-h-[100svh] w-full overflow-hidden transition-colors duration-700"
      style={{
        background: config.background.cssGradient,
        color: config.palette.ink,
      }}
    >
      {/* Top Studio Reference Switcher */}
      <header className="fixed inset-x-0 top-0 z-40 flex flex-wrap items-center justify-between gap-2 px-4 pt-3 pb-2">
        <div className="flex flex-wrap items-center gap-1 rounded-2xl border border-black/10 bg-white/85 p-1 backdrop-blur-md sm:rounded-full">
          {V2_THEME_ORDER.map((id) => {
            const item = V2_THEMES[id]
            const active = id === activeId
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setPendingSeek(null)
                  setCanvasReady(false)
                  setActiveId(id)
                }}
                className="flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-[11.5px] font-semibold tracking-wider transition"
                style={
                  active
                    ? { background: item.palette.accent, color: item.palette.onAccent }
                    : { color: "#231F1D" }
                }
              >
                <span
                  className="h-2.5 w-2.5 rounded-full border border-black/15"
                  style={{ background: item.palette.ground }}
                />
                <span>{item.name.en}</span>
              </button>
            )
          })}
        </div>

        <div className="flex max-w-full flex-wrap items-center gap-1 rounded-2xl border border-black/10 bg-white/85 p-1 text-[#231F1D] backdrop-blur-md sm:rounded-full">
          <button
            type="button"
            onClick={() => {
              setPendingSeek(null)
              clock.replay()
            }}
            className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full px-3 py-1 text-[11.5px] font-medium whitespace-nowrap hover:bg-black/5"
          >
            <Icon name="clock" size={13} />
            <span>Replay 5s</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setPendingSeek(null)
              clock.skip()
            }}
            className="shrink-0 cursor-pointer rounded-full px-3 py-1 text-[11.5px] font-medium whitespace-nowrap hover:bg-black/5"
          >
            Skip
          </button>
          <button
            type="button"
            onClick={() => setViewportMode((m) => (m === "full" ? "mobile" : "full"))}
            className="shrink-0 cursor-pointer rounded-full px-3 py-1 text-[11.5px] font-medium whitespace-nowrap hover:bg-black/5"
          >
            {viewportMode === "full" ? "Mobile 390px" : "Desktop Full"}
          </button>
          <span className="shrink-0 px-2 font-mono text-[11px] tabular-nums opacity-70">
            {snap.time.toFixed(1)}s / 5.0s · {snap.phase}
          </span>
          <LangToggle />
        </div>
      </header>

      {/* Main Preview Stage (Desktop Full or Simulated 390x800 Mobile Frame) */}
      <main className="flex min-h-[100svh] items-center justify-center pt-24 pb-6 sm:pt-14">
        <div
          className={
            viewportMode === "mobile"
              ? "relative h-[780px] w-[390px] overflow-hidden rounded-[36px] border-[6px] border-[#181615] shadow-2xl"
              : "relative h-[calc(100svh-5rem)] w-full"
          }
          style={{ background: config.background.cssGradient }}
        >
          {/* Radial atmosphere wash */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{ background: config.background.atmosphereRadial }}
          />

          {/* Shared WebGL Stage */}
          <div
            className="absolute inset-0 transition-opacity duration-500"
            style={{ opacity: canvasReady ? 1 : 0 }}
          >
            <StageCanvas
              key={config.id}
              config={config}
              width={viewportMode === "mobile" ? 390 : undefined}
              height={viewportMode === "mobile" ? 780 : undefined}
              frameloop={snap.settled ? "demand" : "always"}
              onFirstFrame={() => setCanvasReady(true)}
            >
              <EditorialLightRig lighting={config.lighting} />
              <V2CameraRig clock={clock} cameraConfig={config.camera} easing={config.easing} />
              <ReferenceCenterpiece config={config} clock={clock} />
            </StageCanvas>
          </div>

          {/* Subtle vignette */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background: `radial-gradient(circle at 50% 50%, transparent 56%, rgba(0,0,0,${config.background.vignetteOpacity}) 100%)`,
            }}
          />

          {/* Intro Title Overlay (0.2s -> 3.6s) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center px-6 text-center"
            style={{ opacity: introTitleOpacity }}
          >
            <p
              className="text-[11px] font-medium uppercase"
              style={{
                color: config.palette.accent,
                letterSpacing: lang === "ta" ? "0" : config.typography.eyebrowTracking,
              }}
            >
              {config.name[lang]} · {config.subtitle[lang]}
            </p>
            <p
              className="mt-2 text-[32px] leading-tight sm:text-[42px]"
              style={{
                fontFamily: lang === "ta" ? config.typography.displayTa : config.typography.displayEn,
                fontStyle: lang === "ta" ? "normal" : config.typography.nameItalic ? "italic" : "normal",
                color: config.palette.ink,
                textShadow: config.shadows.textHalo,
              }}
            >
              {REFERENCE_SAMPLE[lang][0]} &amp; {REFERENCE_SAMPLE[lang][1]}
            </p>
          </div>

          {/* Seamless 5s HTML Invitation Handoff */}
          <div className="relative z-20 flex h-full w-full items-center justify-center overflow-y-auto px-4 py-8">
            <V2ReadingSurface
              config={config}
              invite={REFERENCE_SAMPLE}
              lang={lang}
              handoffProgress={handoffProgress}
              reducedMotion={prefersReduced}
            />
          </div>

          {/* Minimal 5s progress hairline */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 z-30 h-[2px]">
            <div
              className="h-full origin-left transition-transform duration-75"
              style={{
                background: config.palette.accent,
                transform: `scaleX(${snap.progress})`,
                opacity: snap.settled ? 0 : 0.75,
              }}
            />
          </div>
        </div>
      </main>
    </div>
  )
}
