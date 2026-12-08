# 3D & Cinematic Invitations (`src/pages/invite/cinematic`)

This module powers all **17 interactive 3D invitations** in **The Treasure Captures Events** application, split across two distinct experiences:

1. **Interactive 3D Invitations (13 themes)** — Fast-loading, tap-to-open CSS-3D and motion-choreographed scenes (`closed → opening → opened`) with pointer parallax, interactive cards, fortune cookies, maps, and RSVP controls.
2. **Long Cinematic 3D Films (4 themes)** — Scroll-driven, real-time **Three.js / React Three Fiber** WebGL journeys (`20s–43s` story timelines) featuring keyframed cameras, synthesized **Web Audio** soundscapes, live typography textures, and seamless handoffs into the HTML invitation.

---

## Quick Directory & Routes

All 3D invitations are served at `/i/:theme` (and customized inside the interactive builder at `/dashboard/invite`).  
Each scene is lazy-loaded via `CinematicInvite.tsx` so guests only download the chunk for the invitation they open.

### 1. Interactive 3D Invitations (Normal / Tap-to-Open)

#### A. `CinematicFramework` Scenes (10 Themes)
Built on `CinematicFramework.tsx` with `perspective: 1200px`, `preserve-3d` camera rigs, desktop pointer parallax, `3.8s` default reveal duration, skip/replay controls, bilingual (`en` / `ta`) toggle, and `InviteDetailsCard.tsx` (countdown, venue, directions, QR, calendar, and fortune cookie).

| Theme ID | Component | English Name | Tamil Name | Tier | Route |
|---|---|---|---|---|---|
| `athangudi` | `ChettinadCourtyard.tsx` | Chettinad Courtyard | செட்டிநாட்டு முற்றம் | Premium | `/i/athangudi` |
| `kanjivaram` | `KanjivaramCeremony.tsx` | Kanjivaram Ceremony | காஞ்சிப் பட்டு | Premium | `/i/kanjivaram` |
| `lotus` | `LotusMandapam.tsx` | Lotus Mandapam | தாமரை மண்டபம் | Premium | `/i/lotus` |
| `ruby` | `RoyalJharokha.tsx` | Royal Jharokha | ராஜ ஜரோகா | Premium | `/i/ruby` |
| `moonlit` | `MoonlitJasmine.tsx` | Moonlit Jasmine | நிலா மல்லிகை | Free | `/i/moonlit` |
| `kolam` | `KolamKeepsake.tsx` | Kolam Keepsake | கோலப் பெட்டகம் | Free | `/i/kolam` |
| `marigold` | `MarigoldMandap.tsx` | Grand Marigold Mandap | செண்டுமல்லி மண்டபம் | Free | `/i/marigold` |
| `peacock` | `MayilMandapam.tsx` | Mayil Mandapam | மயில் மண்டபம் | Premium | `/i/peacock` |
| `emerald` | `SheeshMahal.tsx` | Sheesh Mahal | கண்ணாடி அரண்மனை | Premium | `/i/emerald` |
| `rangoli` | `UtsavRangoli.tsx` | Utsav Rangoli Mandala | உற்சவ ரங்கோலி | Premium | `/i/rangoli` |

#### B. Custom Choreographed Editorial & Architectural 3D Scenes (3 Themes)
Self-contained multi-phase 3D invitations with custom choreography, modal sheets (Map & QR, Share), and seamless transitions to crisp HTML reading layouts.

| Theme ID | Component | English Name | Tamil Name | Tier | Sequence & Highlights | Route |
|---|---|---|---|---|---|---|
| `lamp` | `TempleHallway.tsx` | The Temple Atelier | கோவில் சிற்பக்கூடம் | Free | 3-bay miniature temple pavilion on a stone plinth with lifting roof, sliding screen, rising keepsake folio, and brass clasp. | `/i/lamp` |
| `blush` | `LivingEditorial.tsx` | The Living Editorial | தி லிவிங் எடிட்டோரியல் | Free | 6-phase sequence: ivory linen folio with wrapped ruby ribbon that unloops, swings open (`rotateY: -130deg`), and composes 3 photographic prints. | `/i/blush` |
| `rose` | `ImpossibleFrame.tsx` | The Impossible Frame | தி இம்பாசிபிள் ஃபிரேம் | Free | 6-phase sequence: continuous ruby ribbon unwinds into a camera aperture iris revealing the couple photo, then aligns 3 spatial frames. | `/i/rose` |

> **Note:** `MandatoryEnquiryInvite.tsx` is also included in this directory as a standalone 3-stage (`burst → unfold → ready`) 3D enquiry confirmation reveal component.

---

### 2. Long Cinematic 3D Films (Scroll-Driven WebGL)

These four experiences use **Three.js** (`0.170.0`) and **@react-three/fiber** (`9.3.0`) driven by `MasterClock` (in `madurai/timeline.ts`), **Lenis** smooth scroll, and synthesized **Web Audio** (`AudioContext`, zero external audio files).

| Theme ID | Entry Component | Folder | English Name | Tamil Name | Tier | Story Length | Scroll Track | Route |
|---|---|---|---|---|---|---|---|---|
| `madurai` | `MaduraiLight.tsx` | `madurai/` | Madurai: A Story Written in Light | மதுரை: ஒளியில் எழுதப்பட்ட கதை | Premium | `43s` (`LANDED = 41.6s`) | `6.2` screens (`620svh`) | `/i/madurai` |
| `covenant` | `CovenantLight.tsx` | `covenant/` | A Covenant in Light | ஒளியில் ஓர் உடன்படிக்கை | Premium | `24s` (`COVENANT_LANDED = 23.2s`) | `3.6` screens (`360svh`) | `/i/covenant` |
| `windowmaker` | `WindowmakerLetter.tsx` | `windowmaker/` | The Windowmaker’s Letter | கண்ணாடிக் கலைஞரின் கடிதம் | Premium | `20s` (Hold `8s–9s`, Cut `11.2s`) | `4.6` screens (`460svh`) | `/i/windowmaker` |
| `aperture` | `ApertureFrame.tsx` | `aperture/` | Aperture: The Perfect Frame | ஆப்பர்ச்சர்: நிறைவான சட்டகம் | Premium | `22s` (`LAND_END = 20.1s`) | `5.0` screens (`500svh`) | `/i/aperture` |

#### Detailed Breakdown of Each Long Cinematic Film

1. **`madurai` — Madurai: A Story Written in Light**
   - **Files:** `MaduraiLight.tsx`, `madurai/Film.tsx`, `madurai/world.ts`, `madurai/materials.ts`, `madurai/timeline.ts`, `madurai/audio.ts`, `madurai/MaduraiInvitation.tsx`
   - **Journey (5 Chapters):**
     1. *The First Light* (`0s`) — Brass oil lamp & palm-leaf manuscript
     2. *A World Unfolds* (`7s`) — Desk-scale world reveals the stone gateway
     3. *Through Madurai’s Light* (`15s`) — Camera flies through the gateway into the mandapam
     4. *The Living Weave* (`25s`) — Hanging floral strands & woven textiles
     5. *The Invitation* (`34s–43s`) — Lands on the ivory keepsake page, handing off to HTML
   - **Audio (`MaduraiAudio`):** Synthesized D3 (`146.83 Hz`) drone, outdoor ambience, manuscript rustles, metal resonance, timber creaks, and plucked phrases.
   - **Memory:** Stores completion in `sessionStorage` (`ttc-madurai-seen:<hash>`) so returning guests open directly to the invitation.

2. **`covenant` — A Covenant in Light**
   - **Files:** `CovenantLight.tsx`, `covenant/Film.tsx`, `covenant/scene.ts`, `covenant/story.ts`, `covenant/audio.ts`, `covenant/CovenantInvitation.tsx`
   - **Journey:** Opens on a cover screen displaying the couple's names and marriage verse (*Mark 10:9* / *மாற்கு 10:9*), then walks smoothly from a sunlit garden through ivory chapel doors, down the nave toward the cross and rings, and lands on the keepsake folio.
   - **Camera:** 720-sample triple-moving-averaged `COVENANT_CAMERA` path with subtle banking roll.
   - **Audio (`CovenantAudio`):** Synthesized G3 (`196 Hz`) garden air, soft door movement, bell, and sparse notes.
   - **Memory:** Stores completion in `sessionStorage` (`ttc-covenant-seen:<hash>`).

3. **`windowmaker` — The Windowmaker’s Letter**
   - **Files:** `WindowmakerLetter.tsx`, `windowmaker/Film.tsx`, `windowmaker/scene.ts`, `windowmaker/story.ts`, `windowmaker/audio.ts`, `windowmaker/Letter.tsx`
   - **Journey:** Pinned directly at the top of the page (no separate gate). Scroll moves the camera across a stained-glass worktable where three glass planes (`far: -1.6`, `mid: 0`, `near: 1.4`) align into a luminous cross (`HOLD_START = 8s` to `HOLD_END = 9s`), match-cuts at `11.2s` to the letter edge, and reveals the HTML letter in place (`19.35s–19.9s`).
   - **Live Typography Capture:** Uses `html-to-image` (`toCanvas`) to capture the rendered English/Tamil letter typography onto the 3D paper mesh so the 3D-to-HTML handoff aligns pixel-for-pixel.
   - **Audio (`WindowmakerAudio`):** Glass resonance, soft hold note, paper rustle, and resolving interval.

4. **`aperture` — Aperture: The Perfect Frame**
   - **Files:** `ApertureFrame.tsx`, `aperture/Film.tsx`, `aperture/scene.ts`, `aperture/story.ts`, `aperture/Hud.tsx`, `aperture/Page.tsx`
   - **Journey:** Pinned darkroom sequence divided into 5 weighted beats (`BEATS`):
     1. `0s–3.4s` — Camera iris opens onto a ruby-safelit darkroom lightbox
     2. `3.4s–9.4s` — Crane movement around the table
     3. `9.4s–14.2s` — Roll onto the contact sheet where one frame is circled
     4. `14.2s–20.1s` — Slide to the print as it develops
     5. `20.1s–22s` — Overhead lock and handoff to the HTML invitation (`20.5s–21.3s`)
   - **Camera HUD (`Hud.tsx`):** Tracks `[data-hero-names]` coordinates on the stage to draw a live camera autofocus box over the couple's names.
   - **Audio:** Uses `WindowmakerAudio` driven by `SOUND_CUES` (shutter, glass, paper, resolve).

---

## How They Connect to the Application

1. **Theme Registry (`src/lib/invite.ts`):**
   - Free and premium theme IDs live in `FREE_THEMES` and `PREMIUM_THEMES`.
   - Metadata (`name`, `blurb`, `swatch`) is defined in `THEME_META`.
   - `InviteLayout` supports `'story' | 'card' | 'cinematic'` (encoded in the URL hash payload as `y: '3'` for cinematic).
2. **Cinematic Registry (`src/pages/invite/cinematic/types.ts` & `CinematicInvite.tsx`):**
   - `CINEMATIC_THEMES` lists all 17 theme IDs; `isCinematicTheme(theme)` guards routing and builder controls.
   - `CINEMATIC_META` supplies bilingual names and descriptions for the builder's *"How it opens"* selector.
   - `CinematicInvite` maps each `CinematicTheme` to a `React.lazy(...)` import chunk.
3. **Route Resolution (`src/pages/invite/Invite.tsx`):**
   - `/i/:theme#<payload>` renders `InviteView`.
   - When `invite.layout === 'cinematic'` (or when opening a cinematic theme directly without an explicit `layout`), `InviteView` renders `<CinematicInvite />`.
4. **Live Builder (`src/components/InviteBuilder.tsx` & `src/pages/dashboard/Invite.tsx`):**
   - Selecting any theme in `CINEMATIC_THEMES` automatically switches `layout` to `'cinematic'` and renders the phone preview inside `InviteView`.
5. **Fallbacks, Accessibility & PNG Export (`src/pages/invite/inviteImage.ts`):**
   - **Builder preview (`size` prop) & PNG export (`still: true`):** Long WebGL films render dedicated crisp still views (`MaduraiInvitation`, `CovenantStill`, `WindowmakerStill`, `ApertureStill`), and `CinematicFramework` scenes start directly in `'opened'` state.
   - **Reduced Motion & No-WebGL:** `useReducedMotion()` and `canUseWebGL()` automatically bypass heavy 3D timelines and open directly to the readable invitation page.
   - **Quality Tiering:** `detectQuality()` adapts pixel ratio and rendering complexity (`high` / `medium` / `low`) based on `hardwareConcurrency`, `deviceMemory`, and mobile user agent.

---

## Unit Tests & Development Helpers

- **Timeline & Story Math Tests:**
  - `src/pages/invite/cinematic/madurai/timeline.test.ts`
  - `src/pages/invite/cinematic/covenant/story.test.ts`
  - `src/pages/invite/cinematic/windowmaker/story.test.ts`
  - `src/pages/invite/cinematic/aperture/story.test.ts`
- **Dev Seeking Hooks (`import.meta.env.DEV`):**
  - `window.__madurai.seek(t)`
  - `window.__covenant`
  - `window.__windowmaker.hold(t)`
  - `window.__aperture`
- **Run Commands (from `The-Treasure-capture-Events/`):**
  ```bash
  npm run dev        # Start Vite dev server on http://localhost:8443
  npm run typecheck  # TypeScript check
  npm run test       # Run Vitest suite (includes all cinematic story/timeline tests)
  npm run build      # Production build with per-scene code splitting
  ```
