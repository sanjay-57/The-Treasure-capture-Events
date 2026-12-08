# Workflow audit and fix plan, 3 Dec 2026

The whole site was tested against a separate copy of the LAN server (port 8799, demo data, its own data folder), with headless Chromium at phone and desktop widths and direct API calls. Five areas were covered: booking, the customer dashboard, admin and payments, the photographer studio with its customers' links, and the storage manager with a check of which studio tools the main admin lacks. Nothing in the repo was changed during testing.

Tests: `npx vitest run` passes 303 and fails the 6 known pricing tests; `npm --prefix server test` passes all 34.

Severity: **B** blocker · **M** major · **m** minor · **p** polish.

---

## 1. What needs correcting

### 1.1 Security and access (fix before any real customer or photographer uses the site)

| # | Sev | Problem | Where |
|---|---|---|---|
| S1 | B | **Project gallery opens without the PIN.** `GET /api/gate/<project code>` returns the gallery's own `code`; a project gallery has no PIN of its own, so `POST /api/auth/gate {code}` with no PIN gives every photo and lets you heart them. | server/src/routes/auth.ts:141-162, src/saas/os/store.ts:188 |
| S2 | B | **One studio can attach another studio's gallery.** `galleryEventId` is not a protected key, so `updateProject(mine, {galleryEventId: theirs})` + own PIN shows the other studio's photos, picks and client phone. | server/src/policy/actions.ts:32-33, policy/scope.ts:59 |
| S3 | M | **Private details before the PIN.** The pre-PIN gate reply includes the client's phone, venues and times, payment milestones, pose answers, notes and the WhatsApp group invite link. | server/src/routes/auth.ts:151-160 |
| S4 | M | **Lapsed or unpaid studios are only blocked in the browser.** Over the API an unpaid or cancelled studio can still create projects and events, and its customers can still pick and load photos. | server/src/policy/actions.ts:107,159, server/src/routes/media.ts |
| S5 | M | **The server checks no stage or arguments on customer actions.** It accepts hearts after submit or at the enquiry stage, a submit at enquiry, `sheets: 9999`, `rating: 99`, and pose titles typed straight into the crew's WhatsApp. | server/src/policy/actions.ts:75-82, src/lib/store.ts:717-747 |
| S6 | M | **A disabled admin stays signed in** (sessions never re-check `disabled`). There is also no way to re-enable an admin. | server/src/auth/sessions.ts:17 |
| S7 | M | **"Reset demo data" is in the LAN admin menu.** One confirm wipes every real order and payment, with no backup first. | src/pages/admin/AdminLayout.tsx:470 |
| S8 | m | **Enquiries are barely checked by the server.** It allows any date (including inside the 15 days), contact-only events, any `distanceKm` (which sets the travel charge), and stores the phone number unnormalised. | server/src/policy/actions.ts:192 |
| S9 | m | **A crafted login link breaks the page:** `/login?next=/\example.com` gives a blank page. | src/pages/Login.tsx:72-75 |
| S10 | — | **The testing switch is still on.** The uncommitted `SKIP_OTP = true` (src/api/mode.ts) and `FIXED_CODE=1234` (server/.env) must be off before real use. | |

### 1.2 Money and billing

| # | Sev | Problem | Where |
|---|---|---|---|
| P1 | B | **Totals can go negative.** The package saving still applies after items are removed, and the discount is not clamped. A test order reached −₹32,964, and the customer was told "Fully settled. Thank you!" This is behind the 6 failing pricing tests. | src/lib/pricing.ts:142,181 |
| P2 | M | **Overpayment disappears** (the balance is clamped to 0, with no credit or refund line). The seed data already hides ₹55,839. | src/lib/store.ts:345 |
| P3 | M | **No refund or void, only delete.** The audit log keeps no amount; removing an adjustment has no confirm. | store.ts:682, server/src/routes/data.ts:42, admin/Billing.tsx:424 |
| P4 | M | **Any billing edit (GST, discount, adjustment) re-prices the whole order at today's catalogue rates**, with no warning. | store.ts:583-596,700-703 |
| P5 | M | **The album upgrade cost and the "extra sheets" for picking over the quota are never billed.** | dashboard/Album.tsx:145, store.ts:725 |
| P6 | M | **Photographer plans: Revoke then Paid double-counts the term.** | src/saas/store.ts:355-369 |
| P7 | M | **Photographers are told to pay by UPI but never shown a UPI ID or bank details.** | src/saas/studio/Account.tsx:33,97, StudioLayout.tsx:33 |
| P8 | M | **No trial** (a new studio waits at a payment wall). There is also **no storage limit**: usage is shown with no plan cap, and uploads are never refused. | StudioLogin.tsx:31, Account.tsx:22 |
| P9 | m | **"Receipt sent on WhatsApp" is false** (it only goes to the outbox). There is no per-payment receipt for our orders. | admin/Billing.tsx:78 |
| P10 | m | **Customers see the draft quotation and "Balance due" before admin sends it.** | dashboard/Billing.tsx |
| P11 | m | **Invite-unlock sales (₹1,500) are not recorded anywhere.** The unlock salt ships in the browser bundle. | src/lib/inviteUnlock.ts |
| P12 | m | **Order numbers come from `170 + orders.length`:** gaps now, duplicates after an import or delete. Invoices lack GSTIN, SAC and the CGST/SGST split. | store.ts:519 |
| P13 | m | **The WhatsApp quote shows "Crew: ₹-10,464".** Package saving needs its own line. | store.ts:557 |

### 1.3 Our own customers (/dashboard) and album selection

| # | Sev | Problem | Where |
|---|---|---|---|
| C1 | B | **Every customer sees the same stock photos.** `useProofs()` returns a fixed list, and admin has no way to upload a customer's real photos. Selection, album, e-album and family link all use stock frames. | src/pages/dashboard/shared.tsx:74-77, admin/OrderDetail.tsx:825 |
| C2 | M | **A phone with several bookings only ever opens the first one,** and there is no switcher. | src/api/sync.ts:102-104 |
| C3 | M | **"Demo controls" (Simulate next stage, Reset) show to real customers.** In LAN mode they toast "moved" then fail with a 403. The DemoSwitcher does the same. | dashboard/Track.tsx:93,402-412, DemoSwitcher.tsx:40 |
| C4 | M | **A submitted selection can never be reopened.** The page tells the customer to "message the studio and we'll reopen it", but admin has no button. | dashboard/Photos.tsx:61 |
| C5 | M | **At Delivered there is nothing to download** (originals, online gallery, video), and the overview copy still says "with our album designers". | dashboard/Overview.tsx:46,223 |
| C6 | m | **Toasts and navigation fire before the server answers,** so the customer sees "Saved" then "Not allowed". | Album.tsx:151, Review.tsx:129, proofing.tsx:76, Poses.tsx:136 |
| C7 | m | **The photo quota equals the album sheet count** (25 sheets = 25 photos). Probably too low; confirm with the client. | shared.tsx:46 |
| C8 | p | **Invite footer says "The Treasure Captures".** | src/pages/invite/story/sections.tsx:56 |

### 1.4 Booking and enquiries

| # | Sev | Problem | Where |
|---|---|---|---|
| E1 | M | **The Contact form sends only name and phone.** Event, district, date and message never reach the studio. | src/pages/Contact.tsx:315-321 |
| E2 | M | **In LAN mode the lead popup comes back after it is sent,** and booking and Contact lose the name and phone prefill. | LeadPopup.tsx:70, src/api/remote.ts |
| E3 | M | **Baby shoot (contact-only) can be booked through `/contact?brand=cradle`.** | Contact.tsx:393, book/Event.tsx:72 |
| E4 | M | **Invite reads "X weds Family" for birthdays.** Engagement, reception and pre-wedding ask for one name only. | MandatoryEnquiryInvite.tsx:67, InviteDetailsCard.tsx:76, book/Details.tsx:192 |
| E5 | M | **The post-booking overlay says "We have reserved your date"** for an unconfirmed enquiry. It also shows "Muhurtham 06:30" when no time was given, and falls back to Madurai as the venue and today's date when those are empty. | MandatoryEnquiryInvite.tsx:19,69-71 |
| E6 | m | **The Today, Tomorrow and weekend date chips ignore the 15-day lead time.** | ui.tsx:577-580, book/Venue.tsx:686 |
| E7 | m | **"Choose Silver/Gold" on Services and Landing forgets the package.** | Services.tsx:727, Landing.tsx:176 |
| E8 | m | **A server failure on submit shows "Something is missing — check the form".** | book/Details.tsx:420 |
| E9 | m | **Commercial still shows Bronze/Silver/Gold.** The spec says two monthly plans, as an enquiry. | meeting-notes §9 |
| E10 | p | **Small booking issues:** <br>• Confirmed.tsx (and its lamp) is never reached. <br>• WhatsApp links have no prefilled text. <br>• "Madurai & 8 Districts" is English-only and the count is off. <br>• The popup accepts any 10+ digits. <br>• The Contact date `min` uses the UTC date. | |

### 1.5 Admin

| # | Sev | Problem | Where |
|---|---|---|---|
| A1 | M | **No way to edit an order's client or event details, cancel an order or mark it lost.** Moving a stage back always messages the customer. | admin/OrderDetail.tsx |
| A2 | m | **Admin sees a count of chosen photos but not which ones.** | OrderDetail.tsx:930 |
| A3 | m | **The photo-picker choice for our orders is saved only on the admin's device.** | CustomerControls.tsx:133 |
| A4 | p | **Small admin issues:** <br>• "1 months · 1 studios". <br>• Negatives shown as "₹-x". <br>• Cart steppers and crew pills are too small to tap on a phone. | |

### 1.6 Photographer studio and their customers' links

| # | Sev | Problem | Where |
|---|---|---|---|
| L1 | M | **Hearts tapped offline are lost while the screen says "Saved".** The sync queue never resends them. | src/saas/client/hooks.ts:22, syncQueue.ts |
| L2 | M | **After 5 wrong PINs the whole wedding Wi-Fi is locked out for 15 minutes,** and is told "PIN doesn't match" even for the right PIN. | src/api/auth.ts:59 |
| L3 | M | **The Gallery tab shows a second, empty "PIN (optional)" field** that does nothing. | os/screens/project/GalleryTab.tsx:98 |
| L4 | M | **"Save & Close" drops what was typed in the quota and deadline form.** | os/screens/ProjectEditor.tsx:36 |
| L5 | M | **A mistyped gallery code shows our own 404 page with "Book a date"** under a white-label link. | src/saas/client/GalleryRoute.tsx:21 |
| L6 | m | **Reopen problems:** <br>• It shows on galleries that are already open. <br>• It shortens the deadline. <br>• It leaves the stage at "Selection received". | studio/tabs/SelectionTab.tsx:111 |
| L7 | m | **"Selection sent" shows even if the server refused it.** | client/ClientGallery.tsx:140 |
| L8 | m | **One PIN doesn't open all three links on the same phone;** /gallery asks again. | client/session.ts:37 |
| L9 | m | **The poses page doesn't update when the photographer sends poses;** the customer has to reload. | poses/PoseChooser.tsx |
| L10 | m | **No "who is choosing" name in the portal's own gallery.** | |
| L11 | p | **Copy issues:** <br>• "0 / 150 Being prepared picked". <br>• One section has three names (Post Production / Events / Your galleries). <br>• The default quota of 250 goes into WhatsApp. <br>• The logo is mandatory at signup. <br>• The paused page has no studio branding. | |

### 1.7 Storage manager (drives)

| # | Sev | Problem | Where |
|---|---|---|---|
| D1 | B | **The file catalogue lives only in the browser that scanned it.** The server endpoints exist but nothing calls them. On another laptop, or after clearing the browser, the catalogue is gone. `storage.persist()` is never requested. | src/saas/scan.ts:688,740, server/src/routes/drives.ts |
| D2 | M | **A scan can silently delete catalogue rows.** Unreadable folders, or picking a subfolder, count as "deleted". | scan.ts:593,688-690 |
| D3 | M | **Renamed or moved folders lose their EXIF and fingerprints** (the match is by path only). | scan.ts:117-131 |
| D4 | M | **Firefox and Safari never recognise a drive** (the marker file is ignored), so re-adding it makes duplicates. | scan.ts:519-523 |
| D5 | M | **Verify gives a count but not which files changed,** and it overwrites the old fingerprint. | scan.ts:722,825-827, ScanFlow.tsx:296 |
| D6 | M | **No view of which drives hold an event, or how many copies or offsite copies exist.** "Only copy" counts retired drives as backups. | DriveDetail.tsx:228,264 |
| D7 | m | **Search and duplicates load every row into memory** (about 250 MB at 500k files). | data.ts:22-27 |
| D8 | m | **Search caps at 500 before sorting** (it shows the first drives only) and has no "show more". | scan.ts:277 |
| D9 | m | **"1 TB" shows as "931 GB".** | data.ts:65 vs usage.ts:84 |
| D10 | m | **"Missing" is set by hand only.** There is no last-seen date. | scan.ts:313 |
| D11 | p | **Small drive issues:** <br>• "saved here" wording. <br>• No file list inside a folder. <br>• "1 files". <br>• Seed Drive A shows 1.5 TB used with 0 files. <br>• No CSV export before delete. <br>• Renaming a drive doesn't update its marker. | |

### 1.8 Studio features missing from our own admin and customer side

| Feature | Studio | Our admin | Our customer |
|---|---|---|---|
| Upload proofs (2048 px, watermarked, retry queue) | ✔ | ✘ | ✘ (stock) |
| Customer sees photos while they upload | ✔ | ✘ | ✘ |
| Which photos were chosen, live | ✔ | count only | ✔ |
| Several family members choosing, with names | ✔ | ✘ | ✘ (one account) |
| Notes on each photo | ✔ | ✘ | ✘ |
| Quota you can edit; deadline and countdown | ✔ | ✘ | ✘ |
| Lock / reopen | ✔ | ✘ | locks only |
| Link + PIN + QR + WhatsApp text | ✔ | generic WhatsApp | login only |
| Lightroom list, find and copy chosen RAWs | ✔ | ✘ | — |
| Watermark burned into previews | ✔ | — | CSS overlay only |
| Activity timeline | ✔ | WhatsApp log only | — |
| Storage manager | ✔ | ✘ | — |
| Pose chooser | ✔ | ✔ | ✔ |

Things we have that the photographers' customers lack: album spec picker, delivered e-album, magazine cover picker, the "over quota may cost extra" warning, automatic WhatsApp at each stage, and deadline reminders.

---

## 2. Plan

The order is: close the holes first, then fix the money, then make our own orders use the real photo pipeline, then the storage manager, then the softer UX. Each phase ends with typecheck, build, both test suites, and a short scripted run against a QA server (port 8799, not the real database).

### Phase 1: Lock it down (security). ✅ Done 3 Dec 2026 (not committed)
Built: S1–S9, plus C3 (demo controls hidden in LAN mode) and the lock-out and offline messages on the PIN screen (part of L2). Tests are in `server/test/security.test.ts` (11 new); the server suite passes 45 of 45.
Changed: `server/src/policy/actions.ts`, `policy/scope.ts`, `routes/auth.ts`, `routes/admin.ts`, `auth/sessions.ts`; `src/api/auth.ts`, `src/api/remote.ts`, `src/pages/Login.tsx`, `src/pages/admin/AdminLayout.tsx`, `src/pages/admin/Server.tsx`, `src/pages/dashboard/Track.tsx`, `DashboardLayout.tsx`.
Behaviour changes to know:
- A project's gallery always needs the **project** PIN, even through its old `/s/<code>` link. The demo `/s/demo4821` now takes 4821.
- Unpaid, paused or cancelled studios can still edit their profile and choose a plan, and nothing else.
- Customer links close when the 7 grace days run out.
- "Reset demo data" is gone from the admin menu on the real server. The API now needs `confirm: "RESET"` and takes a backup first when BACKUP_DIR is set.
- New enquiries store the phone as `+91 XXXXX XXXXX`.
Still open from this phase: S10 (switch off SKIP_OTP and FIXED_CODE at release).

### Side job, done 3 Dec 2026: both names and birthday invitations
- **E4 and E5 fixed:**
  - Every couple event asks for two names.
  - Only a wedding says "weds".
  - The overlay says "date pencilled in".
  - The time shows only when one was given.
  - The venue falls back to the address, then the district.
- **C8 fixed:** the invite footer now says "The Treasure Capture".
- **Four birthday designs** in `src/pages/invite/story/birthday.tsx`:
  - Little Thottil (free, first birthday)
  - Balloon Pop (free, kids)
  - Neon Night (premium)
  - Manivizha (premium, 60th/70th/80th)
- The builder has a Wedding/Birthday switch, and `/invitations?occasion=birthday` opens it on Balloon Pop.
- **Open:**
  - Puberty, naming and ear piercing have no invite design yet; their overlay shows a summary card.
  - Engagement and reception still open the wedding-worded 3D scene.

### Phase 1 plan (kept for reference)
- **S1 and S3:** gate a project gallery with the project PIN only. The pre-PIN reply becomes a whitelist (studio brand, name, title, date, cover, theme), with no codes, phones, payments or links.
- **S2:** in policy, `galleryEventId` must belong to the same studio, and `gateEvent` checks `event.studioId === project.studioId`.
- **S4:** one `studioLive(studioId)` check (based on `deriveStatus`, keeping the 7-day grace) used in policy `allow` for studio writes, in the gate, and in `/media`.
- **S5 and S8:** stage guards and argument shapes for every customer action, with pose titles built on the server from plan ids. Enquiry checks cover the lead time, `bookable`, a `distanceKm` cap and phone normalising.
- **S6:** delete an admin's sessions on disable; add re-enable.
- **S7:** hide Reset in LAN mode; if kept for the demo, require typing a phrase and take a backup first.
- **S9:** check `next` with `new URL(raw, origin).origin`.
- Server tests for each hole (gate without PIN, cross-studio gallery, lapsed studio, out-of-stage actions).
- Turning off S10 is a release step, done at the same time as the VPS move.

### Phase 2: Money correct. ✅ Done 3 Dec 2026 (not committed)
Built: P1, P2, P3, P4, P6, P7, P9, P10, P12 (numbering and GST fields), P13, and the GST on/off switch. Not built: P5 and P11 (album-upgrade billing is parked; invite sales were not in this round). Tests: `src/lib/money.test.ts` (20) and `server/test/money.test.ts` (2).
Changed: `src/lib/pricing.ts`, `src/lib/store.ts`, `src/components/InvoiceDoc.tsx`, new `src/pages/admin/MoneyTools.tsx`, `admin/Billing.tsx`, `admin/OrderDetail.tsx`, `admin/Orders.tsx`, `admin/Cms.tsx`, `dashboard/Billing.tsx`, `dashboard/Overview.tsx`, `src/saas/store.ts`, `src/saas/types.ts`, `saas/studio/{shared,Account,StudioLayout}.tsx`, `admin/photographers/{helpers.ts,StudioDetail.tsx}`, `server/src/routes/data.ts`.
Behaviour changes to know:
- **The 6 failing pricing tests still fail.** They are not caused by P1. Since the 27 Nov prices (portrait hour ₹1,500, ritual candid ₹2,500), Silver's items add up to ₹19,499 against its ₹19,999 price, and Gold's to ₹33,499 against ₹29,999 (saving ₹3,500, not ₹4,000). The meeting notes left this for the user to re-price. Until then Silver shows a "+₹500 package saving" line.
- A package missing one of its main items has no package saving. No discount takes a bill below ₹0: the one that would is capped, and the invoice line says so.
- Paying more than the balance asks first; the extra shows as "Credit / refund due" for admin, the customer and in the WhatsApp receipt.
- Payments are never deleted. Admin can **void** an entry (a reason is required; it stays struck through in the admin ledger and leaves the totals) or record a **refund** (a reason is required; it has its own voucher number). The server audit row keeps the amount, mode and reason.
- Discounts, extras and GST changes keep the item prices the quote was made with; only "Save & re-quote" re-prices.
- **GST is off by default** (Settings → Catalogue prices → GST). When on, new quotes carry the rate, the invoice splits CGST/SGST, and the GSTIN/SAC typed there are printed. The SAC code is not filled in yet (question 6).
- Each payment has a receipt number (`TTCS-2026-0142/R2`) and a printable receipt; the customer can print theirs from /dashboard/billing.
- New bookings are numbered per financial year (April–March) from the highest number already used: `TTC-2026-0163`, not `170 + order count`.
- Customers see "Your quote is being prepared" (no invoice, balance or pay details) until admin sends the quote or records a payment.
- Revoking a photographer's payment voids its latest term, so paying again isn't counted twice. The studio pay screens show TTC's UPI ID and bank details from Settings.
- Demo seed payments are trimmed to the bill.
- Still open: the studio pay screens' WhatsApp button goes to `TTC_SUPPORT_WA = +91 90000 00000`, a placeholder.

#### Phase 2 plan (kept for reference)
- **P1:** the package saving applies only while the package is intact; clamp the discount to the subtotal; floor the total at 0. This makes the 6 failing tests pass.
- **P2:** show "Credit / refund due" everywhere (admin, customer, WhatsApp), and warn before recording more than the balance.
- **P3:** replace delete with refund/void entries that need a reason; the audit log stores amount, mode and admin.
- **P4:** GST, discount and adjustments apply to the frozen line items; only "Save & re-quote" re-prices.
- **P5:** saving the album adds a pending adjustment that admin approves.
- **P6:** revoke voids the latest term.
- **P7:** show the UPI ID and bank details on the studio pay screens.
- **P9:** fix the receipt wording; add a printable payment receipt.
- **P10:** "Quote being prepared" until it is sent.
- **P11:** log the invite sale when a code is made.
- **P12:** a server counter for order numbers per financial year, plus the GST fields on invoices.
- **P13:** give package saving its own line in the WhatsApp quote.

### Phase 3: Our orders on the real photo pipeline. ✅ Done 4 Dec 2026 (not committed)
Built:
- **S4, C1:** each order can have a gallery (`order.galleryEventId`) under a house studio `st_ttc` (`src/saas/house.ts`). The house studio has no phone and no cap, and is hidden from the photographers' admin lists.
  - OrderDetail has a gallery panel reusing the studio Upload, Share, Selection and Progress tabs.
  - `/dashboard/photos`, `/album`, `/album/view` and `/e/album` (family link, PIN) use the real photos. Stock frames show only while an order has no gallery.
  - A submit in the gallery moves the order to album customisation; reopening moves it back without a message.
- **A2:** chosen photos with names and notes, plus a Lightroom export.
- **A3:** the picker choice is saved on the order.
- **C4:** Reopen.
- **Family share:** link, PIN and QR.
- **Photo quota:** editable per order (`photoQuota`). The default is unchanged (album sheets, or 24), with an admin hint "to confirm with client".
- **C2:** a "Your bookings" switcher.
- **C3:** already hidden in LAN mode (Phase 1).
- **C5:** pendrive Not ready / Ready / Handed over. Admin sets it; the customer sees it on Overview and Track.
- **C6:** toasts wait for the server (`src/api/saved.ts`).
- **A1:**
  - edit details, cancel, mark lost and reopen (each with a reason and history);
  - a stage moved back can go without a message;
  - cancelled and lost orders leave active lists and totals; a "Cancelled & lost" filter shows them.
- **Storage manager for our drives:** admin opens `/studio/drives` as the house studio.

Open:
- the photo quota per package (C7);
- should Reopen message the customer;
- the house studio's name, accent and watermark;
- a cancellation fee or refund rule;
- whether money on cancelled orders stays in "Collected" (it does now);
- WhatsApp on a pendrive status change (none now);
- the cover picker still uses stock frames;
- the gallery must be opened from the Share tab, not automatically at "Select photos".

Tests:
- `server/test/{ttcGallery,orders}.test.ts`
- `src/lib/{orderGallery,orderAdmin,familyAlbum}.test.ts`
- `src/api/{orderPick,saved}.test.ts`

#### Phase 3 plan (kept for reference)
This is backend-plan item **S4, "TTC as tenant one"**. It removes C1 and closes most of the parity table.
- Give each order a gallery, reusing the studio's proofs, media upload, watermark and picks.
- Add an Upload tab in admin OrderDetail (the studio UploadTab, reused).
- /dashboard/photos, /album, /album/view and /e/album read the order's real proofs; stock frames stay only in mock mode.
- Admin sees the chosen photos list, notes, an editable quota and deadline, reopen (C4), a Lightroom export, and a share link + PIN + QR for family members, who choose with names.
- Also in this phase:
  - an order switcher (C2);
  - demo controls hidden in LAN mode (C3);
  - a Delivered section with download links (C5);
  - await before toasts (C6);
  - edit, cancel and mark-lost on orders, plus "move back without messaging" (A1);
  - the picker choice saved on the order (A3).

### Phase 4: Storage manager. ✅ Done 3 Dec 2026 (not committed)
Built: D1 (with D7/D8 search on the server in LAN mode), D2, D3, D4, D6, D9, D10, D11. Not built: D5 (Verify file list), the Duplicates tab still loads rows into the browser, seed "Drive A" still shows 1.5 TB with 0 files, and our own admin's storage manager (needs Phase 3). Tests: 25 new in `src/saas/{scan,drives/copies,drives/catalogue,drives/data}.test.ts` and `server/test/drives.test.ts` (4).

**Leftovers, done 4 Dec 2026 (not committed):**
- **D5 Verify list.** The done step lists files under five headings: changed inside, could not be read, gone, size or date changed, and new. It offers a CSV and an "I changed them: accept" button. The old fingerprint is kept (the new reading waits in `fpNow`) until it is accepted. The drive page shows any files still waiting.
- **Duplicates on the server** in LAN mode: `GET /api/drives/:driveId/duplicates`, paged, own studio only. Local mode uses `duplicateGroups`. Files without a fingerprint group by name and size.
- **Seed Drive A** is "added, not scanned yet": 0 used, and its tag reads "Never scanned".
- **D11:** "1 files"-style plurals fixed. The other bullets were already done.
- **Tests:** 3 Verify tests plus the duplicates test in `src/saas/scan.test.ts`, and a cross-studio duplicates test in `server/test/drives.test.ts`.
- **Still open:** our own admin's storage manager, which comes with Phase 3.
Changed: `server/src/routes/drives.ts`, `src/App.tsx`, `src/saas/{scan,types,usage}.ts`, `src/saas/drives/*`; new `src/saas/drives/{catalogue,copies}.ts`, `EventsView.tsx`.
Behaviour changes to know:
- LAN mode: scans upload the catalogue to the server 2,000 rows at a time; a browser with no rows (new laptop, cleared data) reads them back. A failed upload doesn't stop the scan; it retries later. `storage.persist()` is requested.
- A studio could overwrite another studio's catalogue rows by id; uploads now need ids of the form `driveId:path`.
- Unreadable folders keep their rows; scanning a subfolder only touches that folder; moved or renamed files keep their EXIF and fingerprints (matched on name + size + date); a rescan that would remove more than 20% asks first ("Keep them / Remove them"; closing keeps them).
- Firefox and Safari read `.tce-drive.json`, so re-adding a drive no longer duplicates it.
- New Events view at `/studio/drives/events`: drives per event, copies, offsite copies, 3-2-1 badge. A copy is an in-use drive (not retired or missing) holding at least 90% of the event's media. Drives have an "offsite" switch.
- Last-seen date per drive; "Not seen in 30 days" tag. CSV export per drive (also in the delete dialog). Folders list their files.
- Sizes everywhere use decimal units (1 TB, not 931 GB).
- Not tried in a browser yet: the 20% confirm, Firefox/Safari marker reading and the Events page are checked by types and unit tests only.

#### Phase 4 plan (kept for reference)
- **D1:** push the catalogue to the server in batches of 2000 rows from scan pass 1 and 2; read from the server when local storage is empty; search on the server (fixes D7 and D8); request `storage.persist()`.
- **D2 to D5:** safe scans:
  - unreadable folders keep their rows;
  - confirm when more than 20% of files would be removed;
  - match moved files on name + size + date and keep their metadata;
  - read `.tce-drive.json` on Firefox and Safari;
  - Verify lists the changed files, exports them, and keeps the old fingerprint.
- **D6:** an "Events" view across all drives: event or client → the drives that hold it, copy count, offsite count, a 3-2-1 badge, and a link to the gallery or project. Retired drives don't count as copies.
- **D9 to D11:** decimal TB, a last-seen date with automatic "not seen in 30 days", files inside the folder tree, CSV export, and fixed wording.
- Offer the same storage manager in our own admin for our drives (TTC as tenant one, after Phase 3).

### Phase 5: Booking and lead fixes. ✅ Done 4 Dec 2026 (not committed)
Built:
- **E1:** Contact sends the event, district, date and message. Admin Leads shows them, includes them in the CSV and prefills "Start booking". The server's `captureLead` rule now checks every field.
- **E2:** in LAN mode the lead is also kept on the device, so the popup stays closed and the prefill works.
- **E3:** a baby shoot can't enter a draft or an order. Contact still takes the enquiry but hides "instant quote".
- **E5:** already fixed in f408f17.
- **E6:** the date chips follow the 15-day lead time. Weekend chips move to the first allowed weekend and show its date.
- **E7:** `?tier=` carries Silver/Gold from Services and Landing into the booking.
- **E8:** a failed submit says "Your enquiry was not sent".

Open: **E4** (owner's decision) and **E9** (commercial plans deferred).

Tests: `src/lib/{phone,dates,store}.test.ts`, `src/api/remote.test.ts`, `server/test/leads.test.ts`.

#### Phase 5 plan (kept for reference)
- E1 to E10: listed above, each a small change.
- E4 needs a decision (see below).

### Phase 6: Photographer onboarding and customer-link UX. ✅ Done 4 Dec 2026 (not committed)
Built:
- **P8 storage cap:** an optional cap per plan in GB, empty (unlimited) until admin sets it on Plans. It is enforced in the upload queue (the file is kept for Retry) and on the server (413 `storage_full`). Account shows "used / cap". The trial stays parked.
- **L1:** hearts, notes and pose answers queue offline (`src/api/outbox.ts`) and are resent in order. The gallery shows "Offline · not saved yet" until the server confirms, and submit waits for the queue.
- **L2:** PIN errors say why: locked (and for how long), offline, paused, or wrong.
  - One IP is locked after 10 wrong PINs in 15 minutes, and only that IP.
  - Each PIN allows 30 wrong tries an hour and 50 a day across all phones.
  - The PIN route allows 60 requests a minute.
- **L3–L10:**
  - L3: the empty PIN field is hidden.
  - L4: Save & Close keeps the quota and deadline.
  - L5: a white-label "not found" page.
  - L6: Reopen fixed.
  - L7: already fixed.
  - L8: one PIN opens all three links.
  - L9: poses update live.
  - L10: "Choosing as {name}".
- **L11:**
  - The "preparing" card.
  - "Post Production" everywhere.
  - No default quota in the WhatsApp text (`quotaFromDefault`).
  - The logo is optional at signup (initials instead).
  - A branded paused page.

Open:
- 4-digit vs 6-digit PIN (business decision).
- Real cap numbers per plan (admin sets them).
- The gallery itself still shows the default quota.

Tests:
- `server/test/limits.test.ts`
- `src/api/outbox.test.ts`
- `src/saas/client/pin.test.ts`
- `src/saas/usage.test.ts`

#### Phase 6 plan (kept for reference)
- Trial state and storage limits enforced on upload (P8).
- Offline heart queue with a visible "offline / not saved" indicator (L1).
- Real 429 and network messages (L2).
- The remaining L3 to L11 items.

### Phase 7: Polish. ✅ Done 4 Dec 2026 (not committed)
Built:
- **E10:**
  - Confirmed.tsx is reached after the e-invite overlay.
  - WhatsApp links are prefilled (`src/lib/phone.ts`).
  - The district count comes from the data.
  - The popup takes Indian mobiles only.
  - The Contact date uses the local day.
- **A4:**
  - Plurals fixed (Plans, Studios, Team, Poses).
  - "−₹x" on the Overview counters.
  - 44 px tap areas on the order-card pills and the crew buttons.
- **L11 and D11:** see Phases 6 and 4.

#### Phase 7 plan (kept for reference)
- E10, A4, L11 and D11 copy and tap targets.

---

## 3. Decisions

**Answered 3 Dec 2026:**
- Trial: parked.
- Couple events: ask for **both names**. Build more **birthday invitations**.
- Final delivery: **pendrive**, so C5 becomes a "pendrive ready / handed over" status, not download links.
- GST: not charged on our orders yet, so make it an **on/off toggle** (off by default) in Phase 2.

**Still open:** photo quota per package, album-upgrade billing, commercial plans. These are also in the client question sheet.

**Original questions:**
1. **Trial length:** the client's PDF says 1 week for the first 5 studios; you said 1 month.
2. **Photo quota for our customers:** keep "one photo per album sheet" or set a number per package?
3. **Album upgrade and over-quota photos:** bill them automatically, or only flag them for admin?
4. **Couple events other than weddings** (engagement, reception, pre-wedding): ask for both names? For birthdays and other single-person events, which invite design (or none)?
5. **Final delivery:** where do originals and video live for download (B2 links after the VPS move, Google Drive links pasted by admin, or WhatsApp only)?
6. **Invoices:** GSTIN and SAC code to print, and whether to split CGST and SGST.
7. **Commercial:** the two monthly plan names and prices.
