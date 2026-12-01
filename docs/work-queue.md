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

## Chunk 2 (05:10) — designs from the reels (our own versions, no 3D)
- [ ] Scratch-to-reveal date card: the story page already has one (see the header comment in `src/pages/invite/story/theme.ts` and `SaveTheDate` in `sections.tsx`). Check it against the reel (gold foil, countdown appears after the scratch) and only polish.
- [ ] Tamil ceremony event cards: arched cards, "Add to calendar" and "See the route" on each function (from the art-card reel).
- [ ] New design "Editorial": ivory, gates opener, thin serif (editorial reel).
- [ ] New design "Relief": embossed single-colour paper, envelope with wax seal (embossed reel).
- [ ] New design "Landmark": one Tamil Nadu monument photo held still while the words scroll over it (engagement reel, and the Rameswaram reel's photo chapters if time allows).

## Chunk 3 (06:10) — poses and photo QR
- [ ] Redraw the pose cards in `public/poses/` in the flat, grainy pop-art style (warm cream ground, bold flat shapes, soft grain, no faces).
- [ ] Photo QR: the couple's picture becomes a QR code that still scans; download as a card or a stamp. Lives in the invite share sheet.

## Chunk 4 (07:10) — maps, small gaps, summary
- [ ] Venue search with suggestions from free OpenStreetMap data (booking venue step and the invite builder).
- [ ] Home page: this month's muhurtham dates shown automatically (deferred since 27 Nov).
- [ ] If time: outdoor venues shown on a page; commercial shoots as two enquiry plans.
- [ ] Morning summary at the top of this file.

## Left over / notes
- Chunk 1: the nav shows "Invitations" on the desktop bar only from 1360px wide (the bar is full below that); it is always in the phone menu and footer.
- Chunk 1: colourways apply to the story page and story card. A classic design's single card, and the 3D scene, keep their own colours (the builder says so).
- For chunk 2: a new design needs an entry in `FREE_THEMES` or `PREMIUM_THEMES` and `THEME_META` (`src/lib/invite.ts`), a `themeStyle` entry (`src/pages/invite/themes.ts`), and optionally a `DRAWN` entry (`src/pages/invite/story/theme.ts`). Reel notes: `docs/reels-analysis.md`.
