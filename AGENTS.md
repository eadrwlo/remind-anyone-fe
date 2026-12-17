# AGENTS.md

## Project Overview

This repository (`remind-anyone-fe`) is the **Remind Anyone** frontend built with **Expo / React Native + Web** (`app.json`, `Makefile`).

## Styling & Design Rules (Always Read)

- **Always read [`STYLE-RULES.md`](./STYLE-RULES.md) before making any UI or styling changes.** Its project-specific rules (including the 3-card shuffled deck on Welcome, light/dark & style switchers, logo sizing, and `#1E6DAC` brand cobalt accent) take precedence over generic design guides.
- Reference design system guides live in [`design/`](./design/) (`sanalabs.com-DESIGN.md`, `sofi.com-DESIGN.md`, etc.).

## Workflow & Subagents

- **Always run code-change requests in a subagent** (`invoke_subagent` with `TypeName: "self"`).
- **Select the subagent model based on problem complexity:** use `flash_lite` or `flash` for small, focused edits; use `inherit` or `pro` for complex multi-file changes, architecture, or debugging.

## Spec-Driven Development (SDD)

- **Read specs first:** Read [`specs/CONSTITUTION.md`](./specs/CONSTITUTION.md) and any relevant `specs/features/*.md` before planning or writing code.
- **Spec before code:** Create or update the feature spec (using [`specs/templates/feature-spec.md`](./specs/templates/feature-spec.md)) *before* implementing new features or changing existing behavior.
- **Verify before finishing:** Verify all spec acceptance criteria and run `npx tsc --noEmit` before finishing.

## GCP / Firebase Project

- **Project ID:** `remindanyone` (`.firebaserc`, `google-services.json`)
- **Project Number:** `109055600533` (`google-services.json`, `GoogleService-Info.plist`)
- **App Identifiers (`app.json`):**
  - Android `package`: `com.wlodek14a.remindanyonefe`
  - iOS `bundleIdentifier`: `com.wlodek14a.remindanyonefe`

## GCP / Firebase Services

- **Firebase Hosting:** Static web build exported to `dist/` (`firebase.json`). Deployed via `make deploy` (runs `make build-web` and `npx firebase deploy --only hosting`).
- **Cloud Run (Backend API):** `https://remindanyone-109055600533.us-central1.run.app` (service `remindanyone`) in region `us-central1`, configured via `EXPO_PUBLIC_API_URL` in `.env*` and `eas.json`. Connects to the database via Direct VPC Egress (`network: default`, `subnetwork: default`, `vpc-access-egress: private-ranges-only`) using the `DATABASE_URL_PROD` env var.
- **Database (PostgreSQL on Compute Engine):** No managed Cloud SQL is used (`sqladmin.googleapis.com` is not enabled). PostgreSQL (`remind_anyone`, port `5432`) is self-hosted on a Compute Engine VM named `postgres-free-tier` (`e2-micro`, zone `us-central1-a`, internal IP `10.128.0.2`).
- **Google OAuth / Sign-In:** Web, Android, and iOS OAuth clients are provisioned under GCP project `109055600533` (`google-services.json`, `GoogleService-Info.plist`, `.env*`, `eas.json`).
- **Firebase Storage:** `remindanyone.firebasestorage.app` (`google-services.json`).
- **Service Account:** Local Firebase Admin SDK key matching `*firebase-adminsdk*.json` (gitignored).

## CLI & Security Notes

- **Verify active `gcloud` configuration before running commands:** Run `gcloud config list` first — the local default `gcloud` configuration may point to an unrelated GCP project/account. Activate the dedicated `remindanyone` configuration (`account = wlodek14a@gmail.com`, `project = remindanyone`) via `gcloud config configurations activate remindanyone`, or pass `--project=remindanyone` explicitly.
- **Never commit secrets:** Keep `.env*`, `*firebase-adminsdk*.json`, and `*.jks` untracked (per `.gitignore`).
