# The Shotcut: design plan

15 Dec 2026 · branch `shotcut` (cut from `paid`) · status: **round 1 in progress** (stages 0 to 5 started 15 Dec)

> **Owner's decisions, 15 Dec 2026. These override anything below.**
>
> - **Only what the `paid` branch does today is shown.** E-Album / Album design and Invite + Map / e-invitations are **not part of Shotcut**: no Soon rows, no locked tiles, no icons, no mention. There are **three tiles**: Select, Poses, Files & Backup. The `board` lockup shows those three. Every "Soon" item below is void.
> - **D1:** studio pages (landing, sign-in, panel) have a light/dark switch and **open in light (white)**, not the device setting.
> - **D4:** no calendar.
> - **D5:** the landing nav is not the films' Weddings · Portraits · Albums. Only links that lead somewhere real: Tools, Pricing, Contact us, Sign in, Start now.
> - **Landing, both themes, use the light list layout** (numbered rows + dark stage). The black bento is dropped; dark is the same page in dark colours.
> - **Contact us** = WhatsApp **+91 84890 11010** (`TTC_SUPPORT_WA`), in the landing nav and the pay-to card. D8 closed.
> - **Monthly plan is ₹1,299** (was ₹1,300); store v4 migration moves saved plans still at ₹1,300.
> - D2, D3, D6, D7: defaults taken as written.

This plan covers four things and nothing else:

1. The design idea taken from the boards and films in `~/Downloads` (copies in [shotcut-reference/](shotcut-reference/)).
2. A working preview that runs on the real stores and rules of the `paid` branch.
3. The design of `/studio` (landing, sign-in, the signed-in panel).
4. The design of the pages a studio's customers open (`/gallery`, `/s`, `/poses`, `/shots`, `/p`).

The TTC admin (`/admin`), the holding page at `/` and the server are out of scope. They change only where the product name is printed.

Each stage in section 9 starts on the owner's go, not before.

---

## 1. What the inspiration shows

Three boards and seven screen films. The boards are the logo. Films 4 to 7 carry the new logo and are the brief; films 1 to 3 are the same ideas under the old name and are kept only as history.

| File in `shotcut-reference/` | What it is | Use |
|---|---|---|
| `board-white.jpg`, `board-black.jpg`, `board-crimson.jpg`, `logo-closeup.jpg` | The Shotcut logo board in three colourways | The brand, section 2 |
| `film4-light-accordion-desktop-*` | White page, numbered list on the left, dark demo stage on the right, three price cards, logo end card | Landing, light theme, desktop |
| `film5-light-accordion-phone-*` | Same on a phone: the stage opens inside the row | Landing, light theme, phone |
| `film6-dark-bento-desktop-*` | Black page, six-tile bento, one tile lit at a time while the headline changes, crimson price tile | Landing, dark theme, desktop (already built in `StudioLanding.tsx`, old name) |
| `film7-dark-bento-phone-*` | Same on a phone: headline pinned under the header, tiles stacked | Landing, dark theme, phone |
| `film1`, `film2`, `film3` | Earlier takes under "The Treasure Captures" | History only |

What is constant across all of them, and so is the design language:

- **Three colours only**: white, near-black `#0a0a0a`, one crimson `#c80e2d`. No second accent, no gold, no blue.
- **Lora** for headings at regular weight, with one phrase in crimson italic. **DM Sans** for everything else. Small labels are uppercase and widely tracked.
- **The stage**: a dark rounded panel with a soft crimson glow from the top, a tiny tracked caption in the corner ("CUSTOMER VIEW", "POST PRODUCTION", "DATA · DRIVES", "EVENTS"), and real product UI acting inside it.
- **Numbered tools 01 to 05**, plus two locked "soon" rows.
- **A closing logo card** with the line *Every shot, a shortcut.* and "BY THE TREASURE CAPTURES EVENTS".

The two Word files in Downloads are work summaries, not design input.

---

## 2. Brand

### 2.1 Name

The mark is the word SHORTCUT with the **R cut out**. The R drops below as a small print labelled **RAW**. So the name reads *Shotcut* and is said *shortcut*, and the logo itself tells the product's main promise: the RAW files are left out, they stay with the photographer.

| Use | Text |
|---|---|
| Product name in prose, nav, titles, messages | **Shotcut** ("The Shotcut" where a noun phrase reads better, as the film eyebrow does) |
| Endorsement line | **by The Treasure Captures Events** |
| Tagline | **Every shot, a shortcut.** |
| Never | "Shortcut" as the written name, "ShotCut", "Shot Cut", "TC Studio", "Treasure Captures Studio" |

`src/saas/brand.ts` becomes:

```ts
export const PRODUCT = {
  name: 'Shotcut',
  full: 'The Shotcut',
  short: 'Shotcut',
  by: 'by The Treasure Captures Events',
  tagline: 'Every shot, a shortcut.',
}
```

Every screen and WhatsApp text that prints the name already reads `PRODUCT` (21 call sites: studio shell, login, onboarding, account, landing, service pages, `reminders.ts`, four admin pages). They follow automatically. Hard-coded leftovers to fix by hand: the landing header "The Treasure **Captures**" and nav label "Studio" in `StudioLanding.tsx`, `copy.title` "Studio" in `StudioLayout.tsx`, and the three old `docs/previews/studio-landing-*.html` (leave as history).

### 2.2 Logo anatomy

Build it once as `src/saas/brand/ShotcutLogo.tsx`, pure SVG plus live text, no image file.

| Part | Spec |
|---|---|
| "THE" | DM Sans 400, uppercase, tracking 0.5em, 12% of wordmark cap height, grey (`#8a8a8a` on white, `#6f6f6f` on black, white 55% on crimson), centred over the slot |
| SHO · TCUT | Bold grotesque. Try DM Sans 700 first, Inter 700 second, and keep whichever matches `logo-closeup.jpg` (both are already loaded). Tracking 0.04em. Ink on white, white on black and crimson |
| Slot | One letter wide. Dashed line on the top and both sides, open at the bottom, running from above the cap line to below the baseline. Dash colour: grey 45% |
| Fall lines | Three thin vertical strokes inside the slot, the middle one longer, grey 35% |
| Scissors | Outline scissors pointing down, sitting on the slot's top edge. Crimson on white, bright crimson `#fa3b5a` on black, white on crimson |
| The R print | A white instant-print frame, tilted 14° anticlockwise, hanging off the slot's bottom right. Inside: a square with the crimson gradient (black square on the crimson board) and a white bold R. Caption "RAW", tracked, grey. Soft shadow below |
| Endorsement | "BY THE TREASURE CAPTURES EVENTS", DM Sans 400, tracking 0.42em, grey |

Three lockups, one component with a `variant` prop:

| Variant | Contents | Where |
|---|---|---|
| `board` | THE + wordmark + five tiles + endorsement (+ optional tagline) | Landing end card, sign-in backdrop, share image |
| `header` | Wordmark with scissors and R print, a hairline, then "by The Treasure / Captures Events" in two lines | Landing header, panel sidebar, sign-in |
| `mark` | The R print alone on a crimson rounded square | Favicon, app icon, 32 px spots |

One deliberate change from the films: their header repeats the five tiles under the wordmark at about 5 px label size. That cannot be read and adds five dead targets. In the build, the header lockup has no tile row; the five tiles become the real navigation at a readable size (section 5.1).

Colourway follows the surface: `tone="white" | "black" | "crimson"`, defaulting from the theme.

### 2.3 The five tiles

Rounded-square tiles, radius 28% of the side. The first is filled with the crimson gradient and a white heart; the others are white tiles with black line icons on light surfaces and `#1a1a1a` tiles with a `#2a2a2a` hairline on dark. Labels sit under the tile, uppercase, tracking 0.18em.

| Tile | Icon | What it is in the `paid` branch today | State |
|---|---|---|---|
| **Select** | filled heart | Proof upload, share link with PIN and QR, the customer's choosing page, the selection list for Lightroom | Live |
| **E-Album** | open book | Only a work stage called "Album design". No tool | **Soon** |
| **Invite + Map** | envelope with a map pin | Only a feature flag (`features.invite`) and a `mapsUrl` field. No screens | **Soon** |
| **Poses** | walking figure with a tick | Studio pose library, per-event pose list, customer's like page, crew shot list | Live |
| **Files & Backup** | drive with a tick | Drive scan and index, search, duplicates, 3-2-1 copy check, copying the chosen originals | Live |

New icons to add to `src/components/Icon.tsx`: `scissors`, `inviteMap`, `poseCheck`, `driveCheck`. `heart` and `book` exist.

**Events & progress** (bookings, CSV import, the eight work stages, the dashboard) is live but has no tile on the board. It is the frame the tiles sit in: it becomes **Home** and **Events** in the panel and stays tool 05 on the landing.

Rule for everything below: a Soon tile is always shown locked, never clickable, never described as available.

### 2.4 Head tags and share image

| Route | Title | Icon | theme-color |
|---|---|---|---|
| `/studio`, `/studio/*`, `/for-photographers/*` | "Shotcut · Every shot, a shortcut." (landing), "Shotcut" (panel) | `mark` SVG as a data URL | `#0a0a0a` dark, `#ffffff` light |
| Customer routes | The studio's name and logo (already done by `useBrandHead`) | studio logo | studio accent |
| Customer route, code not found | "Gallery" / "Poses" / "Portal", **no TTC title, blank icon** (today these keep TTC's title and ruby diamond; that is a leak) | none | `#0a0a0a` |
| `/` | unchanged (TTC holding page) | unchanged | unchanged |

Add `public/share-shotcut.jpg` (1200×630, the crimson board) and set it as `og:image` on the Shotcut routes through `useSeo`. `index.html` keeps TTC defaults because `/` is still TTC's page.

---

## 3. Design system: the Shotcut skin

The skin already exists as `data-skin="studio"` in `src/index.css` (lines 860 to 943) and is dark only. Keep the attribute name to avoid churn; extend it.

### 3.1 Colour

| Token | Light | Dark | Notes |
|---|---|---|---|
| `--c-paper` page | `#ffffff` | `#070707` | |
| `--c-mist` soft fill | `#f6f6f6` | `#0d0d0d` | |
| `--c-white-bg` card | `#ffffff` | `#111111` | |
| `--c-smoke` / lines | `#ececec` | `#1c1c1c` | cards use a 1 px hairline, no shadow |
| `--c-fg` text | `#0a0a0a` | `#f2f2f2` | muted text 60% / 45% of this |
| `--c-ruby` fill | `#c80e2d` | `#c80e2d` | one crimson in both themes |
| `--c-ruby-text` | `#c80e2d` (5.9:1 on white) | `#ec2a4e` (4.7:1 on `#0a0a0a`) | crimson text must use these, never the fill value on dark |
| `--c-ruby-bright` | `#e0193f` | `#e0193f` | hover |
| `--c-ruby-deep` | `#8e0a21` | `#8e0a21` | pressed, gradient end |
| Crimson gradient | `linear-gradient(135deg, #fa3b5a, #c80e2d 55%, #8e0a21)` | same | Select tile, R print, never large areas |
| Crimson board | `linear-gradient(135deg, #af0d25, #4b020b)` | same | end card, sign-in backdrop, price tile only |
| Stage | `#0a0a0a` with `radial-gradient(120% 90% at 50% 0%, rgba(200,14,45,.42), transparent 62%)` | same | always dark, in both themes |

Work to do: add a light block `:root[data-skin='studio']:not([data-theme='dark'])` with the light column. Today the skin without dark falls back to the old ruby `#9f0a30`.

Status never relies on a second hue. Pills differ by fill, outline and icon:

| Gallery status | Pill |
|---|---|
| `draft` | dashed outline, muted text |
| `uploading` | solid outline, small spinner |
| `open` | solid outline, text at full strength |
| `submitted` | **crimson fill, white text** (this is the one the studio must act on) |
| `closed` | ink fill (white fill on dark) |
| `archived` | no outline, 40% text |

Amber stays, but only for real warnings: storage nearly full, plan ending, offline, an upload that did not finish. Green is dropped; "done" is a tick.

### 3.2 Type

| Role | Font | Size (phone → desktop) |
|---|---|---|
| Landing headline | Lora 400, tracking −0.01em, one phrase in crimson italic | 24 → clamp(34, 2.6vw, 50) |
| Page title in the panel | Lora 400 | 26 → 36 |
| Big numbers (prices, counts, quota) | Lora 400, tabular | 32 → 88 on the price tile |
| Body | DM Sans 400 | 15 → 16, line height 1.6 |
| Controls | DM Sans 500 | 14 → 15 |
| Labels and eyebrows | DM Sans 500, uppercase, tracking 0.18em to 0.3em | 11 → 12 |
| Tool numbers | DM Sans 500, crimson, tracking 0.18em | 11 → 13 |

Tamil pages keep their existing Tamil faces; the skin's font swap is already limited to `:not([lang='ta'])`.

### 3.3 Shape, space, motion

- Radius: stage and bento tiles 24 to 28, cards 20, inputs and buttons 12, pills full. Nested radius = outer radius minus padding.
- Spacing on a 4 px grid. Page gutters 20 on phones, 32 from `sm`, 6.25vw from `xl` (as the landing does now).
- Touch targets 44 px or more. Focus ring 2 px crimson, offset 2.
- Primary button: black pill on light, white pill on dark (the skin already flips `bg-ink text-white`). **Crimson buttons are for one action per screen**: Start now, Submit selection, Send my choices, Open gallery.
- Motion: one curve, `cubic-bezier(0.16, 1, 0.3, 1)`. Press and hover 150 to 200 ms. Row open 450 ms. Headline swap and tile light-up 700 ms. Heart pop uses the existing keyframes (0.6 → 1.18 → 1). Everything can be interrupted. With reduced motion, the page shows the final state of each demo and nothing moves.
- Logo entrance, used on the end card and sign-in only: scissors snip twice, the slot draws, the R drops and settles on a spring (stiffness 260, damping 18), fall lines fade out. Plays once.

### 3.4 Shared parts to build

All in `src/saas/brand/` so both the landing and the app use the same pieces.

| Part | What it is |
|---|---|
| `ShotcutLogo` | section 2.2 |
| `ToolTile` | one of the five tiles; props `tool`, `size`, `state: 'live' | 'soon' | 'active'` |
| `Stage` | the dark glowing panel with a corner caption; takes a `glow` colour so customer pages can pass the studio's accent |
| `ToolRow` | numbered accordion row with the +/− button and the autoplay progress line |
| `StatusPill` | section 3.1; replaces the hues in `STATUS_LABEL`/`StatusBadge` and `Pill` |
| `CountPill` | the "♥ 24 / 60" pill |
| `SoonRow` / `SoonTile` | locked row and tile with a SOON chip |

---

## 4. What may be promised

The landing and the previews must only show what the `paid` branch does. Checked against the code on 15 Dec 2026:

| Claim in the films | Truth in `paid` | What to do |
|---|---|---|
| "Customers heart or swipe" | Hearts on a grid are the default. Swipe ("One by one") exists but only the TTC admin can switch it on per studio or event (`pickerVersion`, default `normal`) | Demo shows the grid first, then one-by-one as a second beat. Copy: "heart photos on their phone". See decision D3 |
| "WhatsApp link · PIN + QR, in English or Tamil" | Link, PIN, QR and the copy-ready message are live. Tamil is switched off on the studio side and the customer language select offers English only | Drop "or Tamil" until Tamil is switched back on |
| "100 GB becomes 380 MB" | Proofs are about 1 MB each (the same film says so). 2,184 photos is about 2.3 GB, not 380 MB | Use "100 GB becomes about 2 GB" or measure a real wedding and print that. Keep the −98% chip, it is correct |
| "Copy 24 filenames for Lightroom" | Live, split per camera body when names collide | Keep |
| "Pose lists by tradition. Their Yes / No becomes your shot list" | Live. The customer taps the pose photos they like; the rest are sent as No. Poses are pencil-sketch photos in `public/poses`, not stick figures | Demo uses real pose images and the Liked state |
| "Scan a drive once. Find any shoot, even on the shelf" | Live in Chrome and Edge on a computer | Keep. Say "on a computer" in the small print |
| "Bookings, **calendar** and progress" with a month grid | There is **no calendar screen**. `os/calendar.ts` is used only by its test, and the CSV import drops the date column | Demo shows the events list with the eight work stages. Copy: "Bookings and progress for every event." See decision D4 |
| Status chips "Selecting photos", "Shoot booked" | Real labels are Booked, Shoot done, Sorting photos, Selection sent, Selection received, Editing, Album design, Delivered | Use the real labels |
| Prices ₹1,300 / ₹999 / ₹899 | From the plans the TTC admin sets (`useStudioStore.plans`) | Keep reading the store |
| "Pay by UPI or bank transfer" | Live. Sign-up is `pending` until TTC marks it paid | Keep. Say "switches on when we confirm your payment" |
| Invitations with Google Maps, Album design | Not built | Soon rows only |

Also true and worth showing: the customer's page carries the studio's logo, name and colour and nothing of ours; links keep working for 7 days after a plan lapses; a submitted gallery can be reopened for 3, 7 or 14 days.

---

## 5. `/studio`

### 5.1 Landing (signed out)

One page with two faces. The theme decides the layout, as the films do. Default follows the device setting; a sun/moon button in the header switches and is remembered.

**Header, both themes.** `header` lockup on the left. On the right, links that go somewhere real: **Tools** (scrolls to the list), **Pricing**, **Contact**, **Sign in**, and a crimson **Start now**. The films show "Weddings · Portraits · Albums", but in this build those all lead to the holding page; see decision D5. On phones: lockup, theme button, menu button; Start now sits in a bar pinned to the bottom after the first scroll.

**Light: "in one place."** (films 4 and 5)

- Eyebrow "THE SHOTCUT" with a short crimson rule. Headline "Everything after the shoot, *in one place.*"
- Five `ToolRow`s. One is open at a time. The open row's title turns crimson, its two-line description shows, and a crimson line under it fills while its demo plays (about 4 s), then the next row opens. Touching a row stops autoplay for good. Under the five, two `SoonRow`s: "Invitations + Google Maps" and "Album design".
- Each row carries its `ToolTile` at small size on the left of the number so the list and the logo tiles read as one system: 01 and 02 and 04 map to Select and Files & Backup, 03 to Poses, 05 has no tile.
- Desktop: the list takes the left 5 columns, a square `Stage` about 700 px takes the right 6 and stays pinned while the list scrolls. Phone: the stage opens inside the row, full width, 1:1.1.
- Pricing: "Simple monthly *pricing.*" and three cards. The 12-month card is black with a BEST VALUE chip and the only crimson button. Each card shows the monthly price large, the total, and the saving against monthly (computed from the plans, not typed). On phones the 12-month card comes first.
- End card: `board` lockup, tagline, endorsement, on white.

**Dark: "One page."** (films 6 and 7, mostly built)

- Keep the bento film in `StudioLanding.tsx`: headline that changes per beat, tools 01 to 05 lighting in turn, crimson price tile, dashed Soon tile.
- Changes: new header; the Soon tile shows the two locked `ToolTile`s (E-Album, Invite + Map) instead of blurred bars; the honesty edits from section 4; the footer becomes the black end card.
- Phone (film 7): the headline pins under the header and changes as each tile reaches the middle of the screen (scroll position, not a timer). The lit tile gets the crimson outline; the others dim to 42%.

**The five demos** are shared by both layouts: one component per tool that takes `active` and plays inside a `Stage` (light) or a bento tile (dark). They are extracted from the current landing: `PhotoChoosing`, `RawStays`, `PoseManager`, `StorageManager`, `EventsProgress`.

**Tool pages.** `/for-photographers/gallery | storage | poses` stay at their addresses, restyled as Shotcut pages, renamed in `services.ts` to Select, Files & Backup and Poses. Each row's "How it works" link goes there.

### 5.2 Sign-in and sign-up (`StudioLogin.tsx`)

- Backdrop: the crimson board (gradient only, no photograph), with the `board` lockup at the top playing the logo entrance once. Phone: the lockup shrinks to `header` size.
- One white card (black card in dark), radius 24. Three steps as now: phone, code, new studio. Show a three-dot step indicator.
- Sign-up plan choice uses the same three price cards as the landing, small.
- The demo hint box shows only when the build really accepts any code (`SKIP_OTP`); on the live Firebase build it is absent, as now.
- "What is this?" becomes "What is Shotcut?" and returns to the landing.

### 5.3 First run (`Onboarding.tsx`) and gate screens

- "Make it *yours.*": branding form on the left, a live `Stage` on the right showing the customer's gate with the studio's own logo, name and colour. This is the first place the studio sees the white-label promise kept.
- Waiting screens in `StudioLayout.tsx` (payment pending, on hold, plan ended, closed): `header` lockup, a `StatusPill`, the Lora headline, the plan picker as three small price cards, the pay-to card, then Edit details and Sign out. Same logic, new skin.

### 5.4 The panel shell (`StudioLayout.tsx`)

The five tiles become the navigation. Addresses do not change, only labels and icons.

| Nav item | Tile | Address | Was |
|---|---|---|---|
| Home | none (house icon) | `/studio` | Dashboard |
| Events | none (calendar icon) | `/studio/events` | Events |
| Select | Select | `/studio/galleries` | Post Production |
| Poses | Poses | `/studio/poses` | Pose gallery |
| Files & Backup | Files & Backup | `/studio/drives` | Data |
| E-Album | E-Album, locked | none | new, not clickable |
| Invite + Map | Invite + Map, locked | none | new, not clickable |

- **Desktop sidebar** (240 px): `header` lockup; a studio chip (logo, name, a thin ring showing days left in the plan); the five live items as 32 px tiles with labels; a "Soon" group with the two locked tiles; then Subscription, Profile, How it works, the theme button and Sign out.
- **Phone**: bottom bar Home, Events, Select, Poses, More. Files & Backup goes under More because scanning a drive needs a computer. The top bar shows the studio chip and the Shotcut mark.
- **Whose colour?** The panel's chrome is Shotcut's crimson. The studio's own accent appears only inside previews of what its customers will see (the share preview, the branding form, the onboarding stage). Today the whole panel takes the studio's accent, which blurs "our tool" and "your brand".
- The admin "viewing as" banner and the plan-ending banner stay, restyled as thin amber bars.

### 5.5 Panel screens

Logic is untouched on every screen. Listed: what changes in layout and look.

| Screen | Design |
|---|---|
| **Home** `Dashboard.tsx` | Title "Today at *{studio}.*" · A **Needs you** list first: selections received (→ Get the chosen photos), reopen requests (`reopenAskedAt`), galleries past their deadline, pose lists waiting. Each line is one action. · Then the four counters as tiles with Lora numbers · Storage bar · Recent events, each with an 8-dot stage line instead of two pills |
| **Events** `Projects.tsx` | Table on desktop, cards on phone as now. Columns: Event, Type, Stage (8-dot line plus label), Select (`StatusPill`), Poses. Import CSV and New event in the header. The import dialog lists only the columns it really uses |
| **Event** `ProjectEditor.tsx` | Header: type and clients as the label, name in Lora. Share strip (portal link, PIN, New PIN, Open) becomes a `Stage`-styled strip so it reads as "what the customer gets". Tabs Overview, Poses, Select with ticks. The work stepper on Overview becomes the large 8-step line, crimson up to the current stage. The "saves as you type" footer pill stays |
| **Select** list `Events.tsx` | Cards with a cover strip of the first three proofs, title, `StatusPill`, chosen/quota bar, last activity, days left. The plan-days card moves to Subscription; a one-line summary stays |
| **Select** detail `EventDetail.tsx` + tabs | Tabs Upload, Share, Progress, Selection, Settings. **Upload**: the dropzone shows the RAW → proof story from the landing (NEF chip, "stays on your computer", JPG proof chip, −98%), live numbers from the queue. **Share**: link, PIN, QR and the message on the left; a phone-shaped `Stage` on the right showing the customer's gate in the studio's colours. **Selection**: the two routes (copy the originals, filter in Lightroom) as two large cards; chosen photos grid with notes |
| **Poses** `PoseGallery.tsx` | Grid of pose cards, event chips as outline pills, upload as the header action |
| **Files & Backup** `drives/*` | Drive cards: label, shelf, capacity bar (crimson above 90%), counts, tags as `StatusPill`s. Scan flow keeps its seven steps with the 4-stop header. Events view: the 3-2-1 result as three small boxes (copies, drives, offsite) filled or empty, instead of a coloured tag. The "needs Chrome or Edge on a computer" notice becomes a calm full-width note with a drive icon, not a warning colour |
| **Subscription** `Account.tsx` | Paid until, days left, proof storage as three figures; the three price cards for the next renewal; pay-to card; payments table. The duplicate profile form is removed from this page (it lives on Profile). The `brandLogo()` call moves with it so the initials logo still follows a rename |
| **Profile** `Profile.tsx` | Details and branding, with the live customer `Stage` beside the form |
| **How it works** `How.tsx` | Three sections titled with their tiles: Select in 4 steps, Events and poses, Files & Backup |

---

## 6. The customer's side

Rule kept from today: **the customer sees the studio, never us.** No Shotcut name, mark or crimson. The one exception already in the code is the optional portal banner the TTC admin can switch on per studio (`portalBanner`); see decision D2.

### 6.1 Look: the studio's stage

These pages are dark today by accident (`skinned()` in `src/lib/theme.ts` is true for every non-admin path, so the "own design" exemption never applies, and the file's own comment says the opposite). Make it deliberate: customer routes are always the stage, in both of the visitor's themes.

- Page `#0a0a0a`, with the stage glow at the top in **the studio's colour**, not crimson.
- Lora headings, DM Sans text, same radii as the panel.
- Every accent (hearts, the count pill, rings, the main button) uses the studio's colour.

**Colour safety, new logic.** Many studio accents are too dark to see on black: the sign-up default is `#1f1f22`, the demo studio is `#1f4e79`. `accentVars()` in `src/saas/theme.tsx` gains two outputs:

- `--accent-vis`: the accent lifted in lightness until it reaches 3:1 against `#0a0a0a` for fills and rings; if the accent is nearly grey (chroma under a small threshold), use white.
- `--accent-vis-text`: the same, lifted to 4.5:1, for text.

`--accent` itself still paints filled buttons, with `--accent-ink` on top as now. Cover this in `whitelabel.test.ts` with the three seed accents, pure black, pure white and a mid crimson.

Also fix on these pages: toasts called with the `'ruby'` tone (`ClientGallery.tsx`, `PoseChooser.tsx`) use the studio accent or neutral; not-found pages get the neutral title and no icon (section 2.4).

### 6.2 Select: `/gallery/:slug`, `/s/:code`, and inside the portal

| State | Design |
|---|---|
| **Gate** | Studio logo and name at the top. Cover photo in a 4:5 card with the photo count. "Your photos are *ready.*" Event title, date, "Choose by {date}". PIN boxes (one box per digit, as long as the event's PIN; the helper text stops saying "4-digit" when it is not). Optional "Who is choosing?" field. One accent button "View photos". Wrong PIN shakes the boxes and clears them; lockout shows the wait time |
| **Choosing, grid** (default) | Sticky top bar: studio chip on the left, `CountPill` "♥ 24 / 60" on the right, always visible. Chapter chips under it with `k/n`. Masonry grid at true ratios, 2 columns on phones, 3 from 768, 4 from 1100. Heart at the top right of each tile; chosen tiles get the accent ring and a filled heart. Filter pill: All, Selected, Not selected |
| **Choosing, one by one** (only when switched on) | The film's card: one photo, drag right to keep and left to pass, KEEP and PASS stamps, round ✕ and ♥ buttons under it, Undo, the album tray. Already built as `LightTable`; restyle only |
| **Photo open** | Full-screen, as now. Note chip on the photo ("crop tighter") once a note exists; the note box under the Select button |
| **Quota** | `left`: "N more to reach the album quota". `reached`: the pill fills with the accent. `over`: the pill turns amber with "N over. The studio may charge for extra pages." Picking past the quota stays allowed, as the logic says |
| **Submit** | Floating bar: quota ring, count, save state, "Submit selection". The confirm sheet shows up to five chosen photos fanned, the count, notes count and the warning that the gallery becomes view-only |
| **Submitted** | "Thank you. Your selection has gone to {studio}." Count and date. "Ask the studio to reopen" → "Request sent". Grid below, read-only, chosen photos only marked |
| **Offline** | Amber line: "Your hearts are kept on this phone." The save chip shows the same |
| **Closed, archived, paused, not ready, not switched on, not found** | One centred card each on the stage: icon, one headline, one sentence, and the WhatsApp button where the code already offers one |

### 6.3 Poses: `/poses/:code`

- Gate as above, title "Choose your *poses.*", button "See my poses".
- Grid of pose cards (1 column on small phones, 2 from `sm`, 3 from `lg`). Tap the picture to like it: accent ring, heart, "Liked" chip. "How to pose" opens under the title.
- Bottom bar: "♥ n of total liked" and "Send my choices" (the one accent button).
- Sent: thank-you card and the liked poses as a grid. No reopen, as the logic has none.
- The paused screen here has no WhatsApp button while the gallery's does. Add the same button for consistency (uses the existing `waLink`; no rule changes).

### 6.4 Shot list: `/shots/:code`

For the crew on the day, so it must work one-handed in sunlight: one pose per screen, large number and title in Lora, the picture, "How to pose", big previous and next buttons at the bottom, a grid switch at the top. Highest contrast on the page: white on black, accent only on the number.

### 6.5 Portal: `/p/:code`

- PIN screen: studio logo large, name, event name, four boxes that submit on the fourth digit (as now).
- Home: "Welcome, {name}". The 8-step work line "Where your work is". Two cards: Photo selection (count, quota, bar, choose-by date, Open gallery) and Poses (liked count or "Sent"). Documents and the WhatsApp group as plain rows under them.
- Desktop keeps the left rail; phone keeps the bottom tabs Home, Photo selection, More.
- The share message for the portal promises "schedule, payments and deliverables", but the portal has only Home, Photo selection, documents and the group link. Change the message in `links.ts` to say what is there.

---

## 7. The working preview

The preview is **the real app on a new branch**, not mock-ups. Every screen reads the same stores and runs the same rules as `paid`, so what is approved is what ships.

- Branch: `shotcut`, cut from `paid`.
- It runs on the dev server that is already up (browser-only data, any 4-digit code works) and, for a client demo, on `npm run lan:start`.
- Demo data already in the seed: studio sign-in `+91 90000 11111`; customer code `divya2rk` with PIN `4821` (portal, gallery, poses); `meera7wq` with PIN `1234`.

### 7.1 Preview board

A page at `/studio/preview`, registered only in dev builds or when `VITE_PREVIEW=true`, and only on the browser-only backend. It is a list of links, grouped, each of which first puts the demo data into a named state **by calling the real store actions**, then opens the real screen. Nothing on it is drawn by hand.

| Group | States to offer |
|---|---|
| Brand | Logo: three colourways × three lockups; the five tiles in live, soon and active states; the logo entrance |
| Landing | Light and dark; a width switch is not needed, the reviewer resizes the window |
| Studio account | Signed out · new, payment pending · active · plan ends in 5 days · ended, links still open (grace) · ended, links stopped · payment revoked · account closed · storage at 85% · storage full · not onboarded |
| Select, studio side | Draft with no proofs · uploading · open · submitted · reopen asked · closed · archived |
| Select, customer side | Gate · wrong PIN · open, under quota · quota reached · over quota · submitted · request sent · closed · archived · paused · not found · one-by-one mode on |
| Poses | Not sent · sent, none liked · some liked · sent to the studio · shot list |
| Files & Backup | No drives · never scanned · scanned · stale · missing · retired · a browser that cannot write to drives |
| Reset | "Reset demo" (`resetStudioDemo` + `resetOsDemo`) |

Store actions to use: `loginStudio`, `changePlan`, the admin payment actions, `openEvent`, `togglePick`, `setPickNote`, `submitSelection`, `askReopen`, the reopen, close and archive actions, `submitPoses`, `updateStudio`. If a state cannot be reached through an existing action, the board does not fake it; the gap is written down and raised.

### 7.2 What comes first

Round 1 is enough to judge the whole direction, and is the smallest set that does:

1. Brand kit and tokens (sections 2 and 3).
2. Landing, both themes.
3. Sign-in.
4. Panel shell and Home.
5. The customer's Select flow: gate → grid → photo → submit → submitted.
6. The preview board with the states those five screens need.

The owner reviews round 1 on a phone and a computer. Everything after it follows the approved look.

---

## 8. Rules for whoever builds this

- Start a stage only when the owner says go.
- Design and layout only. No change to store shapes, statuses, quotas, PIN rules, plan prices, link rules or upload logic, except the three small logic items this plan names: `--accent-vis` in `theme.tsx`, the theme rules in `lib/theme.ts` + the inline script in `index.html` (keep the two in step), and the wording fixes in `links.ts` / `services.ts`.
- Checks after every stage: `npm run typecheck`, `npm test`, `npm run build`. Record the test count before starting so a pre-existing failure is not mistaken for a new one.
- Do not open the site or take screenshots to test. The owner reviews by eye.
- Never run `oxfmt` (`npm run format`).
- Do not deploy, run `deploy.sh`, touch the live server or `git push` without being asked in that request.
- Tamil stays switched off on the studio side; keep every `ta` string in place.
- No paid image generation. No photographs in the brand: the logo, tiles and stage are vector and gradient. Demo photos come from the existing seed images.
- Prices always come from `useStudioStore.plans`.
- The admin keeps its own light look. Only the product name changes there.

---

## 9. Stages

| # | Stage | Main files | Done when |
|---|---|---|---|
| 0 | Branch `shotcut`; baseline typecheck, tests, build | none | Numbers recorded |
| 1 | **Brand kit**: `PRODUCT`, logo, tiles, icons, share image, favicon for Shotcut routes | `src/saas/brand.ts`, new `src/saas/brand/*`, `src/components/Icon.tsx`, `public/share-shotcut.jpg` | Logo renders in 3 tones × 3 lockups on the preview board |
| 2 | **Skin**: light token block, status pills, theme rule (landing and panel follow the visitor; customer pages always the stage) | `src/index.css`, `src/lib/theme.ts`, `index.html`, `src/saas/studio/shared.tsx`, `src/saas/os/screens/parts.tsx` | Both themes hold on every panel screen with no per-screen colour code |
| 3 | **Landing**: shared demos, light list layout, dark bento updates, pricing, end card, honesty edits | `src/saas/studio/StudioLanding.tsx` (split into `landing/*`), `services.ts`, `ServicePage.tsx` | Both themes, phone and desktop |
| 4 | **Sign-in, first run, gate screens, shell, Home** | `StudioLogin.tsx`, `Onboarding.tsx`, `StudioLayout.tsx`, `os/screens/Dashboard.tsx` | Round 1 studio side complete |
| 5 | **Customer Select** + accent safety + preview board | `src/saas/client/*`, `src/saas/theme.tsx`, `whitelabel.test.ts`, new `src/saas/preview/*`, `src/App.tsx` | **Round 1 review** |
| 6 | Rest of the panel: Events, Event, Select list and tabs, Poses, Files & Backup, Subscription, Profile, How | `os/screens/*`, `studio/tabs/*`, `studio/Events.tsx`, `EventNew.tsx`, `EventDetail.tsx`, `Account.tsx`, `drives/*` | Every address in section 5.5 |
| 7 | Rest of the customer side: poses, shot list, portal, all closed and error states | `src/saas/poses/*`, `src/saas/portal/*`, `links.ts` | Every state in 7.1 |
| 8 | Sweep: leftover old names, head tags on not-found pages, `sitemap.xml`, the demo guide, this file's status line | search for "Treasure Captures Studio", "TC Studio", "Post Production", "Pose gallery" | No old name outside history docs |

Stages 6 and 7 can run side by side after round 1 is approved. Stage 3 can run beside stage 4.

---

## 10. Decisions for the owner

Each has a default so work is not blocked. Say otherwise before the stage that uses it.

| # | Question | Default taken | Needed by |
|---|---|---|---|
| D1 | Landing theme: follow the visitor's device with a switch, or fix one of the two faces? | Follow the device, switch in the header; both built | Stage 3 |
| D2 | Should customers ever see "Shotcut by The Treasure Captures Events"? | No. White-label stays total. The admin-controlled portal banner is the only place, and its text becomes "Made with Shotcut · by The Treasure Captures Events" | Stage 7 |
| D3 | One-by-one (swipe) choosing: leave it admin-only, or let each studio switch it on in event settings? | Leave admin-only; landing says "heart", shows one-by-one as an extra | Stage 3 |
| D4 | The films show a month calendar. Build a real one in Events (the date helper exists, the screen does not), or drop it from the landing? | Drop it from the landing for now; propose the calendar as its own small job | Stage 3 |
| D5 | Landing nav: the films' "Weddings · Portraits · Albums" lead to the holding page in this build. Keep them or use Tools · Pricing · Contact · Sign in? | Tools · Pricing · Contact · Sign in, until the full website returns | Stage 3 |
| D6 | Storage line: "100 GB becomes 380 MB" does not match 1 MB proofs. Which number? | "about 2 GB", replaced by a measured figure when one real wedding has been uploaded | Stage 3 |
| D7 | Customer pages: always dark (as the films' customer view and as they render today), or a light/dark choice per studio? | Always dark | Stage 5 |
| D8 | The support WhatsApp number in the pay-to card is still the placeholder `+91 90000 00000` | Left as is; needs the real number before launch | Before launch |
