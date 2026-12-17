# Feature Spec 005: Legal & Compliance

## Overview

Remind Anyone provides static, bilingual (EN/PL) legal, account-deletion, and product-information pages hosted on Firebase Hosting at `https://remindanyone.web.app`, linked from the app with active-language `?lang=` propagation and aligned with Google Play Console and GDPR disclosures for **Android** and **Web**.

---

## Key Files

- `public/privacy/index.html` — Static Privacy Policy page (`/privacy`)
- `public/delete-account/index.html` — Static Account & Data Deletion page (`/delete-account`)
- `public/about/index.html` — Static About page (`/about`)
- `firebase.json` — Firebase Hosting configuration (`"public": "dist"`, SPA rewrite to `/index.html`)
- `utils/legalLinks.ts` — `getWebPageUrl(path, language?)` helper for `/privacy`, `/delete-account`, and `/about`
- `app/(auth)/welcome.tsx` — Welcome footer links (`/about`, `/privacy`, `/delete-account`, `mailto:adrianwlodarczykco@gmail.com`) and Android "Coming soon" badge
- `app/(auth)/login.tsx`, `app/(auth)/login.web.tsx`, `app/(tabs)/profile.tsx` — In-app `/privacy` links

---

## 1. Static Firebase Hosting Pages

- **Origin & Routes**: Hosted at `https://remindanyone.web.app` with static HTML documents at:
  - `/privacy` (`public/privacy/index.html`)
  - `/delete-account` (`public/delete-account/index.html`)
  - `/about` (`public/about/index.html`)
- **Styling**: Self-contained CSS with light/dark support via `@media (prefers-color-scheme: dark)` and brand accent `#1E6DAC` (light) / `#4da3e8` (dark).
- **Language Resolution (EN Default + Automatic PL Switching)**:
  - Each page defaults `<html lang="en">` with `[data-lang="en"]` visible and `[data-lang="pl"]` `hidden`.
  - An inline `<script>` reads `?lang=` from `window.location.search`:
    - If `'pl'` or `'en'`, uses that language (`/about` normalizes `paramLang` with `.toLowerCase()`; `/privacy` and `/delete-account` check exact `'pl'` / `'en'`).
    - Otherwise, inspects `navigator.languages` (falling back to `navigator.language`) for any tag starting with `'pl'` (case-insensitive); if found, selects `'pl'`, otherwise `'en'`.
  - When `'pl'` is selected, the script sets `document.documentElement.lang = 'pl'`, updates `document.title` to the Polish title, hides `[data-lang="en"]`, and unhides `[data-lang="pl"]`.
  - Internal links inside the Polish `[data-lang="pl"]` sections preserve `?lang=pl` (e.g., `/privacy?lang=pl`, `/delete-account?lang=pl`).

## 2. Platform Scope & Entity Disclosures

- **Supported Platforms**: **Android** (`com.wlodek14a.remindanyonefe`) and **Web** (`https://remindanyone.web.app`) only.
- **Developer / Entity**: **Adrian Włodarczyk**, contact email `adrianwlodarczykco@gmail.com`.
- **Privacy Policy Dates**: Effective date and Last updated date: **December 17, 2026**.

## 3. Infrastructure, EU Data Residency & Privacy Disclosures (`/privacy`)

- **EU Data Residency (`europe-central2`)**: Explicitly discloses that the backend API and PostgreSQL database run on Google Cloud in **Warsaw, Poland (`europe-central2`, EEA)**, while Firebase Hosting serves the web app.
- **Third-Party Services**:
  - **Google Sign-In / Google OAuth** (`openid`, `profile`, `email` scopes; collects email, username, full name, and Google profile picture URL if available).
  - **Expo Push Notifications & Firebase Cloud Messaging (FCM)** for Android push notification delivery using Expo Push Tokens.
  - **Google Cloud & Firebase Hosting** for backend/database hosting and static web delivery.
- **Data Minimization & No Contacts Access**:
  - Friend lookup uses email address or username; Remind Anyone explicitly does **not** access or upload the device's address book or contacts list.
  - Explicitly states Remind Anyone does **not** sell personal data and does **not** use third-party advertising networks or cross-app behavioral tracking SDKs.
- **Local Storage**: Discloses `expo-secure-store` (Android Keystore) on Android and unencrypted `localStorage` on Web.
- **GDPR Legal Bases & Rights**: Discloses Art. 6(1)(b) (contract), Art. 6(1)(a) (consent for push notifications), and Art. 6(1)(f) (legitimate interests), plus EEA/UK rights (access/portability, correction, deletion, restriction/objection, withdraw consent, and complaint to a supervisory authority such as UODO in Poland).

## 4. Account Deletion & Google Play Console Alignment (`/delete-account`)

- **Deletion Request Flow**: Users can request permanent deletion by emailing `adrianwlodarczykco@gmail.com` from (or specifying) their Google account email address, with localized subject lines (`"Account Deletion Request - Remind Anyone"` / `"Prośba o usunięcie konta - Remind Anyone"`), including a pre-filled `mailto:` CTA button.
- **Deleted Data Scope**: Google-linked profile (email, username, full name, profile picture URL), incoming/outgoing reminders (sent reminders deleted or disassociated), friend connections, and Expo Push Tokens.
- **Retention & Window**: Processed within **30 days** across active systems, automated database backups, and server logs (subject to narrow legal/fraud exceptions). Also notes users can revoke access in Google Account permissions settings.

## 5. In-App Links

- `app/(auth)/welcome.tsx` footer links to:
  - `/about` (`footer.aboutApp`) via `getWebPageUrl('/about', i18n.language)`
  - `/privacy` (`legal.privacyPolicy`) via `getWebPageUrl('/privacy', i18n.language)`
  - `/delete-account` (`legal.deleteAccount`) via `getWebPageUrl('/delete-account', i18n.language)`
  - `mailto:adrianwlodarczykco@gmail.com` (`footer.contact`)
  - Displays `footer.androidApp` with a `footer.comingSoon` badge (non-clickable).
- `app/(auth)/login.tsx`, `app/(auth)/login.web.tsx`, and `app/(tabs)/profile.tsx` link to:
  - `/privacy` (`legal.privacyPolicy`) via `getWebPageUrl('/privacy', i18n.language)`.

---

## Acceptance Criteria

### Static Pages & Language Switching
- **Given** a user opens `/privacy`, `/delete-account`, or `/about` with `?lang=pl`
- **When** the page's inline script executes
- **Then** `document.documentElement.lang` is set to `'pl'`, `document.title` updates to the Polish title, `[data-lang="en"]` is hidden, and `[data-lang="pl"]` is visible.

- **Given** a user opens `/privacy`, `/delete-account`, or `/about` without `?lang=` and with a non-Polish browser language
- **When** the page's inline script executes
- **Then** the page remains in its default English (`en`) state with `[data-lang="en"]` visible and `[data-lang="pl"]` hidden.

- **Given** a user opens `/privacy`, `/delete-account`, or `/about` without `?lang=` and with a browser language starting with `'pl'`
- **When** the page's inline script executes
- **Then** the page automatically switches to Polish (`pl`).

### In-App Legal Navigation
- **Given** the app's active language is Polish (`pl`) or English (`en`)
- **When** the user taps Privacy Policy on `login.tsx`, `login.web.tsx`, `profile.tsx`, or `welcome.tsx` (or About App / Delete Account in `welcome.tsx`)
- **Then** `ExternalLink` opens `https://remindanyone.web.app/<page>?lang=<pl|en>` matching `i18n.language`.

### Compliance & Google Play Console Disclosures
- **Given** a reviewer or user inspects `/privacy` and `/delete-account`
- **When** checking platform, hosting, and deletion disclosures
- **Then** both pages identify app ID `com.wlodek14a.remindanyonefe`, developer `Adrian Włodarczyk` (`adrianwlodarczykco@gmail.com`), Android + Web scope, EU `europe-central2` (Warsaw, Poland) backend/database residency, and a **30-day** permanent deletion window covering profile, reminders, friend connections, and push tokens.
