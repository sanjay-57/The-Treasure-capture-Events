# Cinematic v2 — Implementation Progress

**Collection:** Five 5-Second Luxury WebGL Cinematic Wedding Invitations  
**Target Stack:** React 19, TypeScript, Three.js (`0.170.0`), React Three Fiber (`9.3.0`), Custom GLSL Vertex & Fragment Shaders, Framer Motion (`motion/react` v13), GSAP (only if genuinely necessary)  
**Design Philosophy:** *Elegance. Harmony. Natural Movement. Cinematic Storytelling.*

---

## Stage Tracker

| Stage | Scope | Status | Verification |
|---|---|---|---|
| **Stage 0** | Codebase audit, `architecture-audit.md`, `cinematic-v2/` scaffold & progress tracker | **Completed** | Inspected all focus files; `tsc --noEmit` & `vitest run` baseline verified |
| **Stage 1** | Shared visual language (`designTokens.ts`, `TimelineClock.ts`, `StageCanvas.tsx`, `EditorialLightRig.tsx`, `V2CameraRig.tsx`, GLSL shaders, responsive framing, `V2ReadingSurface.tsx`, and `VisualReferenceScene.tsx` at `/cinematic-v2/reference`) | **Completed** | `tsc --noEmit`, 34 test files (363 tests), `vite build`, & headless Chrome WebGL inspection across all 5 identities (desktop + 390px mobile) |
| **Stage 2** | Theme 1: **AURA** — *Floating Silk* (`AuraSilkMesh.tsx`, `auraSilk.glsl.ts`, `AuraInvitation.tsx`, upgraded to motion-integrated scroll architecture) | **Completed** | `tsc --noEmit`, 35 test files (365 tests), `vite build`, & Chrome WebGL scroll/mobile/EN+TA inspection |
| **Stage 3** | Theme 2: **SOLENNE** — *The Golden Arch* (`solenneSun.glsl.ts`, `SolenneArchScene.tsx`, `SolenneInvitation.tsx`) | **Completed** | `tsc --noEmit`, 35 test files (365 tests), `vite build`, & Chrome WebGL scroll (`p=0.08`, `p=0.36`, `p=0.64`, `?layout=card`) |
| **Stage 4** | Theme 3: **PETALIA** — *Garden in Motion* (`PetaliaGardenScene.tsx`, `PetaliaInvitation.tsx`) | **Completed** | `tsc --noEmit`, 35 test files (365 tests), `vite build`, & Chrome WebGL desktop + mobile inspection |
| **Stage 5** | Theme 4: **CELESTE** — *The Celestial Reveal* (`celesteSky.glsl.ts`, `CelesteSkyScene.tsx`, `CelesteInvitation.tsx`) | **Completed** | `tsc --noEmit`, 35 test files (365 tests), `vite build`, & Chrome WebGL EN+TA + mobile inspection |
| **Stage 6** | Theme 5: **THAMIRA** — *The Living Heritage* (`thamiraFlame.glsl.ts`, `ThamiraHeritageScene.tsx`, `ThamiraInvitation.tsx`) | **Completed** | `tsc --noEmit`, 35 test files (365 tests), `vite build`, & Chrome WebGL EN+TA scroll inspection |
| **Signature Art Direction** | Distinct 3D craft & typography per theme (`ART_DIRECTION` plaques/reveals in `MotionIntegratedShell.tsx`; 3-veil `AuraSilkMesh`, 4-arch travertine `SolenneArchScene`, 8 articulated 5-petal blooms in `PetaliaGardenScene`, converging circular particle crown in `CelesteSkyScene`, turned bronze pillars, brass bells & jasmine garland in `ThamiraHeritageScene`) | **Completed** | `tsc --noEmit`, 36 test files (371 tests), `vite build`; Chrome CDP renders verified across all 5 themes (`p=0.46..0.70`) |

---

## Codebase Audit (Stage 0 Findings)

Inspected the existing invitation system in `The-Treasure-capture-Events/`:

- **Installed Graphics & Motion Dependencies (`package.json`):**
  - `three`: `0.170.0` (with `@types/three`: `0.170.0`)
  - `@react-three/fiber`: `9.3.0`
  - `motion`: `^13.4.6` (`motion/react` — covers UI choreography, `AnimatePresence`, `useReducedMotion`)
  - `html-to-image`: `1.11.11` (used for PNG export in `src/pages/invite/inviteImage.ts`)
  - `lenis`: `^1.3.26`
  - *Note:* `gsap` is not currently installed; `motion/react` + R3F `useFrame` + a lightweight deterministic 5-second clock should satisfy all motion needs without adding bundle weight unless a specific timeline need arises.
- **Theme Registry & Payload (`src/lib/invite.ts`):**
  - Defines `FREE_THEMES` (12) and `PREMIUM_THEMES` (21) totaling 33 themes, plus `THEME_META` (bilingual `en`/`ta` name, blurb, and swatch).
  - Compact base64url URL fragment serialization (`/i/<theme>#<payload>`) with `InviteLayout = "story" | "card" | "cinematic"` (`w.y = "3"` for `cinematic`).
  - Existing payload format and retired theme mappings must remain untouched.
- **Routing & Entry (`src/App.tsx`, `src/pages/invite/Invite.tsx`):**
  - `/i/:theme` renders `InvitePage` -> `InviteView`.
  - When `invite.layout === "cinematic"` (or a cinematic theme opens directly without `still`), `InviteView` delegates to `<CinematicInvite theme={invite.theme} ... />`.
  - `still` and `card` layouts route to `StoryInvite` or `ClassicInvite` for 1080px PNG generation via `inviteImage.ts`, and `ThemeThumb` renders picker thumbnails.
- **Builder Integration (`src/components/InviteBuilder.tsx`, `src/pages/dashboard/Invite.tsx`):**
  - Renders free and premium theme grids from `FREE_THEMES` / `PREMIUM_THEMES` + `THEME_META`.
  - Uses `isCinematicTheme` and `CINEMATIC_META` from `src/pages/invite/cinematic/types.ts`.
  - Live phone preview renders `<InviteView size={{ w: 390, h: 800 }} ... />`.
- **Existing 17 Cinematic Themes (`src/pages/invite/cinematic/`):**
  - 10 `CinematicFramework` CSS-3D themes (`athangudi`, `kanjivaram`, `lotus`, `ruby`, `moonlit`, `kolam`, `marigold`, `peacock`, `emerald`, `rangoli`).
  - 3 custom choreographed themes (`lamp`, `blush`, `rose`).
  - 4 long scroll-driven WebGL themes (`madurai`, `covenant`, `windowmaker`, `aperture`) sharing `canUseWebGL()` and `detectQuality()` from `madurai/timeline.ts`.

---

## Proposed Architecture for `cinematic-v2` (Isolated & Lightweight)

1. **Isolated Directory:**
   - Place all v2 engine primitives, shaders, and the 5 new themes under `src/pages/invite/cinematic-v2/` (leaving all 17 existing scenes in `src/pages/invite/cinematic/` untouched).
2. **Single Lazy-Loaded Chunk Per Theme & Single WebGL Context:**
   - Wire `aura`, `solenne`, `petalia`, `celeste`, `thamira` into `CINEMATIC_THEMES` / `CinematicInvite.tsx` via `React.lazy(...)` so each guest only loads the single theme they open and mounts at most one `<Canvas>` instance.
   - Dispose Three.js geometries, materials, and textures cleanly on unmount.
3. **5-Second Choreographed Intro → Seamless HTML Handoff:**
   - Deterministic 5.0s animation timeline (`0.0s → 5.0s`) with gentle ease-in-out and camera/shader settling.
   - Smooth cross-dissolve / Z-depth settle directly into the live HTML invitation (`en`/`ta` bilingual, dynamic couple names, parents' blessing, date/muhurtham, venue, map/QR, RSVP, share sheet, and replay trigger).
4. **Compatibility & Fallbacks:**
   - Full support for `useReducedMotion()`, WebGL unavailability (`canUseWebGL()` / `webglcontextlost` error boundary), builder preview (`size` prop), and PNG capture (`still: true` via `inviteImage.ts` + `themes.ts` / `story/theme.ts`).

---

## Completed Tasks

- [x] Audited existing 17 cinematic invitations, `Invite.tsx`, `InviteBuilder.tsx`, `src/pages/dashboard/Invite.tsx`, `src/lib/invite.ts`, `themes.ts`, `story/theme.ts`, `ShareSheet.tsx`, `inviteImage.ts`, `index.css`, `App.tsx`, and `package.json`.
- [x] Created isolated `src/pages/invite/cinematic-v2/` directory structure (`core/`, `shaders/`, `themes/`, `components/`, `responsive/`, `utils/`).
- [x] Created `docs/cinematic-v2/architecture-audit.md` documenting all 10 audit areas, performance/integration risks, and the staged rollout plan.
- [x] Created `docs/cinematic-v2/implementation-progress.md` to track staged implementation, modified files, tests, and unresolved issues.
- [x] Built the shared visual language for all 5 themes (`AURA`, `SOLENNE`, `PETALIA`, `CELESTE`, `THAMIRA`): lighting presets, material presets, camera movement presets, shared bilingual typography config, animation easing curves, layered backgrounds, soft radial shadows, colour palettes, 5-second transition clock, and responsive framing.
- [x] Implemented and visually inspected `VisualReferenceScene.tsx` at `/cinematic-v2/reference` across all 5 identities, desktop + 390px mobile viewports, and 3D-to-HTML 5-second handoff.
- [x] Built **AURA — Floating Silk** (`auraSilk.glsl.ts`, `AuraSilkMesh.tsx`, `AuraInvitation.tsx`) and upgraded it with dual-layered silk drapes into the motion-integrated scroll architecture.
- [x] Upgraded `ScrollClock.ts` & `EditorialLightRig.tsx` into a deterministic 5-phase `0–10s` scroll timeline (`establishment` `0–2s`, `transformation` `2–4s`, `couple` `4–6s`, `event` `6–8s`, `landing` `8–10s`) with smooth reversible scrubbing, typographic clip/tracking reveals, dynamic light evolution, dedicated mobile portrait composition (`340svh`), and continuous Band 2 RSVP/Map/Itinerary scrolling (`V2PostScrollDetails.tsx`).
- [x] Built `ScrollClock.ts`, `ScrollClock.test.ts`, `ScrollCameraRig.tsx`, `ThemeOrnaments.tsx`, and `MotionIntegratedShell.tsx` preserving EN/தமிழ் bilingual support, optional 8s Auto-glide, chapter pills (`useLenis().scrollTo`), Venue/Map/QR/Calendar/RSVP/Wishes/Share modals, reduced-motion, WebGL fallback, PNG export (`still`), and `InviteBuilder` (`size`).
- [x] Built **SOLENNE — The Golden Arch** (`solenneSun.glsl.ts`, `SolenneArchScene.tsx`, `SolenneInvitation.tsx`), **PETALIA — Garden in Motion** (`PetaliaGardenScene.tsx`, `PetaliaInvitation.tsx`), **CELESTE — The Celestial Reveal** (`celesteSky.glsl.ts`, `CelesteSkyScene.tsx`, `CelesteInvitation.tsx`), and **THAMIRA — The Living Heritage** (`thamiraFlame.glsl.ts`, `ThamiraHeritageScene.tsx`, `ThamiraInvitation.tsx`).
- [x] Registered all 5 v2 themes (`aura`, `solenne`, `petalia`, `celeste`, `thamira`) in `src/lib/invite.ts`, `src/pages/invite/themes.ts`, `src/pages/invite/cinematic/types.ts`, and `src/pages/invite/cinematic/CinematicInvite.tsx`, and inspected headless Chrome WebGL renders across scroll chapters, languages (`en` & `ta`), mobile viewports, and static card fallback.

---

## Modified Files

- `docs/cinematic-v2/architecture-audit.md` *(created)*
- `docs/cinematic-v2/motion-architecture-redesign.md` *(created)*
- `docs/cinematic-v2/implementation-progress.md` *(created & updated)*
- `src/App.tsx` *(added lazy `/cinematic-v2/reference` route)*
- `src/lib/invite.ts` *(registered `aura`, `solenne`, `petalia`, `celeste`, `thamira` in `PREMIUM_THEMES` and `THEME_META`)*
- `src/pages/invite/themes.ts` *(added `DESIGNS` entries for all 5 v2 themes)*
- `src/pages/invite/Invite.tsx` *(enabled `3D` badge in `ThemeThumb` for all `isCinematicTheme` themes)*
- `src/pages/invite/cinematic/types.ts` *(registered all 5 v2 themes in `CINEMATIC_THEMES` and `CINEMATIC_META`)*
- `src/pages/invite/cinematic/CinematicInvite.tsx` *(added lazy chunk mappings for all 5 v2 themes)*
- `src/pages/invite/cinematic-v2/README.md` *(created)*
- `src/pages/invite/cinematic-v2/core/{types.ts,TimelineClock.ts,TimelineClock.test.ts,ScrollClock.ts,ScrollClock.test.ts,designTokens.ts,StageCanvas.tsx,EditorialLightRig.tsx,V2CameraRig.tsx,ScrollCameraRig.tsx}` *(created)*
- `src/pages/invite/cinematic-v2/shaders/{noise.glsl.ts,lighting.glsl.ts,reference.glsl.ts}` *(created)*
- `src/pages/invite/cinematic-v2/responsive/framing.ts` *(created)*
- `src/pages/invite/cinematic-v2/utils/{dispose.ts,easings.ts}` *(created)*
- `src/pages/invite/cinematic-v2/components/{V2Chrome.tsx,V2ReadingSurface.tsx,VisualReferenceScene.tsx,ThemeOrnaments.tsx,MotionIntegratedShell.tsx}` *(created)*
- `src/pages/invite/cinematic-v2/themes/aura/{auraSilk.glsl.ts,AuraSilkMesh.tsx,AuraInvitation.tsx}` *(created)*
- `src/pages/invite/cinematic-v2/themes/solenne/{solenneSun.glsl.ts,SolenneArchScene.tsx,SolenneInvitation.tsx}` *(created)*
- `src/pages/invite/cinematic-v2/themes/petalia/{PetaliaGardenScene.tsx,PetaliaInvitation.tsx}` *(created)*
- `src/pages/invite/cinematic-v2/themes/celeste/{celesteSky.glsl.ts,CelesteSkyScene.tsx,CelesteInvitation.tsx}` *(created)*
- `src/pages/invite/cinematic-v2/themes/thamira/{thamiraFlame.glsl.ts,ThamiraHeritageScene.tsx,ThamiraInvitation.tsx}` *(created)*

---

## Tests & Verification

- `npm run typecheck` (`tsc --noEmit -p .`): **Passed**
- `npm run test` (`vitest run`): **35 test files, 365 tests passed** (includes `ScrollClock.test.ts`, `TimelineClock.test.ts`, and `invite.test.ts`)
- `npm run build` (`vite build`): **Passed** (isolated lazy chunks: `PetaliaInvitation` 3.33 kB, `SolenneInvitation` 4.58 kB, `ThamiraInvitation` 4.63 kB, `CelesteInvitation` 5.02 kB, `AuraInvitation` 9.99 kB, shared `ScrollCameraRig` 33.56 kB)
- Browser visual inspection in headless Chrome (ANGLE/SwiftShader WebGL across `/i/aura`, `/i/solenne`, `/i/petalia`, `/i/celeste`, `/i/thamira` at scroll chapters `p=0.05/0.08`, `p=0.36`, `p=0.64`, `p=0.95`, `?lang=en`, `?lang=ta`, mobile portrait `500x860`, and `?layout=card`): Resolved petal bottom-edge shading artifacts (`ShapeGeometry` + emissive bounce), grounded sandstone arch columns, restored calibrated midnight sapphire tone-mapped shader colors in Celeste, anchored Thamira's brass arch flush to column capitals, and removed the clipped backdrop-blur box around couple names.

---

## Unresolved Issues & Observations

1. **Headless Chrome Window Chrome Offset:** Under Windows `--headless=new --window-size=1280,820`, initial `<Canvas>` measurement (`useMeasure`) reports `1262x724` (excluding OS chrome) on first frame while `--screenshot` snapshots a `1280x820` bitmap; full-bleed `fixed inset-0` stage wrapper ensures normal browsers fill `100vw x 100dvh` cleanly.
2. **Chunk Size / Three.js Isolation:** Preserved per-theme lazy splitting via `CinematicInvite.tsx` so opening one theme never downloads the other four theme scenes.
