# Studio sign-in by Firebase SMS OTP

Photographers sign in at `/studio/login` with their mobile number and a 6-digit code sent by SMS from Google Firebase.

## How it works

1. **Browser** (`src/api/firebase.ts`, `src/saas/studio/StudioLogin.tsx`): an invisible reCAPTCHA runs, then `signInWithPhoneNumber` sends the SMS, and `confirm(code)` checks it with Firebase. The browser then sends Firebase's ID token to our server and signs out of Firebase again.
2. **Server** (`POST /api/auth/firebase`, `server/src/auth/firebase.ts`): the Admin SDK checks the token's signature, project, expiry and revocation. The sign-in must be by phone, be under 10 minutes old, and use a `+91` number. After that, the studio signs in exactly as with the old 4-digit codes: a known studio goes in, and a new number goes to sign-up.

The browser is never trusted with the phone number. The server reads it only from the verified token.

## When it is on

- **Website:** on in the live build only (`VITE_BACKEND=lan`, no `VITE_SKIP_OTP`), which is what `deploy/deploy.sh` builds. Firebase refuses phone sign-in on `localhost`, so `dev:lan` and `lan:start` keep the code shortcut. Building with `VITE_FIREBASE_OTP=off` brings back the 4-digit WhatsApp or admin-screen codes.
- **Server:** needs `FIREBASE_PROJECT_ID` and `FIREBASE_CREDENTIALS` in `server/.env`. Without them, `/api/auth/firebase` answers `firebase_off`.

## Firebase console (project `tce-studio-33866`)

- Plan: Blaze, because SMS is billed per message. Keep a budget alert in Google Cloud Billing.
- Authentication → Sign-in method → Phone: enabled. Up to 10 test numbers with fixed 6-digit codes; these send no SMS and cost nothing.
- Authentication → Settings → SMS region policy: allow India only.
- Authentication → Settings → Authorized domains: `thetreasurecapturesevents.com`, `www.thetreasurecapturesevents.com`.
- Limits (Firebase Auth): 3000 SMS a day for the project, 50 a minute and 500 an hour per IP.

## Service-account key

- Mac: `~/.config/tce/firebase-admin.json` (mode 600). Never commit it or keep it inside the repo.
- VPS: `/home/thetce/.config/tce/firebase-admin.json` (mode 600). It must sit outside `~/tce`, because `deploy.sh` syncs with `--delete`.
- If it leaks: Firebase console → Project settings → Service accounts → delete that key in Google Cloud IAM, generate a new one, and replace the file.
