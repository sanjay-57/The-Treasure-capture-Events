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

## Not built yet
- Template picker in the admin compose box (the server route exists; needs the approved template names).
- Automatic sends on stage changes / payments still use the `wa.me` outbox; switch them to templates once
  those templates are approved.
- Media (photos, PDFs) in replies.
