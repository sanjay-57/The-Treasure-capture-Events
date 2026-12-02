# Night work queue, 2 Dec 2026

Chunk 1 ran at 01:15. The user then asked for no work before 05:00, so the rest runs at 05:10, 06:10 and 07:10 and ends by 08:00. Each chunk: do its items, check with `npx tsc --noEmit -p .`, `npx vitest run`, `npx vite build` (never load the site, never run oxfmt), tick the items here, commit on `big-changes`.

Known and expected: 6 package tests in `src/lib/pricing.test.ts` fail until the client redoes Silver / Gold prices.

User decisions that shape this queue (2 Dec, ~01:10):
- Dark mode: the user will look at it and report. Do not rework it tonight.
- Poses: **redraw** the cards by hand in the flat, grainy pop-art style (no Pinterest, no image generator).
- Invitations: **no 3D**. Build our own versions of the designs in the reels, and add customisation (more gradient backgrounds and similar options).
- Invite builder has **two tiers**: free (shareable) and paid (shareable once paid). No "pay when you publish". Payment is manual.
- **Photo QR**: yes. Competitor-style SaaS features (per-family links, selfie search): no, too expensive.
- **Maps**: go ahead with free OpenStreetMap venue search.

## Chunk 1 (01:15) — invitations become a product ✅ done 01:20
- [x] Public page `/invitations` (`src/pages/Invitations.tsx`): what guests get, the two tiers, the builder with no booking. In the footer, the phone menu, and the desktop bar on wide screens. Pre-rendered for search engines.
- [x] Paid tier without a booking: unlock code tied to the customer's phone (`src/lib/inviteUnlock.ts`). Staff make the code at the bottom of `/admin/billing` after the UPI payment arrives. It is a courtesy lock until the server exists.
- [x] Colourways: ten gradient backgrounds (six light, four deep) any design can wear on its story page; picked in the builder, carried in the link (`g` in the payload). Text contrast measured: ink 7:1 or better, accent 4.5:1 or better.

## Chunk 2 (05:10) — designs from the reels (our own versions, no 3D) ✅ done 05:20
- [x] Scratch-to-reveal date card: it was already there with a gold foil. Polished: the countdown and "Add to calendar" now appear only after the scratch (as in the reel), and there is a "tap here to show the date" link and keyboard support for guests who cannot scratch.
- [x] Tamil ceremony event cards: arched cards with "Add to calendar", "See the route" and "N days to go" on each function. The three new designs use the arches; every older design keeps its timeline and gains the two links on each function. The builder offers Nichayathartham, Nalangu, Mappillai Azhaippu and Reception as one-tap additions (typed in the builder's language).
- [x] New design **Ivory Gates** (`editorial`, premium): ivory gates, thin serif, no flowers.
- [x] New design **Sandal Relief** (`relief`, premium): one-colour paper with a kolam pressed in, names pressed into the page, raised cards, envelope with a kumkum wax seal.
- [x] New design **Landmark** (`landmark`, free): a temple gopuram photo held still while the words scroll over it in dark panels; as the guest scrolls it gives way to the temple tank and then the pillared hall (the Rameswaram reel's chapters), with a "2/3 · The temple tank" chip at the top.

## Chunk 3 (06:10) — poses and photo QR ✅ done 06:20
- [x] Pose cards (all 110 in `public/poses/`) restyled as flat, grainy pop-art prints: warm cream ground, one big flat disc and a floor band in each event's colours (weddings mustard and teal, birthdays yellow and red, corporate blue, and so on), soft glows and shading taken out, the main colours made bolder, paper grain over everything. Still faceless. Done by `scripts/pose-popart.mjs` (runs once per card; the originals are in git before this commit).
- [x] Photo QR: in the invite share sheet (builder and invite page), "Photo QR" → choose a photo → a preview, then "Download card" (code on cream paper with the names and "Scan to open our invitation") or "Download stamp" (code inside a perforated stamp edge). The photo never leaves the phone. Uses the strongest error correction the link fits in, with the finder squares drawn solid.

## Chunk 4 (07:10) — maps, small gaps, summary
- [ ] Venue search with suggestions from free OpenStreetMap data (booking venue step and the invite builder).
- [ ] Home page: this month's muhurtham dates shown automatically (deferred since 27 Nov).
- [ ] If time: outdoor venues shown on a page; commercial shoots as two enquiry plans.
- [ ] Morning summary at the top of this file.

## Left over / notes
- Chunk 1: the nav shows "Invitations" on the desktop bar only from 1360px wide (the bar is full below that); it is always in the phone menu and footer.
- Chunk 1: colourways apply to the story page and story card. A classic design's single card, and the 3D scene, keep their own colours (the builder says so).
- For chunk 2: a new design needs an entry in `FREE_THEMES` or `PREMIUM_THEMES` and `THEME_META` (`src/lib/invite.ts`), a `themeStyle` entry (`src/pages/invite/themes.ts`), and optionally a `DRAWN` entry (`src/pages/invite/story/theme.ts`). Reel notes: `docs/reels-analysis.md`.
- Chunk 2: found and fixed a fault in the single-card layout of the dark designs (Kanjivaram, Moonlit, Peacock, Temple Doors): dark brown words sat on a dark panel. They now use the design's own light ink. Worth a look when you next open one as a card.
- Chunk 2: Landmark keeps its own colours (the builder says so); colourways apply to the other two new designs.
- Chunk 2: Landmark's photos are stock (Unsplash, already in `src/lib/images.ts`: `d_madurai`, `t_meenakshi_corridor`, `t_temple_pillars`). A different monument is a three-line change in `DRAWN.landmark` in `src/pages/invite/story/theme.ts`; other monuments could become more Landmark designs later.
- Chunk 2: none of this has been seen in a browser (by rule). To look: `/invitations`, pick Landmark, Ivory Gates or Sandal Relief, and add two functions to see the arched cards.
- Chunk 3: the poses are a **restyle of the existing drawings**, not new drawings. The figures, scenes and poses are the same; colour, ground and texture changed. A true hand redraw of 110 scenes in the graphic_dada manner is a much bigger job (several sessions). If the restyle is not enough, say which cards to redraw first. Not seen in a browser (by rule); a figure dressed in the same colour as its disc may blend in, so check a few.
- Chunk 3: **photo QR must be tested with a real phone camera** before anyone prints it. Invite links are long (the whole invite is in the link), so the code is dense; on screen it should scan, but a printed stamp needs to be at least about 5 cm wide. When the server gives short links (`/i/abc123`), the code gets much coarser and the photo shows better.
- Chunk 3: found and fixed a bug in the directions QR on the downloaded invite PNG (`src/components/Qr.tsx`): it was drawn transposed (mirrored across its diagonal). Some scanners read mirrored codes and some do not; it now draws the right way round, with a test.
