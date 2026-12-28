# Remind Anyone Frontend — Constitution

This document defines the non-negotiable architectural, privacy, UI, localization, and engineering invariants for `remind-anyone-fe`. All feature specs (`specs/features/*.md`) and code changes must comply with these rules.

---

## 1. Target Platforms

- **Web:** Static Expo web export (`web.output: "static"` in `app.json`) deployed to Firebase Hosting at `https://remindanyone.web.app` (project `remindanyone`, `firebase.json`, `public: "dist"`).
- **Android:** Native Android app with package identifier `com.wlodek14a.remindanyonefe` (`app.json`), built via Gradle/EAS and distributed via Google Play / APK/AAB (`Makefile`).
- **iOS (configured in `app.json`):** `com.wlodek14a.remindanyonefe`, though primary active release targets are Web and Android.

---

## 2. Privacy & GDPR Invariants

- **EU Data Residency Target:** Production backend and database infrastructure target the EU (`europe-central2`) region for GDPR alignment.
- **No Device Contacts Permission:** The app MUST NOT request or read the user's device contacts (`READ_CONTACTS` / `expo-contacts`). Friendships and reminder recipients are managed solely via in-app user lookup/invitations.
- **Bilingual Legal & Compliance Pages (EN / PL):** Static legal and informational pages under `public/` (`public/privacy/index.html`, `public/delete-account/index.html`, `public/about/index.html`) must remain available in both English and Polish and reflect actual data collection and deletion flows.
- **Google Play Data Safety Alignment:** Collected data (account identity via Google Sign-In, reminders, friend relationships, and Expo push notification tokens) must stay strictly aligned with the disclosures in the Privacy Policy (`public/privacy/`) and Google Play Data Safety declarations, including providing a working account/data deletion path (`public/delete-account/`).

---

## 3. UI & Localization Invariants

- **Style Rules Precedence:** [`STYLE-RULES.md`](../STYLE-RULES.md) takes precedence over generic `design/*-DESIGN.md` guides. Key standing rules include:
  - Welcome screen (`app/(auth)/welcome.tsx`) preserves the 3-card shuffled deck (`welcome.slide1/2/3.*`) with peeking tilted cards, cyclic navigation, dots pill, and transition animation.
  - Light/dark theme switcher (`ThemeToggle` / `ThemeSegmentedControl`) remains accessible on welcome, login, and profile screens (authenticated users switch theme in Profile), persisted via `utils/storage.ts`.
  - Brand logo (`assets/images/logo.png`, `assets/images/icon.png`) remains prominent on welcome and login screens.
  - Brand cobalt blue accent (`#1E6DAC`) remains a visible accent across palettes.
  - No proprietary names, logos, or artwork from reference sites.
- **EN / PL Localization Parity:** Every user-facing string in the app must be localized in both `i18n/en.json` and `i18n/pl.json` with matching key structures (`i18n/index.ts` selects `pl` for Polish device locales and falls back to `en`).
- **Platform-Appropriate UI (Web vs Android):** Shared routes and components must adapt cleanly to both desktop/mobile web viewports and native Android screens (safe area insets, keyboard/modal behavior, and platform-specific overrides such as `app/(auth)/login.web.tsx` when needed).

---

## 4. Engineering Invariants

- **Subagent Delegation:** Per [`AGENTS.md`](../AGENTS.md), code-change requests are executed in a subagent (`invoke_subagent` with `TypeName: "self"`), selecting the model based on task complexity.
- **TypeScript Verification:** Before completing any code change, run `npx tsc --noEmit` and ensure it exits with zero errors.
- **Zero Secrets in Git:** Never commit `.env*`, `*firebase-adminsdk*.json`, `*.jks`, or other credentials/keys (enforced via `.gitignore`).
- **Spec-Driven Workflow:** New features and behavioral changes require a feature spec in `specs/features/` (based on [`specs/templates/feature-spec.md`](./templates/feature-spec.md)) before implementation.
