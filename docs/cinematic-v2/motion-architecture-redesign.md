# Cinematic v2 — Motion Architecture Redesign

**Goal:** Upgrade the five Cinematic v2 themes (`aura`, `solenne`, `petalia`, `celeste`, `thamira`) from a short auto-playing intro followed by a static card into **scroll-driven, motion-integrated invitations** where the invitation itself *is* the living cinematic journey.

---

## 1. Analysis of the Existing Five Themes & Components

### Current State Audit
| Theme | Existing Implementation | Current Limitations |
|---|---|---|
| `aura` (*Floating Silk*) | `AuraInvitation.tsx`, `AuraSilkMesh.tsx`, `auraSilk.glsl.ts` | Ran on a fixed 5s auto-timer (`TimelineClock`). Silk remained isolated on the left/top while a single boxed `<article>` faded in on the right. Background did not evolve across sections; typography did not emerge from the story. |
| `solenne` (*The Golden Arch*) | Tokens in `designTokens.ts` + `VisualReferenceScene.tsx` | Only visual language tokens & reference ring existed; lacked architectural arch depth, directional sunlight shafts, and scroll-guided camera travel. |
| `petalia` (*Garden in Motion*) | Tokens in `designTokens.ts` + `VisualReferenceScene.tsx` | Only tokens existed; lacked 3D drifting petals, organic botanical linework, and continuous morning garden atmosphere. |
| `celeste` (*The Celestial Reveal*) | Tokens in `designTokens.ts` + `VisualReferenceScene.tsx` | Only tokens existed; lacked midnight sky shader dome, orbital astrolabe geometry, and subtle starlight depth. |
| `thamira` (*The Living Heritage*) | Tokens in `designTokens.ts` + `VisualReferenceScene.tsx` | Only tokens existed; lacked brass/bronze architectural framing, warm diya light, and self-drawing kolam border motion. |

### Shared Engine Limitations (`TimelineClock` + `V2ReadingSurface`)
- **Disconnected Time:** `TimelineClock` only ticked `0 -> 5.0s` on mount, then froze into a static reading card (`V2ReadingSurface`).
- **Boxed Card Metaphor:** Placing all details inside one bordered `max-w-[410px]` rounded card separated the typography from the 3D canvas rather than integrating names, dates, events, and venue directly into the evolving composition.
- **No Continuous Environmental Evolution:** Background gradients stayed static instead of shifting warmth, depth, and illumination across chapters.

---

## 2. Redesigned Motion-Integrated Architecture

### Dual-Clock Model (`ScrollClock` + Living Ambient Loop)
1. **Primary Scroll Timeline (`progress: 0.0 → 1.0` over `500svh`):**
   - Driven smoothly by page scroll (`window.scrollY / maxScroll`, damped with exponential smoothing `glide = 0.14s`) so every scroll wheel tick or touch drag glides like silk.
   - An optional **"Auto-glide"** button smoothly advances scroll over ~8 seconds via `requestAnimationFrame` (and yields immediately if the user touches/scrolls manually), plus **"Skip to invitation"** jumps straight to the final landing (`1.0`).
   - Chapter navigation pills (`Names`, `Ceremony`, `Venue`) scroll smoothly without modifying `window.location.hash` (preserving the `#payload` invitation fragment).
2. **Continuous Ambient Loop (`ambientTime`):**
   - Even when the guest stops scrolling to read any chapter, `useFrame` continues gentle living motion (silk breath, sun-mote drift, petal float, star shimmer, diya ember warmth) at restrained amplitude.

### Four Connected Narrative Chapters (Scroll Progress `0.0 → 1.0`)
| Band | Scroll Range | Visual & Typographic Choreography |
|---|---|---|
| **1. Atmosphere** | `0.00 – 0.24` | Environmental lighting & backdrop awaken; theme title, couple monogram/initials, and subtle scroll prompt appear inside the 3D composition. |
| **2. Couple Names** | `0.18 – 0.52` | Camera shifts perspective; 3D focal elements part/orbit; SVG borders unfurl; invocation, parents' blessing, and couple names (`en`/`ta`) emerge with typographic scale & reveal motion. |
| **3. Ceremony & Events** | `0.48 – 0.78` | Background tone deepens/warms smoothly; 3D forms settle into a secondary composition; Date, Muhurtham time, live countdown, `story`, and `events` timeline reveal in coordinated sequence. |
| **4. Venue & Landing** | `0.74 – 1.00` | Camera lands in a composed sanctuary framing the venue, address, interactive Map & QR, Directions, WhatsApp RSVP, Fortune, and Share sheet—remaining crisp and interactive at rest. |

### Theme-Specific 3D & SVG Motion Craft
1. **AURA (*Floating Silk*):** Dual layered translucent 3D GLSL silk drapes (`112×80` subdivided planes with finite-difference normals & anisotropic satin sheen) that sweep apart as you scroll, revealing names & ceremony details between living ivory folds, plus a delicate animated champagne silk-thread SVG border.
2. **SOLENNE (*The Golden Arch*):** Colonnade of 3 beveled sandstone arches in depth + custom GLSL golden-hour sunbeam shader plane + drifting warm dust motes; camera dollies smoothly through the arches while an architectural SVG arch crest draws in step with scroll.
3. **PETALIA (*Garden in Motion*):** 3D sculpted curved blush/pearl petals (`InstancedMesh` with custom GLSL backlit translucency) swirling gently upward/across on garden air currents + unfurling SVG botanical rose & jasmine tendrils framing the typography.
4. **CELESTE (*The Celestial Reveal*):** Custom GLSL midnight-indigo gradient sky dome + 3 tilted champagne-gold & silver orbital astrolabe rings + soft-disc GLSL starfield particles that align around the ivory ceremony landing.
5. **THAMIRA (*The Living Heritage*):** Sculpted antique-brass & muted-bronze temple arch & twin lamp pillars + custom GLSL warm diya flame aura + self-drawing heritage kolam SVG medallion and border filigree synced to scroll progress.

### Preserved Guarantees
- **PNG Export (`still={true}`)** & **Builder Preview (`size`)**: Bypass WebGL scroll track and render crisp instant still compositions (`V2StillCard` / `StoryInvite`) with `onReady()` after fonts load.
- **Reduced Motion & No-WebGL Fallback**: Render all 4 editorial sections cleanly in a calm, readable static layout with zero motion sickness or WebGL errors.
- **Dynamic Data & Bilingual (`en`/`ta`)**: Zero hardcoded couple/event data; full support for `Invite` payloads, Tamil `Noto Serif Tamil` / `Hind Madurai` typography, `Day`, `Map & QR`, `Fortune`, and `ShareSheet`.
