# Cinematic v2 — Architecture Audit & Implementation Plan

**Project:** The Treasure Capture Events  
**Scope:** Full architectural audit of the existing invitation subsystem and isolated design for the 5-second WebGL + GLSL invitation collection (`aura`, `solenne`, `petalia`, `celeste`, `thamira`).

---

## 1. Current Invitation Architecture

The invitation experience lives under `src/pages/invite/`, backed by pure domain logic in `src/lib/invite.ts`, builder UI in `src/components/InviteBuilder.tsx`, and export utilities in `src/pages/invite/inviteImage.ts`.

### Route & Render Flow
```text
/i/:theme#<base64url-payload>
  └─ App.tsx (lazy InvitePage)
       └─ src/pages/invite/Invite.tsx -> InvitePage
            ├─ Decodes hash payload via decodeInvite() (or falls back to SAMPLE)
            ├─ Builds <ShareSheet /> with palette from themeStyle() / sheetStyle()
            └─ InviteView(invite, lang, sample, size, still, art, share, onReady)
                 ├─ [cinematic & !still] ──▶ CinematicInvite (src/pages/invite/cinematic/CinematicInvite.tsx)
                 │     ├─ 10 CSS-3D scenes via CinematicFramework.tsx
                 │     ├─ 3 custom Motion/CSS-3D scenes (TempleHallway, LivingEditorial, ImpossibleFrame)
                 │     └─ 4 scroll-driven WebGL films (MaduraiLight, CovenantLight, WindowmakerLetter, ApertureFrame)
                 ├─ [story or (!card & !cinematic)] ──▶ StoryInvite (src/pages/invite/story/StoryInvite.tsx)
                 └─ [classic card or classic still] ──▶ ClassicInvite (src/pages/invite/Invite.tsx)
```

---

## 2. Dynamic Invitation Payloads (`src/lib/invite.ts`)

Invitations carry all dynamic couple & event data client-side in the URL fragment (`/i/<theme>#<payload>`), keeping links shareable without server state:

- **Domain Model (`Invite`):**
  - `en: [string, string]` & `ta: [string, string]` — Bride & Groom names in English and Tamil.
  - `parents?: { en: string; ta: string }` — Bilingual parents' blessing line.
  - `date: string` & `time: string` — ISO date (`YYYY-MM-DD`) and 24h Muhurtham time (IST `+05:30`).
  - `venue: string`, `address?: string`, `lat?: number`, `lng?: number`.
  - `phone?: string` — WhatsApp RSVP number.
  - `theme: InviteTheme` — Theme identifier.
  - `caricature?: string` — Hosted HTTPS image URL only (local `data:` URLs stay in `localStorage` and are passed via `art` prop in preview/PNG).
  - `events?: InviteEvent[]` — Up to 6 wedding functions (`name`, `date`, `time`, `venue?`).
  - `tradition?: "hindu" | "muslim" | "christian" | "none"` — Top invocation symbol/verse.
  - `layout?: "story" | "card" | "cinematic"` — Encoded as `y: "c"` (`card`) or `y: "3"` (`cinematic`), omitted for `story`.
  - `story?: string` — Optional couple story (up to 280 chars).
- **Wire Serialization (`Wire`):**
  - Uses 1-letter keys (`e`, `t`, `p`, `d`, `h`, `v`, `a`, `l`, `w`, `m`, `c`, `x`, `r`, `y`, `s`) serialized to UTF-8 JSON and URL-safe base64url (`toB64Url` / `fromB64Url`), keeping typical URLs under `400` characters (`src/lib/invite.test.ts`).
- **Sample Fallback (`Invite.tsx`):**
  - When no `#payload` is present (e.g., `/i/aura`), `InvitePage` uses `SAMPLE` (`Meera` & `Arjun`, `Sri Meenakshi Mahal`) and defaults `layout` to `"cinematic"` if `isCinematicTheme(chosenTheme)` is true (unless overridden by `?layout=card` or `?layout=story`).

---

## 3. Theme Registration & Routing

Themes are registered across four coordinated locations:

1. **`src/lib/invite.ts`:**
   - `FREE_THEMES` (12) and `PREMIUM_THEMES` (21) form the `InviteTheme` union.
   - `THEME_META: Record<InviteTheme, { name: Bi; blurb: Bi; swatch: [string, string] }>` provides picker copy.
   - `src/lib/invite.test.ts` enforces exact key parity: `Object.keys(THEME_META).sort()` must equal `[...FREE_THEMES, ...PREMIUM_THEMES].sort()`.
   - `toTheme(s)` validates route params and maps `RETIRED` IDs forward.
2. **`src/pages/invite/cinematic/types.ts`:**
   - `CINEMATIC_THEMES` and `isCinematicTheme(theme)` gate whether a theme unlocks the `"3D scene"` layout option in `InviteBuilder` and routes to `CinematicInvite`.
   - `CINEMATIC_META` supplies the `"How it opens"` bilingual hint in `InviteBuilder`.
3. **`src/pages/invite/cinematic/CinematicInvite.tsx`:**
   - Maps `Record<CinematicTheme, ComponentType<CinematicSceneProps>>` via `React.lazy(...)` + `<Suspense>`.
4. **`src/pages/invite/themes.ts` (`DESIGNS`):**
   - **Critical dependency:** `InvitePage` calls `themeStyle(invite.theme)` for `ShareSheet` palette, `InviteBuilder` calls `ensureFonts([...FREE_THEMES, ...PREMIUM_THEMES].flatMap(k => themeFonts(themeStyle(k))))` on mount, and `ThemeThumb` + `StoryInvite` (`fromClassic`) + `ClassicInvite` all pull colors/fonts from `DESIGNS`. Every registered theme must have a matching `DESIGNS` entry.

---

## 4. How the Existing 17 Themes Are Loaded

- `CinematicInvite.tsx` defines a `SCENES` map using `lazy(() => load().then(m => ({ default: m[name] })))`.
- Because `src/pages/invite/cinematic/index.ts` only exports `./types`, `./CinematicInvite`, and `./MandatoryEnquiryInvite` (and does **not** barrel-export the 17 scene components), Vite splits each of the 17 scenes into its own async chunk.
- **Note on `Invite.tsx` chunking:** `InviteBuilder.tsx` and `StoryInvite.tsx` statically import `Invite.tsx`, which triggers Vite's `[INEFFECTIVE_DYNAMIC_IMPORT]` warning on `Invite.tsx` from `App.tsx`, though the heavy 3D scene chunks themselves remain cleanly code-split.
- The 4 WebGL scenes (`madurai`, `covenant`, `windowmaker`, `aperture`) perform a **second lazy boundary** inside their entry component (`const Film = lazy(() => import('./.../Film'))`) so `three` and `@react-three/fiber` are never evaluated until WebGL is confirmed and the film actually mounts.

---

## 5. Mobile & Desktop Preview Rendering

- **Full-Page Guest View (`/i/:theme`):**
  - `size` is `undefined`; scenes fill `100svh` (using `env(safe-area-inset-top)` and `env(safe-area-inset-bottom)` for notched phones).
  - `App.tsx` wraps all routes in `<ReactLenis root>`, so any scrollable sheets/modals inside fixed overlays must carry `data-lenis-prevent`.
- **Dashboard & Showroom Builder Preview (`src/components/InviteBuilder.tsx`, `src/pages/dashboard/Invite.tsx`, `src/pages/admin/Showroom.tsx`):**
  - On desktop, the right-hand sticky aside renders a `300px` wide phone bezel containing `<div style={{ width: 390, zoom: 288 / 390 }}>` with `<InviteView key={`${d.theme}-${d.layout}`} invite={previewInvite} lang={previewLang} size={{ w: 390, h: 800 }} art={art ?? undefined} />`.
  - On mobile/tablet (`< lg`), users toggle between `edit` and `preview` panes.
  - Draft changes are debounced (`350ms`) via `useDebounced(d, 350)`.
  - Selecting a cinematic theme in the grid automatically sets `layout: 'cinematic'`.
  - **Builder Preview Constraint:** `size` is defined (`{ w: 390, h: 800 }`), and CSS `zoom` (`288 / 390`) scales the container. Existing WebGL scenes render their still HTML/SVG preview when `size` is provided, avoiding heavy WebGL context creation inside the form preview. For `cinematic-v2`, we should either render a lightweight settled/CSS preview when `size` is passed OR render an explicit `size`-aware lightweight preview with a subtle "Replay 5s preview" option without relying on fragile CSS `zoom` pointer-math.

---

## 6. PNG Export & Static Rendering (`src/pages/invite/inviteImage.ts`)

- `inviteImage(invite, lang, art)` mounts `<InviteView invite={invite} lang={lang} art={art} still={true} size={{ w: 390, h: 844 }} onReady={resolve} />` in an off-screen `div`, awaits `onReady` (with a `6000ms` timeout), `document.fonts.ready`, and `img.decode()`, then snapshots the root element with `html-to-image`'s `toBlob` at `pixelRatio = 1080 / 390`.
- In `InviteView` (`Invite.tsx`), `still={true}` bypasses `CinematicInvite` completely and falls through to `StoryInvite` (`card` mode) or `ClassicInvite` (`still` mode, rendering a `Qr` code for Google Maps directions).
- Because `html-to-image` serializes DOM/SVG to an SVG `<foreignObject>` canvas—and WebGL `<canvas>` buffers without `preserveDrawingBuffer: true` often export blank—keeping `still={true}` routed to crisp HTML/SVG still cards (and also guarding `if (still)` inside every v2 theme component) guarantees reliable 1080px PNG downloads.

---

## 7. Typography & Bilingual Support (`en` / `ta`)

- **Fonts (`src/index.css` & `src/pages/invite/themes.ts`):**
  - Preloaded via Google Fonts: `Cormorant Garamond`, `Inter`, `Noto Serif Tamil`, `Hind Madurai`, `Arima`. Additional display fonts (`Cinzel`, `Great Vibes`, `Pinyon Script`, `Playfair Display`, `Bodoni Moda`, `Kavivanar`, etc.) are loaded dynamically via `ensureFonts()`.
  - `:root[lang='ta']` switches `--ff-display` (`Noto Serif Tamil`), `--ff-sans` (`Hind Madurai`), `--ff-accent` (`Arima`), scales root font size to `93.75%`, strips uppercase `letter-spacing`, and opens `line-height` so Tamil vowel signs and conjuncts never clip.
- **Bilingual Copy & Formatting (`src/lib/i18n.ts`, `src/lib/invite.ts`):**
  - `Bi = { en: string; ta: string }`.
  - `dateParts(date, lang)`, `inviteDay(date, lang)`, `timeLabel(time, lang)`, and `countdown(invite)` compute all dates and countdowns in India Standard Time (`+05:30`).
  - `draftToInvite` falls back blank Tamil names to English names (`d.brideTa.trim() || en[0]`).

---

## 8. Existing Animation Dependencies

- `motion` (`^13.4.6`, `motion/react`) — wraps `<App />` in `<MotionConfig reducedMotion="user">`; provides `useReducedMotion()`, `AnimatePresence`, `motion.*` transitions.
- `three` (`0.170.0`) & `@react-three/fiber` (`9.3.0`) — real-time WebGL scene graph and `useFrame` render loop.
- `lenis` (`^1.3.26`) — smooth scrolling at root (`ReactLenis`).
- `gsap` — **not installed**. Between `motion/react`, R3F `useFrame`, and a lightweight deterministic 5-second `TimelineClock`, GSAP is not needed and omitting it saves bundle weight.

---

## 9. Potential Performance Bottlenecks

1. **WebGL Context Limits & Leaks:** Browsers limit active WebGL contexts (~8–16). Never mount `<Canvas>` inside thumbnails (`ThemeThumb`). Mount at most **one** `<Canvas>` per active v2 theme, dispose all `BufferGeometry`, `ShaderMaterial`, `Texture`, and `RenderTarget` instances on unmount, and unbind `webglcontextlost` listeners cleanly.
2. **Idle GPU Burn After 5s Handoff:** Once the 5.0-second intro finishes and hands off to the HTML invitation, continuing to run an uncapped 60fps shader loop wastes mobile battery. After `t >= 5.0` (or when settled in reading mode), either stop/pause the render loop (`frameloop="demand"` or conditional rendering) or drop to a low-cost settled state.
3. **High-DPR Fragment Shader Fill Rate:** Mobile devices with `devicePixelRatio >= 3` suffer fill-rate drops on full-screen noise/fbm shaders. Clamp `dpr` via `detectQuality()` (`low`: `[1, 1.25]`, `medium`: `[1, 1.5]`, `high`: `[1, 2]`).
4. **First-Frame Shader Compilation Hitch:** Complex GLSL shaders compile on first draw, causing frame drops during `0s–0.5s` of a 5-second intro. Pre-compile (`gl.compile`) or warm up materials before starting the 5-second clock (`onReady`), fading the canvas smoothly from `0` to `1`.
5. **Typography & Layout Thrash:** Capture/DOM measurements must wait for `ensureFonts()` so Tamil/serif text doesn't reflow mid-fade.

---

## 10. Integration Risks

1. **Existing Theme Non-Regression:** All 17 existing themes in `src/pages/invite/cinematic/` and all classic/story themes in `themes.ts` and `story/` must remain untouched.
2. **`invite.test.ts` Metadata Parity:** `THEME_META` keys must strictly match `FREE_THEMES` + `PREMIUM_THEMES`.
3. **`themes.ts` (`DESIGNS`) Requirement:** Every new theme ID (`aura`, `solenne`, `petalia`, `celeste`, `thamira`) must have a `DESIGNS` entry so `ThemeThumb`, `ShareSheet` palette, `StoryInvite` fallback, and `InviteBuilder` font preloading work cleanly.
4. **`ThemeThumb` 3D Badge Gap (`Invite.tsx:1777`):** Currently `ThemeThumb` only renders the `"3D"` badge inside `if (isStoryTheme(theme))`. When adding the 5 v2 themes, `ThemeThumb` should render the `"3D"` badge for all `isCinematicTheme(theme)` themes so v2 themes are clearly badged in the builder picker.
5. **CSS `zoom` in `InviteBuilder`:** `InviteBuilder` wraps `<InviteView size={{ w: 390, h: 800 }} />` inside `zoom: 288 / 390`. Any v2 WebGL preview or `size` fallback must handle explicit `size` dimensions gracefully and avoid remounting the WebGL context during text edits.
6. **Fragment Payload Stability:** Theme IDs (`aura`, `solenne`, `petalia`, `celeste`, `thamira`) must be registered in `PREMIUM_THEMES` (or `FREE_THEMES` as decided per tier) without altering `Wire` keys or `encodeInvite`/`decodeInvite` behavior.

---

## Proposed `src/pages/invite/cinematic-v2/` Architecture

The recommended 6-folder structure fits the codebase well once aligned to reuse existing app primitives (`ShareSheet`, `Icon`, `Qr`, `LangToggle`, `Invocation`, `coupleUrl`, `lib/invite` URL helpers, `detectQuality`, `canUseWebGL`):

```text
src/pages/invite/cinematic-v2/
├── core/
│   ├── TimelineClock.ts         # Deterministic 5.0s animation clock (play, pause, replay, skip, seek, progress 0..1)
│   ├── StageCanvas.tsx          # Single shared R3F <Canvas> host, WebGL ErrorBoundary, DPR clamping, compile warmup
│   └── types.ts                 # V2ThemeSpec, V2TimelineState, V2Palette, V2SceneProps
├── shaders/
│   ├── noise.glsl.ts            # Reusable simplex/value noise & FBM GLSL chunks
│   ├── lighting.glsl.ts         # Fresnel rim, warm gold specular, soft vignette & film grain chunks
│   └── particles.glsl.ts        # Soft bokeh / stardust / petal point-sprite vertex & fragment shaders
├── components/
│   ├── V2InviteShell.tsx        # Orchestrates 5s WebGL stage -> seamless HTML invitation handoff + reduced-motion/fallback
│   ├── V2ReadingSurface.tsx     # Luxury editorial HTML invitation (names, parents, Muhurtham, countdown, events, story, actions)
│   ├── V2Chrome.tsx             # Top bar (sample badge, skip/replay, LangToggle) & bottom action dock + sheets (Day, Map, Fortune, Share)
│   └── V2StillCard.tsx          # Instant still/builder-safe card when `still` or `size` preview is active
├── responsive/
│   └── framing.ts               # Portrait vs. landscape FOV, camera distance scaling, safe-area & DPR budget helpers
├── utils/
│   ├── dispose.ts               # Recursive Three.js geometry/material/texture disposal
│   └── easings.ts               # Quintic/cubic/sine luxury motion curves & phase segment helpers (0..5s)
└── themes/
    ├── aura/                    # Theme 1: AURA — Floating Silk
    ├── solenne/                 # Theme 2: SOLENNE — The Golden Arch
    ├── petalia/                 # Theme 3: PETALIA — Garden in Motion
    ├── celeste/                 # Theme 4: CELESTE — The Celestial Reveal
    └── thamira/                 # Theme 5: THAMIRA — The Living Heritage
```

---

## Exact Files & Staged Implementation Sequence

### Foundation Files (Stage 1 — Core Engine)
- `src/pages/invite/cinematic-v2/core/types.ts`
- `src/pages/invite/cinematic-v2/core/TimelineClock.ts`
- `src/pages/invite/cinematic-v2/core/StageCanvas.tsx`
- `src/pages/invite/cinematic-v2/shaders/noise.glsl.ts`
- `src/pages/invite/cinematic-v2/shaders/lighting.glsl.ts`
- `src/pages/invite/cinematic-v2/shaders/particles.glsl.ts`
- `src/pages/invite/cinematic-v2/responsive/framing.ts`
- `src/pages/invite/cinematic-v2/utils/dispose.ts`
- `src/pages/invite/cinematic-v2/utils/easings.ts`
- `src/pages/invite/cinematic-v2/components/V2Chrome.tsx`
- `src/pages/invite/cinematic-v2/components/V2ReadingSurface.tsx`
- `src/pages/invite/cinematic-v2/components/V2StillCard.tsx`
- `src/pages/invite/cinematic-v2/components/V2InviteShell.tsx`
- Unit tests: `src/pages/invite/cinematic-v2/core/TimelineClock.test.ts`

### Staged Theme Rollout (Stages 2–6 — One Theme Per Stage)
For each staged theme (`aura` → `solenne` → `petalia` → `celeste` → `thamira`):
1. Create `src/pages/invite/cinematic-v2/themes/<theme>/` (custom GLSL shaders + R3F 5-second scene + theme palette/typography config + entry component).
2. Register `<theme>` in:
   - `src/lib/invite.ts` (`PREMIUM_THEMES` and `THEME_META`)
   - `src/pages/invite/themes.ts` (`DESIGNS` entry for thumbnails, share sheet, and PNG fallback)
   - `src/pages/invite/cinematic/types.ts` (`CINEMATIC_THEMES` and `CINEMATIC_META`)
   - `src/pages/invite/cinematic/CinematicInvite.tsx` (lazy import entry in `SCENES`)
   - `src/pages/invite/Invite.tsx` (`ThemeThumb` 3D badge for non-story cinematic themes, done once on first v2 theme registration)
3. Verify in browser (desktop & mobile viewports, `en` & `ta`, reduced motion, PNG export, `InviteBuilder` preview), run `npm run typecheck`, `npm run test`, and `npm run build`, and update `docs/cinematic-v2/implementation-progress.md`.
