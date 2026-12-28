---
name: sdd-feature-ship
description: >-
  Defines the end-to-end Spec-Driven Development (SDD) feature delivery workflow
  for remind-anyone-fe: drafting the feature spec, technical plan, and atomic
  task cards; delegating implementation to low-cost subagents (flash and
  flash_lite); verifying on dual Android emulators (pixel_34 and galaxy_s25_34)
  with flash; publishing to Google Play Internal Testing via make
  publish-internal; and committing/pushing cleanly. Activate whenever the user
  asks to add, build, or ship a new feature using the standard project workflow.
---

# SDD Feature Ship Workflow (`remind-anyone-fe`)

Execute new features in four sequential phases: **Plan (Coordinator)** -> **Implement (`flash_lite`/`flash`)** -> **Dual-Emulator QA (`flash`)** -> **Release & Push (`flash`)**.

---

## Phase 1 — Spec, Technical Plan & Atomic Tasks (Coordinator / `inherit`)

Perform Phase 1 directly as the coordinator before delegating code edits.

1. **Read project rules and baseline docs:**
   - `AGENTS.md`
   - `specs/CONSTITUTION.md`
   - `STYLE-RULES.md` (mandatory before any UI or styling work)
   - `specs/sdd-definition/README.md`
2. **Assign the next feature ID:**
   - Check the highest numbered file in `specs/features/` (e.g., `009-*.md`) and assign the next `NNN` ID (`FEAT-NNN`) and `<slug>`.
3. **Create `specs/features/NNN-<slug>.md`** (using `specs/templates/feature-spec.md`):
   - Write unambiguous **EARS** requirements (`[WHILE ...] [IF ...] WHEN ..., the <system> SHALL ...`) and truth tables for multi-condition logic.
   - Specify **EN/PL i18n parity** (all user-facing keys in both locales).
   - Include **Privacy/GDPR & no-contacts check** (confirm no device contacts access or unintended PII collection/leakage).
4. **Generate & present UI mockup before coding (mandatory for UI features):**
   - Whenever a feature adds or modifies UI:
     - Before generating any mockup, inspect the exact current JSX/styles of the target screen/component and any recent baseline emulator screenshots.
     - Pass a real baseline screenshot (when available) and exact baseline element specs to `image-generator`.
     - **Every mockup option MUST preserve 100% of the existing baseline UI** (card geometry, left priority bars, avatars, header rows, collapse chevrons, existing action pills/icons/colors) and **only layer the new visual element additively on top of that baseline** — never redesigning, removing, or replacing unrelated baseline controls.
     - Visually verify every generated mockup via `read_file` against the real baseline before presenting it to the user; regenerate if baseline elements drifted.
     - If `image-generator` is unavailable (e.g., HTTP 503 model capacity error), render pixel-accurate HTML/CSS mockups using the target component's exact StyleSheet/theme tokens and local fonts, and capture 2x PNG screenshots via headless Chrome (`/usr/bin/google-chrome --headless --screenshot`).
     - Get user approval before starting Phase 2 implementation.
5. **Pre-verify real codebase targets and write `plans/NNN-<slug>.md`:**
   - Inspect actual files, exports, imports, types, and installed SDK/package versions in `remind-anyone-fe` (and sibling `../remind-anyone-be-fastapi` if backend changes apply). Never cite unverified paths or APIs.
   - Document architecture, exact files to touch, data/API contracts, and test strategy in `plans/NNN-<slug>.md`.
6. **Slice into dependency-ordered atomic task cards in `tasks/NNN-<slug>/`:**
   - Create `tasks/NNN-<slug>/README.md` (dependency graph, wave order, global acceptance check) and `T-01-<name>.md`, `T-02-<name>.md`, etc.
   - Scope each card to **1-2 files**, listing exact target paths, required behavior, and an explicit verification gate command.

---

## Phase 2 — Cheapest-Agent Implementation + Parallel E2E Test Authoring (`flash_lite` / `flash`)

1. **Dispatch implementation AND E2E test authoring in parallel via `invoke_subagent` (`TypeName: "self"`):**
   - **Implementation subagent(s)** (cheapest suitable model):
     - `Model: "flash_lite"` for trivial, isolated edits (single-file tweaks, EN/PL i18n keys, `testID` additions, docs).
     - `Model: "flash"` for feature logic, UI components, native plugins, and unit tests.
   - **Parallel E2E test subagent (`Model: "flash"`):**
     - Always launch a dedicated E2E test subagent **in parallel** with the implementation wave(s), scoped strictly to disjoint `e2e/tests/` and `e2e/flows/` files so it never conflicts with feature edits.
     - Author or update the feature's Android E2E test(s) (`e2e/tests/NNN-<slug>.e2e.ts` and any affected baseline E2E tests) directly from the approved `specs/features/NNN-<slug>.md` contract.
   - Run cards in the same dependency wave concurrently when they touch disjoint files; wait for a wave to finish before starting dependent waves.
2. **Escalation rule:**
   - If a `flash_lite` or `flash` subagent fails the same verification gate **twice**, stop retrying with that tier and escalate that card to `inherit` or `pro` to diagnose and resolve, then resume remaining cards with `flash`.
3. **Mandatory pre-QA verification gate** (must exit 0 before Phase 3):
   - Unit tests: `node --test utils/__tests__/*.test.ts` (run the relevant test files / suite)
   - Typecheck: `npx tsc --noEmit`
   - Lint: `npm run lint`
   - Web bundle check: `npx expo export -c --platform web` (catches native-only module leakage into Web)

---

## Phase 3 — Automated E2E + Dual-Emulator QA (`flash` subagent)

Delegate Android build, deployment, automated E2E execution, and visual verification to a `flash` subagent (`TypeName: "self"`, `Model: "flash"`), targeting both AVDs side-by-side:
- **`pixel_34`** (`emulator-5554`, `411x914 dp`)
- **`galaxy_s25_34`** (`emulator-5556`, `360x780 dp` Samsung Galaxy S25 viewport)

1. **Check running devices (`adb devices`); boot missing AVDs detached:**
   ```bash
   nohup setsid env QT_QPA_PLATFORM=xcb $HOME/android-sdk/emulator/emulator \
     -avd <name> -port <5554|5556> -gpu swiftshader_indirect \
     -no-snapshot-load -no-boot-anim </dev/null >/tmp/emu-<name>.log 2>&1 &
   ```
   Wait until `adb -s <serial> shell getprop sys.boot_completed` returns `1`.
2. **Build and install release APK on both emulators:**
   ```bash
   make build-release-local
   adb -s emulator-5554 install -r android/app/build/outputs/apk/release/app-release.apk
   adb -s emulator-5556 install -r android/app/build/outputs/apk/release/app-release.apk
   ```
3. **Run automated Android E2E tests & verify runtime health on both devices:**
   - Run the feature's E2E test suite (`node --test e2e/tests/NNN-<slug>.e2e.ts` and any updated baseline E2E tests) and confirm all assertions pass.
   - Launch `com.wlodek14a.remindanyonefe` on each emulator (`adb -s <serial> shell monkey -p com.wlodek14a.remindanyonefe -c android.intent.category.LAUNCHER 1`).
   - Exercise the new feature flows and inspect `adb -s <serial> logcat -d` for **zero** `FATAL EXCEPTION` and **zero** `ReactNativeJS.*Error`.
4. **Capture and visually inspect screenshots of the ACTUAL changed feature surface on both devices and BOTH languages (EN & PL) (Mandatory):**
   - Never rely solely on metadata/log checks (e.g. `dumpsys` alone) or screenshots of unrelated screens (such as Login).
   - Always capture PNGs of the **exact UI/system surface changed by the feature** via `adb -s <serial> exec-out screencap -p > /tmp/<avd>-<feature>.png`:
     - For **in-app UI changes**: navigate to the modified screen/modal in both Light and Dark mode, AND verify **both English (`en-US`) and Polish (`pl-PL`)** layouts (especially on the narrower `360x780 dp` `galaxy_s25_34` emulator using `adb -s emulator-5556 shell cmd locale set-app-locales com.wlodek14a.remindanyonefe --locales pl-PL`, restoring `en-US` afterward) to catch Polish string wrapping or truncation.
     - For **notification changes**: trigger a real posted notification, expand the Android notification shade (`adb -s <serial> shell cmd statusbar expand-notifications`), and capture the rendered notification card.
   - Visually inspect every screenshot using `read_file` to confirm colors, icons, typography, layout, light/dark themes, EN/PL copy fit, text truncation, and brand styling on both `411x914 dp` and `360x780 dp`. Copy key verification screenshots into the conversation's artifact directory and embed them in `walkthrough.md`.
5. **Stop/kill emulators after QA finishes (Mandatory):**
   - Always shut down all emulators booted/used for QA once screenshots and logs are captured (whether QA passes or fails) to free RAM/CPU:
     ```bash
     adb -s emulator-5554 emu kill 2>/dev/null || true
     adb -s emulator-5556 emu kill 2>/dev/null || true
     ```
6. **Failure gate:**
   - **Never publish if E2E or emulator QA fails.** Fix issues with `flash`, re-run the Phase 2 verification gate, and re-verify on both emulators first.

---

## Phase 4 — Automatic Release to Google Play, Web & Backend + Clean Git Push (`flash` subagent)

Immediately after Phase 2 and Phase 3 pass completely, automatically delegate release and git push to a `flash` subagent (`TypeName: "self"`, `Model: "flash"`):

1. **Deploy Backend to Cloud Run (whenever `/home/user/repos/others/remind-anyone-be-fastapi` has changes):**
   - Run `.venv/bin/pytest -q` in `/home/user/repos/others/remind-anyone-be-fastapi`; only deploy if all tests pass.
   - Run `make deploy` in `/home/user/repos/others/remind-anyone-be-fastapi` so backend changes always ship alongside the Android release.
2. **Publish Android to Google Play Internal Testing:**
   ```bash
   make publish-internal
   ```
   This bumps `version` + `versionCode` in `app.json` and `android/app/build.gradle`, builds the signed AAB (`bundleRelease`), and uploads it to the Google Play `internal` track via `eas submit`.
3. **Deploy Web to Firebase Hosting (always with Android):**
   ```bash
   make deploy
   ```
   This runs `make build-web` and `npx firebase deploy --only hosting` so Web always stays in sync with Android.
4. **Clean up ephemeral tasks & stage ONLY intentional files:**
   - `tasks/NNN-<slug>/` is ephemeral (gitignored per `specs/sdd-definition/README.md`); delete `tasks/NNN-<slug>/` after shipping rather than staging it in `git add`.
   - Inspect `git status` and explicitly stage only the feature, spec, plan, test, and version-bump release files.
   - **NEVER commit** `.env*`, `google-play-service-account.json`, `*firebase-adminsdk*.json`, `*.jks`, `tasks/`, or unrelated untracked directories/artifacts.
5. **Verify clean diff and push:**
   - Inspect `git diff --cached` to confirm zero secrets, debug leftovers, or unintended changes.
   - Commit with a conventional commit message (e.g., `feat(scope): short summary`) and run `git push`.
