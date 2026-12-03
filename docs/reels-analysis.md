# Instagram reels: what they show and where they fit

Sent by the user on 2 Dec 2026. Frames pulled with yt-dlp + ffmpeg; captions from the post. These are references: we build **our own** versions, never copies of another studio's design or art.
Status (2 Dec, 05:20): built without 3D, as our own versions: scratch card polish, ceremony event cards, and the designs Ivory Gates (editorial reel), Sandal Relief (embossed reel) and Landmark (engagement and Rameswaram reels). The 3D temple walk-through is not built (the user chose no 3D). Art QR is approved and queued; the other items under "Needs permission" were declined or wait for the user's go.

Update 2 Dec, night: after "the current invitation looks so dull", the painted-card reel (DgHsR4qzHKw) got its own family of **scene designs**: Temple Sunset (`kovil`), Lake Palace (`palace`), Temple Night (`deepam`), all premium, and Shore Temple (`shore`), free and now the builder's default. Each opens on a full painted landscape drawn in vector (`src/pages/invite/story/scenes.tsx`) with the names in its sky, then a welcome on paper, temple zigzag borders, the ceremonies as jewel cards under gold arches on an emerald / plum / teal / maroon band, falling jasmine, and raga Mohanam music made in the browser (`story/music.ts`, starts on the opening tap, speaker toggle on every story invite).

Update 3 Dec, early: **Watercolour Bloom** (`bloom`, premium, now the /invitations sample), after the Celite "Eternal Bloom" template the user sent (an After Effects video template; we drew our own): hand-painted blue blooms and peach roses in SVG with wet-edge filters on faint newsprint, the names in Alex Brush maroon, butterflies whose wings hinge in 3D, and a page each for the bride and the groom (portrait turns in from the side in 3D as it scrolls in, label in Cinzel caps, name written in, pen flourish). Ceremonies on watercolour paper cards that swing up from their top edge and tilt toward the pointer. Art in `src/pages/invite/story/bloom.tsx`. Every story invite also got a **Blessings** box (DceBA5Qi0uS's wishes wall without a server: the note folds into a paper plane and the wish goes to the couple on WhatsApp), a petal burst on "Joyfully accept", and pointer tilt on arch and jewel cards. The two "UX & animation principles" reels in Downloads drove these details (3D tilt, wind-up, arcs, end on a win). About → Founders reworked: photos tilt in 3D with the index number and name at different depths, the bio swings out from the seam like a page, an "&" medallion turns toward whoever is speaking.

## Invitation designs (build as new themes or modules)

| Reel | What it is | Our version |
|---|---|---|
| DgZTLY1vOC7 | 3D Tamil temple walk-through: sky lanterns → gopuram doors open → lamp-lit corridor → palm-leaf "Thoorai" → two family scrolls you drag to unroll → **light the lamp to reveal the muhurtham** → 5 event cards that flip in 3D (Nichayathartham, Nalangu, Mappillai Azhaippu, Muhurtham, Reception) → mandapam model on a turntable → **banana-leaf feast** served item by item → RSVP board with lamp-row guest count and **hold-to-seal** wax seal → thousand lamps finale | Flagship theme. Pieces also reusable in existing temple themes |
| DdB6juhiCvj | Rameswaram corridor: scroll-scrubbed photo chapters (gopuram → pillared corridor → courtyard → stone doorway + event list → sea → mandapam arch → RSVP). Chapter label bottom-left, "Scroll to unfold" bottom-right | Scroll-chapter theme on free TN temple photos |
| DfZYoZOy9gR | Embossed blush paper: plaster envelope, wax seal pops, flap folds, ribbon unties; countdown in a ribbon cartouche, cameo photo, engraved venue drawing, ribbon timeline, dress code, stay | "Relief" theme in kumkum / sandalwood with kolam embossing |
| DceBA5Qi0uS | Editorial wedding site: "tap to open the gate" doors → hall → names hero; then ivory sections: couple cards, **scratch-to-reveal date** + countdown, story timeline, events, venue + map, RSVP chips, **wishes wall**, monogram footer | Editorial theme; scratch card and wishes wall as shared modules |
| DgHsR4qzHKw | Painted-art cards: arched green event cards (Muhurtham, Reception) with Directions / Save; Nalangu and Nichayathartham in Tamil; "21 days to go"; falling jasmine, music button | Bilingual Tamil ceremony cards with Add to calendar + See the route |
| DdObnTaxXKu | One-landmark engagement: fixed full-bleed monument photo, text panels scroll over it, simple RSVP | Cheap template on Meenakshi / Thanjavur / Shore Temple |

## 3D ideas for the rest of the site

Status (2 Dec, 23:10 run): **all five built, CSS 3D + `motion` only, no new dependencies.** 1 banana-leaf feast (`LeafFeast.tsx`, Services), 2 tap-to-light vilakku (Tamil booking-confirmed) and a wax seal that presses onto the submit button while it sends (`WaxSeal.tsx`, booking details; a tap, not a hold, since a hold on the main conversion button reads as dead), 3 flip cards on the Services add-ons with a sample photo on the back (`FlipCard.tsx`; packages stay flat so they can be compared), 4 turntable mandapam on About (`MandapamTurntable.tsx`), 5 photo orbit on Gallery (`PhotoOrbit.tsx`). Item 6 is for later (Shotcut). None of it seen in a browser yet.

1. Banana-leaf feast build-up as "what's in your package".
2. Light-the-lamp as the booking-confirmed moment; hold-to-seal as booking submit.
3. 3D flip cards for services / packages.
4. Turntable mandapam or studio model ("drag to rotate") on venues / about.
5. Spiral / orbit cloud of photo tiles as a gallery hero (from DgGV9lpT1_s).
6. Cut-out character pulling giant type (DdMVCUwzjbV), for Shotcut later.

## Needs the user's permission (architecture / product)

- **Pikt-style features for the photographer SaaS** (Dfux5gTMM8T, pikt.in, ₹999/yr): per-family-member pick links with swipe keep/pass, burst stacking with sharpest frame on top, guests find photos by selfie via QR, paid gallery retention 1/3/5 years.
- **Art QR** (DgGV9lpT1_s, visualcodes): couple photo dithered into a scannable QR for printed invites, stamp stickers and guest photo access. Needs a QR library.
- **Self-serve invite builder, "pay only when you publish"** (DgHsR4qzHKw) + text fields that sync everywhere a name appears (DgZSubNzA2e).
- **Video-invite template store** (DgZSubNzA2e, ₹249 for 5 videos).
- DfXSQUePKcr ("GitHub repo, website in 10 minutes"): no repo named; nothing to adopt.
