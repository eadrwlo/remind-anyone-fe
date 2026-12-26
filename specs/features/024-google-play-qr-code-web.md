# Feature Spec: Google Play QR Code & Store Link on Web

## Metadata

- **Feature ID:** `FEAT-024`
- **Status:** `Implemented`
- **Owner:** `remind-anyone-fe`
- **Last Updated:** `2026-12-26`

---

## Goal & Non-Goals

### Goal
Provide a scannable Google Play QR code and direct store link for the production Android release (`com.wlodek14a.remindanyonefe`) on the Firebase-hosted Web landing page (`app/(auth)/welcome.web.tsx`), replacing the previous "Coming soon" footer placeholder and allowing desktop/web visitors to open or scan to install the Android app immediately.

### Non-Goals
- Rendering the Google Play QR code on native Android/iOS screens (guarded strictly to `Platform.OS === 'web'`).
- Altering the 3-card shuffled deck layout, rotation, peeking corners, or navigation on Welcome (`STYLE-RULES.md`).
- Adding new npm runtime dependencies to `package.json` (QR asset is pre-generated as a static PNG).
- Deploying to Firebase Hosting (`make deploy` is executed manually when ready).

---

## User Flows

1. **Desktop Web Visitor Scans QR Code (Primary Flow):**
   - Visitor opens `https://remindanyone.web.app/` on desktop and views `app/(auth)/welcome.web.tsx`.
   - Below the 3-card shuffled capability deck (and above the footer), the visitor sees the compact Google Play card (`GooglePlayCard`) displaying the scannable QR code (`assets/images/google-play-qr.png`) inside a high-contrast white frame.
   - Visitor points their Android phone camera at the QR code and opens `https://play.google.com/store/apps/details?id=com.wlodek14a.remindanyonefe`.
2. **Web Visitor Clicks Google Play Badge / Footer Link:**
   - Visitor clicks the "Get it on Google Play" button inside `GooglePlayCard` or clicks the `Android App (Google Play)` link in the Web footer.
   - `ExternalLink` opens `https://play.google.com/store/apps/details?id=com.wlodek14a.remindanyonefe` in a new browser tab.

---

## Acceptance Criteria

- **Given** the static QR asset `assets/images/google-play-qr.png`
  **When** decoded by a standard QR reader (both at full `512x512` px resolution and downsampled to the `118x118` px web card display size)
  **Then** it includes a centered 4-color Google Play triangle icon (`#4285F4`, `#34A853`, `#EA4335`, `#FBBC04`) inside a white rounded-square badge with a clean white halo, and resolves cleanly (error correction level `H`, 4-module quiet zone, `512x512` px) to `https://play.google.com/store/apps/details?id=com.wlodek14a.remindanyonefe`.

- **Given** a user visits the Web landing page (`app/(auth)/welcome.web.tsx`) on `Platform.OS === 'web'`
  **When** the page renders in Light or Dark mode and in Cinema (`sana`) or Frontier (`sofi`) style
  **Then** the Google Play card renders below the 3-card shuffled deck without altering the deck itself, displays the QR code on a `#FFFFFF` background with quiet zone for reliable scanning even in Dark mode, and provides a clickable `ExternalLink` to the Google Play Store listing.

- **Given** a user scrolls to the Web footer in `app/(auth)/welcome.web.tsx`
  **When** viewing the Product column
  **Then** `footer.androidApp` is an active clickable `ExternalLink` to `https://play.google.com/store/apps/details?id=com.wlodek14a.remindanyonefe` (no longer disabled with a "Coming soon" badge).

- **Given** the app runs on native (`Platform.OS !== 'web'`)
  **When** `GooglePlayCard` is evaluated
  **Then** it renders `null` (Web-only feature).

---

## API & Data Contract

- **Endpoints:** None (static asset + external Google Play URL).
- **Store URL:** `https://play.google.com/store/apps/details?id=com.wlodek14a.remindanyonefe` (exported as `GOOGLE_PLAY_URL`).
- **Local Storage / State:** None.

---

## UI, Platform (Web vs Android) & i18n Impact

- **UI / Styling:** Follows `STYLE-RULES.md` (`#1E6DAC` brand cobalt accent, `colors.panel`, `colors.border`, `colors.primaryBtnBg`/`colors.primaryBtnText`, `radius.card`, `radius.button`, `fonts.display`, `fonts.body`, `fonts.bodyBold`). Preserves the 3-card shuffled deck directly below the intro card.
- **Web vs Android:** `GooglePlayCard` checks `Platform.OS === 'web'` and is rendered only in `app/(auth)/welcome.web.tsx`. Native `app/(auth)/welcome.tsx` is untouched.
- **Localization (`i18n`):** Adds additive keys under `googlePlay` in `i18n/en.json` and `i18n/pl.json`:
  - `googlePlay.badge`
  - `googlePlay.title`
  - `googlePlay.subtitle`
  - `googlePlay.cta`
  - `googlePlay.scanHint`
- **Privacy / GDPR:** No impact; no new permissions or data collection.

---

## Verification Checklist

- [x] `assets/images/google-play-qr.png` generated with high error correction (`H`), 4-module quiet zone, `512x512` px, and centered 4-color Google Play triangle icon inside a white rounded badge, verified to decode to `https://play.google.com/store/apps/details?id=com.wlodek14a.remindanyonefe` at both `512x512` px and `118x118` px.
- [x] `i18n/en.json` and `i18n/pl.json` have matching `googlePlay.*` keys.
- [x] Light and Dark modes and Cinema/Frontier styles supported with crisp `#FFFFFF` QR frame.
- [x] `npx tsc --noEmit` passes with zero errors.
- [x] No secrets or untracked credentials introduced.
