# WhatsApp setup (Cloud API)

Built 2 Dec 2026. Code: `server/src/whatsapp.ts`, `server/src/routes/whatsapp.ts`, login in `server/src/routes/auth.ts`,
admin inbox in `src/pages/admin/Messages.tsx` + `src/api/whatsapp.ts`. Tests: `server/test/whatsapp.test.ts` (fake Meta).

## What works where

| Part | Laptop with internet | Needs a public HTTPS address (VPS or tunnel) |
|---|---|---|
| Login code on WhatsApp (customer + photographer) | yes | no |
| Admin reply from `/admin/messages` | yes | no |
| Templates (`POST /api/admin/whatsapp/template`) | yes | no |
| Incoming customer messages, delivered/read ticks | no | **yes**, Meta calls `/api/whatsapp/webhook` |

Without the `WA_*` settings everything stays as before: codes appear on the admin screen for staff to read out,
and messages go through `wa.me` links.

## Steps (owner, in Meta)

1. **Meta Business account**: business.facebook.com. Business verification (Security Centre) lifts the daily
   limit; it is not needed to start testing.
2. **App**: developers.facebook.com → Create app → type *Business* → add the *WhatsApp* product. Meta gives a
   **test number** and lets you add up to 5 phones that may receive messages. That is enough to test login.
3. **Permanent token**: Business Settings → Users → System users → Add (admin) → Assign assets: the app and the
   WhatsApp account → Generate token with `whatsapp_business_messaging` and `whatsapp_business_management`.
   (The 24-hour token on the app's API Setup page also works for a first try.)
4. **Note down**: token → `WA_TOKEN`; *Phone number ID* (API Setup page) → `WA_PHONE_ID`;
   App settings → Basic → *App secret* → `WA_APP_SECRET`.
5. **Login template**: WhatsApp Manager → Message templates → Create → category **Authentication** →
   name `login_code`, language English, "Copy code" button. Approval is usually quick.
6. Optional utility templates for later (booking_confirmed, gallery_ready, payment_received) in English and Tamil.
   Each `{{1}}`, `{{2}}` is filled from `params` when sent.
7. **Real number** (go-live): a number not in use on the WhatsApp app. Add it under WhatsApp → Phone numbers,
   display name "The Treasure Capture Events", then put its Phone number ID in `WA_PHONE_ID`.
8. **Payment**: add the client's card to the WhatsApp Business Account. Meta charges per template message;
   replies within 24 hours of the customer's message are free. Check current India rates on Meta's pricing page.

## Steps (us, on the server)

1. Copy the values into `server/.env` (see `server/.env.example`). Never into the frontend `.env`.
2. Restart the server (`npm run lan:start`).
3. Admin → Messages: the header says "Live on WhatsApp".
4. Test login: on `/login`, enter a phone that has a booking and is one of the 5 test recipients. The code
   arrives on WhatsApp; the admin screen still shows it as a backup.
5. If Meta refuses (wrong token, number not on the test list, template not approved) the server logs the reason
   and the code falls back to the admin screen, so nobody is locked out.

## Webhook (after the VPS)

1. `LAN_ONLY` blocks the internet, except `/api/whatsapp/webhook` when WhatsApp is set up; that path only
   accepts calls signed with the App secret (and the verify check with `WA_VERIFY_TOKEN`).
2. In the app: WhatsApp → Configuration → Callback URL `https://<domain>/api/whatsapp/webhook`,
   Verify token = `WA_VERIFY_TOKEN` → Verify and save → subscribe to the **messages** field.
3. Testing before the VPS with a tunnel (Cloudflare Tunnel / ngrok) is possible but is a tooling change:
   ask the user first, and expose only that path.

## Automatic payment reminders to studios (built 14 Dec 2026)

Only photographer studios get these. The studios' own customers get no automatic WhatsApp (decided 14 Dec 2026).

Code: schedule and wording in `src/saas/reminders.ts`, the job in `server/src/jobs/reminders.ts` (runs every 15
minutes inside the server, sends only 10:00 to 20:00 India time), admin view on the studio page
(Admin → Photographers → a studio → WhatsApp panel). Tests: `src/saas/reminders.test.ts`, `server/test/reminders.test.ts`.

**When**
- Paid plan: 7 days and 1 day before it ends (`studio_renewal`), then on the day it ends and 3, 7, 14 and 30 days
  after (`studio_payment_due`). Paying again starts over from the new end date.
- Payment revoked: 3, 7, 14 and 30 days after (`studio_payment_due`). Not on the day: staff send the "on hold"
  message by hand when they revoke.
- Not sent to pending sign-ups or cancelled studios, or to a studio where admin turned the switch off.
- Each step goes out once (table `reminders`). If the server was off, only the current step is sent, never a
  backlog. A refused send is tried again the next day, three times at most, and shows as failed in the WhatsApp
  inbox and on the studio page. After the 30-day one, staff follow up by hand.

**Turn on**: approve the two templates below, then in `server/.env` set `WA_REMINDERS=on` and restart. Other
names can be set with `WA_REMIND_RENEWAL_TEMPLATE` and `WA_REMIND_DUE_TEMPLATE`. Each template needs an English
(`en`) and a Tamil (`ta`) version under the same name; the studio's language picks one. Category: **Utility**.

`studio_renewal`: {{1}} first name, {{2}} studio name, {{3}} end date, {{4}} amount
> Hi {{1}}, the Treasure Captures Studio plan for {{2}} ends on {{3}}. Renew for {{4}} by UPI or bank transfer to keep your galleries and client links running, and reply here once paid. Thank you — The Treasure Captures Events

> வணக்கம் {{1}}! Treasure Captures Studio-ல் {{2}} கணக்கின் திட்டம் {{3}} அன்று முடிகிறது. கேலரிகளும் வாடிக்கையாளர் இணைப்புகளும் தடையின்றி இயங்க {{4}} செலுத்தி புதுப்பிக்கவும் (UPI அல்லது வங்கிப் பரிமாற்றம்). செலுத்திய பின் இங்கே பதில் அனுப்புங்கள். நன்றி — The Treasure Captures Events

`studio_payment_due`: {{1}} first name, {{2}} studio name, {{3}} amount
> Hi {{1}}, the Treasure Captures Studio account for {{2}} is on hold because {{3}} is due. Pay by UPI or bank transfer and reply here, and we will switch it back on right away. Thank you — The Treasure Captures Events

> வணக்கம் {{1}}! Treasure Captures Studio-ல் {{2}} கணக்கு கட்டணம் நிலுவையில் இருப்பதால் நிறுத்தி வைக்கப்பட்டுள்ளது. {{3}} செலுத்த வேண்டும் (UPI அல்லது வங்கிப் பரிமாற்றம்). செலுத்திய பின் இங்கே பதில் அனுப்புங்கள்; உடனே மீண்டும் இயக்குகிறோம். நன்றி — The Treasure Captures Events

If a template's wording changes on Meta, change `reminderMessage` in `src/saas/reminders.ts` to match (that text
is what the logs show).

## Not built yet
- Template picker in the admin compose box (the server route exists; needs the approved template names).
- Automatic sends on stage changes / payments still use the `wa.me` outbox; switch them to templates once
  those templates are approved.
- Media (photos, PDFs) in replies.
