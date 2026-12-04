import { lazy, Suspense, type ComponentType } from "react"
import type { CinematicSceneProps, CinematicTheme } from "./types"

type Scene = ComponentType<CinematicSceneProps>
const scene = (load: () => Promise<Record<string, unknown>>, name: string) =>
  lazy(() => load().then((m) => ({ default: m[name] as Scene })))

// One chunk per scene: a guest only downloads the design they were sent.
const SCENES: Record<CinematicTheme, Scene> = {
  athangudi: scene(() => import("./ChettinadCourtyard"), "ChettinadCourtyard"),
  kanjivaram: scene(() => import("./KanjivaramCeremony"), "KanjivaramCeremony"),
  lotus: scene(() => import("./LotusMandapam"), "LotusMandapam"),
  ruby: scene(() => import("./RoyalJharokha"), "RoyalJharokha"),
  moonlit: scene(() => import("./MoonlitJasmine"), "MoonlitJasmine"),
  kolam: scene(() => import("./KolamKeepsake"), "KolamKeepsake"),
  marigold: scene(() => import("./MarigoldMandap"), "MarigoldMandap"),
  peacock: scene(() => import("./MayilMandapam"), "MayilMandapam"),
  emerald: scene(() => import("./SheeshMahal"), "SheeshMahal"),
  rangoli: scene(() => import("./UtsavRangoli"), "UtsavRangoli"),
  lamp: scene(() => import("./TempleHallway"), "TempleHallway"),
  blush: scene(() => import("./LivingEditorial"), "LivingEditorial"),
  rose: scene(() => import("./ImpossibleFrame"), "ImpossibleFrame"),
  madurai: scene(() => import("./MaduraiLight"), "MaduraiLight"),
  covenant: scene(() => import("./CovenantLight"), "CovenantLight"),
  nikah: scene(() => import("./NikahLight"), "NikahLight"),
  lens: scene(() => import("./LensLight"), "LensLight"),
  windowmaker: scene(() => import("./WindowmakerLetter"), "WindowmakerLetter"),
  aperture: scene(() => import("./ApertureFrame"), "ApertureFrame"),
  aura: scene(() => import("./vignette/Vignette"), "AuraInvite"),
  solenne: scene(() => import("./vignette/Vignette"), "SolenneInvite"),
  petalia: scene(() => import("./vignette/Vignette"), "PetaliaInvite"),
  celeste: scene(() => import("./vignette/Vignette"), "CelesteInvite"),
  thamira: scene(() => import("./vignette/Vignette"), "ThamiraInvite"),
  malligai: scene(() => import("./MalligaiFilm"), "MalligaiFilm"),
  mayil: scene(() => import("./MayilFilm"), "MayilFilm"),
  vilakku: scene(() => import("./DeepamFilm"), "DeepamFilm"),
  nilavu: scene(() => import("./NilavuFilm"), "NilavuFilm"),
  mangalyam: scene(() => import("./vignette/Vignette"), "MangalyamInvite"),
  mothiram: scene(() => import("./vignette/Vignette"), "MothiramInvite"),
  thaambulam: scene(() => import("./vignette/Vignette"), "ThaambulamInvite"),
  madal: scene(() => import("./vignette/Vignette"), "MadalInvite"),
  valayal: scene(() => import("./vignette/Vignette"), "ValayalInvite"),
  thoranam: scene(() => import("./vignette/Vignette"), "ThoranamInvite"),
  padam: scene(() => import("./vignette/Vignette"), "PadamInvite"),
  pallanguzhi: scene(() => import("./vignette/Vignette"), "PallanguzhiInvite"),
  panneer: scene(() => import("./vignette/Vignette"), "PanneerInvite"),
}

/** The 3D scene for a design (layout `cinematic`). The PNG never comes here; it uses the story card. */
export function CinematicInvite({ theme, ...props }: CinematicSceneProps & { theme: CinematicTheme }) {
  const Scene = SCENES[theme]
  const box = props.size ? { width: props.size.w, height: props.size.h } : { width: "100%", height: "100svh" }
  return (
    <Suspense fallback={<div className="bg-[#0A0807]" style={box} />}>
      <Scene {...props} />
    </Suspense>
  )
}
