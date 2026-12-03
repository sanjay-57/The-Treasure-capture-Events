# Animation inventory

Snapshot of the `big-changes` working copy, 3 Dec 2026. Theme ids are the ones used in invite links (`/i/<id>`).

---

## List 1: Animated invitations (59 designs)

Every design is animated. How each one plays depends on its family:

| Family | Count | Engine | How the guest starts it |
|---|---|---|---|
| A. Short 3D films (vignettes) | 4 | Three.js + post-processing | Scroll or tap, 2 to 4 s |
| B. Cinematic 3D story films | 6 | Three.js, lazy-loaded | Press play or scroll, with sound |
| C. Cinematic v2 WebGL films | 5 | Three.js + custom GLSL | About 5 s, scroll-driven |
| D. Auto-playing film invitations | 4 | Three.js + SVG overlays | Plays by itself, 18 to 22 s |
| E. CSS-3D cinematic scenes | 13 | CSS 3D transforms + motion/react | Tap to open, Skip and Replay buttons |
| F. Story invitations with an opener | 21 (11 of them also in E) | CSS/SVG + motion/react | Tap the opener, then scroll |
| G. Simple animated designs | 16 | CSS keyframes + motion/react | Envelope opener, then scroll |

32 + 10 + 16 = 59 designs: the 32 cinematic designs in A–E, the 10 story-only designs in F, and the 16 simple designs in G.

### A. Short 3D films (`cinematic/vignette/`)

| Id | Name | Trigger | Length | What happens |
|---|---|---|---|---|
| mangalyam | Mangalyam: The Three Knots | Scroll | 3.4 s | The thali's turmeric thread ties three knots on Kanjivaram silk while akshathai falls |
| mothiram | Mothiram: The Ring Box | Tap | 3.2 s | A velvet ring box opens; two gold rings rise and link |
| thaambulam | Thaambulam: The Seer Plate | Scroll | 3.6 s | A brass plate fills with betel, areca, fruit, coconut, kumkum and flowers |
| madal | Madal: The Sealed Letter | Tap | 3.6 s | A brass stamp presses red wax, the envelope opens and the card rises |

### B. Cinematic 3D story films (Three.js, shared `cinema/post.ts` look)

| Id | Name | File | What happens |
|---|---|---|---|
| madurai | Madurai: A Story Written in Light | `MaduraiLight.tsx` + `madurai/` | Lamp-lit palm leaf, then a stone gateway, then the invitation; synthesised Web Audio soundtrack |
| covenant | A Covenant in Light | `CovenantLight.tsx` + `covenant/` | A Christian wedding through a sunlit garden and an ivory chapel, driven by scroll |
| nikah | Noor: A Nikah in Golden Light | `NikahLight.tsx` + `nikah/` | A sandstone gateway, a garden of lanterns and a marble pavilion at golden hour |
| lens | Love, Through the Lens | `LensLight.tsx` + `lens/` | Through a lens, shutter and flash, past prints and a gallery, into a leather album |
| windowmaker | The Windowmaker's Letter | `WindowmakerLetter.tsx` + `windowmaker/` | A pinned stained-glass worktable where three panels align into a cross |
| aperture | Aperture: The Perfect Frame | `ApertureFrame.tsx` + `aperture/` | Through a camera iris into a darkroom, where the wedding print develops |

### C. Cinematic v2 WebGL films (`cinematic-v2/themes/`)

| Id | Name | What happens |
|---|---|---|
| aura | AURA: Floating Silk | Translucent ivory silk in warm studio light unfolds into the invitation |
| solenne | SOLENNE: The Golden Arch | Sunlit sandstone colonnades at golden hour |
| petalia | PETALIA: Garden in Motion | Blush petals part across a morning garden |
| celeste | CELESTE: The Celestial Reveal | Midnight stars and gold astrolabe rings align |
| thamira | THAMIRA: The Living Heritage | Brass arches, diya light and kolam geometry |

### D. Auto-playing film invitations (Three.js scene with SVG borders that draw themselves)

| Id | Name | File | Length |
|---|---|---|---|
| malligai | MALLIGAI: The Jasmine Wedding Film | `MalligaiFilm.tsx` | 20 s, dawn jasmine garlands onto champagne silk |
| mayil | MAYIL: The Peacock Garden Film | `MayilFilm.tsx` | 22 s, an iridescent peacock feather, then an emerald garden |
| vilakku | DEEPAM: The Golden Lamp Film | `DeepamFilm.tsx` | 18 s, a flame and a brass kuthu vilakku light the card (id renamed from `deepam`) |
| nilavu | NILAVU: The Moonlit Jasmine Film | `NilavuFilm.tsx` | 20 s, a midnight jasmine garden in mist and moonlight |

### E. CSS-3D cinematic scenes (`CinematicFramework.tsx`: camera rig, tap to open, Skip and Replay)

| Id | Name | File | What happens |
|---|---|---|---|
| athangudi | Chettinad Doors | `ChettinadCourtyard.tsx` | Teak doors open onto an Athangudi-tiled courtyard with a perspective floor and pillars |
| kanjivaram | Kanjivaram Silk | `KanjivaramCeremony.tsx` | A silk envelope with a zari border; the flap folds up, the card rises and a highlight sweeps across |
| lotus | Lotus Gatefold | `LotusMandapam.tsx` | A pavilion water basin with rings on the water, gold pillars and a lotus medallion that opens |
| ruby | Jharokha Arch | `RoyalJharokha.tsx` | A palace alcove with brocade and swaying brass bells; the arch opens |
| moonlit | Moonlit Jasmine | `MoonlitJasmine.tsx` | A silver moon, stars, a garden silhouette and a swinging oonjal |
| kolam | Kolam Gatefold | `KolamKeepsake.tsx` | A kolam traces itself on the floor; a rosewood box opens to the keepsake card |
| marigold | Marigold Strings | `MarigoldMandap.tsx` | A festive tent with torans and swinging temple bells; the marigold strands part |
| peacock | Mayil Peacock | `MayilMandapam.tsx` | A lapis and gold darbar; a 3D fan of peacock feathers opens |
| emerald | Noor Arch | `SheeshMahal.tsx` | A mirror-mosaic chamber with chandeliers and shimmering tiles |
| rangoli | Rangoli Envelope | `UtsavRangoli.tsx` | A diya altar and a spinning 3D rangoli petal mandala |
| lamp | Temple Doors (The Temple Atelier) | `TempleHallway.tsx` | A miniature temple pavilion whose roof lifts, a water channel, and a keepsake folio |
| blush | The Living Editorial | `LivingEditorial.tsx` | An ivory linen folio, a ruby ribbon that unloops, and photographic prints |
| rose | The Impossible Frame | `ImpossibleFrame.tsx` | A ruby ribbon in a 5-phase sequence: monogram loop, unwind, aperture, aligned frames |

The eleven designs that also have a story page (athangudi, kanjivaram, lotus, ruby, moonlit, kolam, marigold, peacock, emerald, rangoli, lamp) open the 3D scene by default. Adding `?layout=card` gives the card instead.

### F. Story invitations with an opener (`story/`)

Each one has an opening ritual (`openers.tsx`), then a page that scrolls with sections rising into view, flowers and motifs, a scratch-to-reveal date, and a closing effect.

| Opener | Designs |
|---|---|
| Doors (two halves swing open) | athangudi, lamp, landmark, kovil, deepam (Temple Night) |
| Arch (walk in through an arch) | ruby, emerald, palace |
| Curtains (silk curtains draw apart) | kanjivaram |
| Strings (marigold strands part) | marigold |
| Gatefold (gates fold open; lotus, kolam or peacock pattern) | lotus, kolam, peacock, editorial, shore |
| Envelope (flap opens, card rises) | moonlit, rangoli, relief, bloom |
| Chapel (rose window lights up, oak doors open) | chapel |
| Jaali (marble lattice slides open under lanterns) | jaali |

- **Closing effects:** petals (11 designs), diyas (5), lanterns (3), stars (1), confetti (1).
- **Painted scenes:** the painted landscape heroes (temple sunset, lake palace, shore temple, temple night, landmark) are in `scenes.tsx`.
- **Watercolour Bloom:** SVG washes plus 3D butterflies, in `bloom.tsx`.

### G. Simple animated designs (story page with the default envelope opener and a background effect)

| Id | Name | Background effect |
|---|---|---|
| ivory | Classic Ivory | None (envelope and reveals only) |
| jasmine | Jasmine Strands | None |
| mono | Modern Mono | None |
| turmeric | Turmeric & Kumkum | None |
| pattu | Pattu Border | None |
| paisley | Paisley Gold | None |
| banana | Banana-leaf Feast | Swaying leaves |
| monsoon | Monsoon Garden | Rain |
| lantern | Lantern Night | Twinkling stars (the brass lanterns sway) |
| sunburst | Sunburst | Confetti |
| aurora | Aurora Glass | Floating glow |
| deco | Midnight Deco | Twinkle |
| madras | Madras Check | None |
| terrazzo | Terrazzo | None |
| seigaiha | Ocean Waves | Floating glow |
| confetti | Confetti Pop | Confetti |

The background effects come from the `fx` field in `themes.ts`. The options are `petals`, `twinkle`, `rain`, `sway`, `confetti` and `float`.

---

## List 2: Transitions and animation functions used in the site pages

### Global and page-level

| Name | Where | What it does |
|---|---|---|
| `ReactLenis` smooth scroll | `App.tsx` | Smooth scrolling for the whole site (lerp 0.1) |
| `AnimatedOutlet` | `components/layout/Shell.tsx` | Page transition: the old page fades up and blurs out, the page scrolls to the top, the new page rises in |
| `PageCurtain` | `Shell.tsx` | A curtain sweeps across when moving between top-level sections |
| `LanguageCurtain` | `components/layout/LanguageCurtain.tsx` | A full-screen curtain for the English and Tamil switch; the language changes while the screen is covered |
| Nav menu and overlay | `components/layout/Nav.tsx` | Animated mobile menu, header and language toggle |
| `LeadPopup` | `components/layout/LeadPopup.tsx` | Enquiry popup that slides and fades in |
| `Modal` | `components/ui.tsx` | Fade and scale dialog |

### Reusable motion helpers (`components/motion.tsx`)

| Function | Effect |
|---|---|
| `Reveal` | Fades and rises into view on scroll |
| `RevealText` | Text revealed word by word or line by line |
| `Stagger` / `StaggerItem` | Children appear one after another |
| `ImageReveal` | Image uncovered by a moving mask, from below or the left |
| `Parallax` | Moves at a different speed while scrolling |
| `Counter` | Number counts up when it comes into view |
| `Marquee` | Endless horizontal ticker |
| `ScrollText` | Words brighten from dim to full as you scroll |
| `Tilt` | 3D tilt toward the pointer, with glare |
| `Sweep` / `SweepInView` | A light sheen sweeps across, on a change or on entering view |
| `AnimatedINR` | Animated rupee figure that flashes when it changes |
| `Magnetic` | Button that is pulled toward the cursor |
| `EASE` | Shared easing curve `[0.16, 1, 0.3, 1]` |

### 3D and showpiece components

| Component | Where it is used | What it does |
|---|---|---|
| `MandapamTurntable` | About | A CSS-3D wedding mandapam that turns by itself; drag or arrow keys spin it |
| `PhotoOrbit` | Gallery | A ring of photos turning in 3D; drag to spin; tips toward you on scroll |
| `FlipCard` | Services add-ons | Cards turn over in 3D to show a sample photo |
| `LeafFeast` | Services packages | A banana leaf unrolls and package items are "served" onto it |
| `CartFlight` | Booking cart | "Fly to cart": the photo arcs to the total, which bumps, sparks and shows +1 |
| `WaxSeal` | Booking submit button | A wax seal presses onto the button while the enquiry sends |
| `LampMoment` | `book/Confirmed.tsx` | Tap-to-light kuthu vilakku: wicks catch from the middle out and the glow blooms |
| `EAlbumViewer` | Dashboard e-album, family link | A virtual album on velvet; the cover lifts, pages turn and a camera tours each spread |
| `Lightbox` | Galleries | Swipe or arrow navigation, swipe down to close, double-tap zoom, blurred ambient backdrop |
| `EventBackdrop` | Booking steps | "Pictorial tales": event photos drifting up a side column or sideways along a strip |
| `CrossfadeImg` | Hero sections | Slow crossfade between images |
| Tamil ornaments | `components/tamil.tsx` | A pulli kolam that draws itself, and other ornaments shown only in Tamil mode |
| `VoiceGuide` / `VoiceAssistant` | Booking | Floating assistant with pulse and listening animations |
| `Steps` | Booking progress | Animated step indicator |
| Album surfaces | `components/AlbumSurface.tsx` | CSS album-cover materials with sheen |

### CSS keyframes (`src/index.css`)

| Class or keyframe | Effect |
|---|---|
| `animate-kenburns` | Slow zoom and pan on hero photos (14 s) |
| `animate-marquee` | Ticker (38 s loop) |
| `animate-wall` (`wall-up`) | Photo wall drifting upward (80 s loop) |
| `tales-up` / `tales-left` | The EventBackdrop photo streams |
| `animate-float` (`float-y`) | Gentle bobbing |
| `animate-flicker` | Lamp-flame flicker |
| `animate-sway` | Hanging items swaying |
| `animate-pulse-ring` | Ripple ring on buttons and voice |
| `shimmer` | Loading skeletons and foil shine |
| `st-*` (twinkle, swing, sway, spin, rise, pulse, glow, foil, float, flight-0/1/2, flap-l/r, flame, fall, bob) | Story-invite effects: stars, bells, petals, butterflies, flames, foil text |
| `vg-cue` | The "scroll for details" cue on the short 3D films |

### Animated UI in the app areas

These areas use motion/react for list, card and panel entrances, tab switches and layout animations:

- **Admin:** Overview, Orders, OrderDetail, Leads, Messages, Billing, Cms, Showroom, Team, Poses.
- **Dashboard:** Overview, Album, Photos, PhotosLightTable, proofing, Review, Poses, DemoSwitcher.
- **Booking steps:** Event, District, Venue, Package, Details, Summary, Confirmed.
- **Content pages:** Contact, About, the shared content pages.
- **Components:** `CartBuilder`, `InvoiceDoc`, `PackageAlbumNote` (collapsible note), `gallery.tsx`.
