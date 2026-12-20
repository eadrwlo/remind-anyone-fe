# Remind Anyone — Frontend (`remind-anyone-fe`)

Cross-platform **Expo / React Native + Web** frontend for **Remind Anyone** — an app for sending scheduled, prioritized reminders to friends, family, roommates, and teammates.

- **Web (Firebase Hosting):** `https://remindanyone.web.app`
- **Android / iOS App ID:** `com.wlodek14a.remindanyonefe`
- **Tech Stack:** Expo SDK 54, Expo Router, React Native 0.81, TypeScript, `i18next` (EN / PL), Google Sign-In, Expo Notifications (FCM)

---

## Key Documentation

- **[`docs/INFRASTRUCTURE.md`](./docs/INFRASTRUCTURE.md)** — Full inventory of GCP, Firebase, OAuth, Google Play Console, EAS/signing, and local setup (Terraform-ready).
- **[`AGENTS.md`](./AGENTS.md)** — Repository rules, SDD workflow, GCP/Firebase overview, and CLI security notes.
- **[`specs/CONSTITUTION.md`](./specs/CONSTITUTION.md)** — Non-negotiable platform, privacy/GDPR, UI, localization, and engineering invariants.
- **[`specs/ARCHITECTURE.md`](./specs/ARCHITECTURE.md)** — Expo Router route map, contexts, storage, API client, and push notifications architecture.
- **[`STYLE-RULES.md`](./STYLE-RULES.md)** — Project-specific UI and branding guidelines.
- **[`ai-sessions-important-notes/android-builds-and-metro-recap.md`](./ai-sessions-important-notes/android-builds-and-metro-recap.md)** — Local vs. EAS Android build and Metro reference.

---

## Quick Start

### 1. Install Dependencies

```bash
npm install
```

### 2. Local Environment Variables

Create untracked `.env` / `.env.development` / `.env.production` files (see [`docs/INFRASTRUCTURE.md`](./docs/INFRASTRUCTURE.md#63-zmienne-środowiskowe-env-tylko-nazwy-kluczy) for details):

- `EXPO_PUBLIC_API_URL`
- `EXPO_PUBLIC_GOOGLE_CLIENT_ID`
- `EXPO_PUBLIC_ANDROID_CLIENT_ID`

*(Never commit `.env*`, `*firebase-adminsdk*.json`, `google-play-service-account.json`, or `*.jks` files.)*

### 3. Android SDK Setup (Optional, for Local Android Builds / Emulator)

```bash
./setup_android.sh
```

---

## Common `Makefile` Commands

### Development & Emulator

| Command | Description |
| :--- | :--- |
| `make start` | Start local Metro / Expo dev server (`npx expo start`) |
| `make emulator` | Boot the `pixel_34` Android emulator (Wayland-safe with software GPU) |
| `make run-android` | Build, install, and launch Android debug app with Metro |

### Local Android Builds & Install (Gradle, no EAS account required)

| Command | Description |
| :--- | :--- |
| `make build-dev` | Build local debug APK (`app-debug.apk`, requires Metro on port `8081`) |
| `make build-release-local` | Build standalone local release APK (`app-release.apk`) |
| `make build-prod-local` | Build release AAB locally (`android/app/build/outputs/bundle/release/app-release.aab`) |
| `make install-usb` / `make install-emulator` | Install debug APK and forward Metro port `8081` |
| `make install-release-usb` / `make install-release-emulator` | Install standalone release APK (no Metro needed) |

### EAS Builds & Google Play Internal Testing

| Command | Description |
| :--- | :--- |
| `make build-preview` / `make build-preview-local` | Build standalone preview APK via EAS (cloud / local) |
| `make build-prod` / `make build-prod-eas-local` | Build production Play Store AAB via EAS (cloud / local) |
| `make bump-version` | Bump app `version` & Android `versionCode` in `app.json` and `android/app/build.gradle` via `scripts/bump-version.js` (override with `BUMP=patch\|minor\|major\|code`, default `patch`) |
| `make submit-internal` | Submit local release AAB to Google Play `internal` track via EAS Submit |
| `make submit-internal-eas` | Submit the latest EAS Cloud production build to Google Play `internal` track |
| `make publish-internal` | Bump version (`bump-version`), build release AAB locally (`build-prod-local`), and submit to Google Play `internal` track (`submit-internal`); supports `BUMP=patch\|minor\|major\|code` |

### Web & Firebase Hosting

| Command | Description |
| :--- | :--- |
| `make build-web` | Export static web bundle to `dist/` (includes `public/privacy`, `public/delete-account`, `public/about`) |
| `make deploy` | Build static web bundle and deploy to Firebase Hosting (`https://remindanyone.web.app`) |

---

## Verification

Before committing or shipping changes:

```bash
npx tsc --noEmit
npm run lint
```
