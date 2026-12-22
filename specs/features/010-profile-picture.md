# Feature Spec: Profile Picture, Reminder Avatars & Archive Completed

## Metadata

- **Feature ID:** `FEAT-010`
- **Status:** `Implemented (Frontend; Backend Google fallback pending)`
- **Owner:** `Frontend (Android + Web) + Backend (FastAPI)`
- **Last Updated:** `2026-12-22`
- **Related Specs:** [`001-auth-and-onboarding.md`](./001-auth-and-onboarding.md), [`002-reminders-and-notifications.md`](./002-reminders-and-notifications.md), [`004-theming-and-i18n.md`](./004-theming-and-i18n.md), [`005-legal-and-compliance.md`](./005-legal-and-compliance.md), [`CONSTITUTION.md`](../CONSTITUTION.md), [`STYLE-RULES.md`](../../STYLE-RULES.md)
- **Technical Plan:** [`plans/010-profile-picture.md`](../../plans/010-profile-picture.md)

---

## Goal & Non-Goals

### Goal
1. **Profile Picture Management (`app/(tabs)/profile.tsx` + `/auth/me/picture`):** Allow authenticated users to customize their profile picture via gallery/file picker, device camera (native Android/iOS), or photo removal (reverting to an initial-letter placeholder, or using their Google profile picture when available on sign-in if no custom photo is set). Images uploaded by the user are normalized client-side into a resized square `256×256` JPEG Data URI (`data:image/jpeg;base64,...`) and stored in PostgreSQL `user.picture`, syncing across Android and Web.
2. **Sender & Recipient Avatars on Reminders (`app/(tabs)/index.tsx` + `/reminders/`):** Display the sender's avatar and name (`From:` / `Od:`) on Incoming (`Przychodzące`) reminder cards and the recipient's avatar and name (`To:` / `Do:`) on Outgoing (`Wychodzące`) reminder cards using a shared `<UserAvatar />` component backed by batch-loaded `creator` / `recipient` summaries on `ReminderRead`.
3. **Archive Completed Incoming Reminders (`app/(tabs)/index.tsx` + `DELETE /reminders/{id}`):** Allow recipients to archive (currently implemented as delete) already-`Completed` incoming reminders from the Incoming tab, while preserving creator-only deletion for active (`Created`) reminders.

### Non-Goals
- No cloud object storage bucket upload (Firebase Storage / GCS signed URLs) — avatars are stored compactly in PostgreSQL `user.picture` as validated Data URIs capped at `200 KB`.
- No video capture, audio recording, or microphone permissions (`RECORD_AUDIO` MUST be explicitly stripped/blocked on Android).
- No device contacts access (`READ_CONTACTS` remains strictly prohibited per `CONSTITUTION.md`).
- No separate `Archived` database status or archived-reminders tab in this iteration — archiving a completed incoming reminder deletes it via `DELETE /reminders/{reminder_id}`.
- No rendering of friends' avatars on `app/(tabs)/friends.tsx` in this iteration (backend `GET /friends/` already returns `UserRead.picture` for future use).
- No automatic overwriting of a user's custom uploaded profile picture by Google Sign-In on subsequent logins (Google OAuth `picture` is only used when no custom profile picture is set).

---

## User Flows

1. **Choose photo from gallery (Android & Web):** User opens Profile (`app/(tabs)/profile.tsx`), taps their avatar (or the cobalt edit badge), and selects **Choose from gallery**. On Android 13+, the system Photo Picker opens (no broad gallery permission prompt); on Web, the browser file picker opens. After selection, the app center-crops non-square images, resizes to `256×256` JPEG, shows a loading overlay, calls `PUT /auth/me/picture`, updates `AuthContext.user.picture`, and displays the new avatar immediately.
2. **Take photo with camera (Native Android/iOS):** User taps the avatar, selects **Take photo**, grants on-demand `CAMERA` permission if needed, captures a photo (1:1 crop), normalizes to `256×256` JPEG Data URI, uploads via `PUT /auth/me/picture`, and updates the avatar. On Web, **Take photo** is hidden.
3. **Remove existing photo (Android & Web):** When `user.picture` is set, the action sheet shows **Remove photo**. Tapping it calls `DELETE /auth/me/picture`, clears `AuthContext.user.picture` to `null`, and reverts the avatar to the initial-letter placeholder.
4. **Cancel picker or sheet:** Cancelling the sheet, backdrop tap, Android Back, or OS picker/camera closes cleanly with zero API calls, zero errors, and unchanged avatar state.
5. **Permission denied or upload error:** Denied `CAMERA`/gallery permission or network/size error is caught cleanly without crashing, preserves previous `user.picture`, and shows localized feedback.
6. **View sender/recipient avatar on Reminders (`app/(tabs)/index.tsx`):**
   - On **Incoming (`Przychodzące`)**, each reminder card displays the sender's `<UserAvatar />` alongside `From: <name>` / `Od: <name>` (falling back to `@username` or localized unknown-user label).
   - On **Outgoing (`Wychodzące`)**, each reminder card displays the recipient's `<UserAvatar />` alongside `To: <name>` / `Do: <name>`.
7. **Archive a Completed Incoming Reminder:** On **Incoming**, once a reminder's status is `Completed`, an **Archive** (`Archiwizuj`) button appears in the card's action row. Tapping it sends `DELETE /reminders/{id}`, cancels any residual local notifications for `id`, and removes the reminder from the list. Active (`Created`) incoming reminders continue showing only the **Mark Completed** action (and backend enforces `403` if a recipient attempts to delete a `Created` reminder).
8. **Cross-device sync:** Uploading or removing a profile picture on Android or Web immediately persists in PostgreSQL and is reflected on both `GET /auth/me` and `GET /reminders/` (`creator` / `recipient`) across platforms.
9. **Google Sign-In profile picture fallback:** When a user signs in with Google (`POST /auth/login`) and has no custom uploaded profile picture set, the backend populates `user.picture` from their verified Google OAuth `picture` claim if available so `GET /auth/me` and `<UserAvatar />` display their Google avatar automatically. If the user already has a custom uploaded profile picture set, Google Sign-In preserves it and does not overwrite it. If neither a custom photo nor a Google `picture` claim is available, `<UserAvatar />` falls back to the initial-letter placeholder.

---

## Behavioral Requirements (EARS)

- **`REQ-010-01` (Avatar Action Trigger):** WHILE authenticated on `app/(tabs)/profile.tsx`, WHEN the user taps the profile avatar or its edit badge (and no upload/removal is currently in progress), the app SHALL open a themed profile photo action sheet (`ProfilePhotoSheet`) offering **Choose from gallery**, **Take photo** (native platforms only; hidden on Web), **Remove photo** (only when `user.picture` is truthy), and **Cancel**.
- **`REQ-010-02` (Client-Side Square Normalization):** WHEN a user selects or captures an image via `expo-image-picker`, the app SHALL center-crop non-square images to a `1:1` square (when dimensions are known and unequal), resize to `256×256` pixels, encode as JPEG (`compress: 0.78`, with a single retry at `compress: 0.5` if the resulting UTF-8 Data URI exceeds `204,800` bytes), format as `data:image/jpeg;base64,<payload>`, and release all `expo-image-manipulator` shared object references in a `finally` block.
- **`REQ-010-03` (Backend Upload Endpoint):** WHILE authenticated with a valid Bearer JWT, WHEN a client sends `PUT /auth/me/picture` with `{ "picture": "<valid Data URI>" }`, the backend SHALL validate the Data URI, persist it to `user.picture` in PostgreSQL, and respond with HTTP `200` and `UserRead` containing the saved `picture`.
- **`REQ-010-04` (Backend Clear & Delete Endpoints):** WHILE authenticated with a valid Bearer JWT, WHEN a client sends `DELETE /auth/me/picture` OR `PUT /auth/me/picture` with `{ "picture": null }`, the backend SHALL set `user.picture = None` in PostgreSQL and respond with HTTP `200` and `UserRead` with `"picture": null` (idempotent if `picture` is already `null`).
- **`REQ-010-05` (Strict Server & Client Validation):** WHEN validating a non-null `picture` value (on both client `validateProfilePictureDataUri` and backend `ProfilePictureUpdate`), the system SHALL accept ONLY Data URIs matching `^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$` whose UTF-8 byte length is `<= 204,800` bytes (`200 KB`) and whose decoded bytes are non-empty (and on backend, whose leading magic bytes match the declared MIME type: JPEG `FF D8 FF`, PNG `89 50 4E 47 0D 0A 1A 0A`, WebP `RIFF....WEBP`); ALL other inputs (oversized `> 200 KB`, `image/svg+xml`, `javascript:`, `http://`, `https://`, `data:text/html`, empty/whitespace strings, malformed base64, or spoofed magic bytes) SHALL be rejected (HTTP `422` on backend; `valid: false` on client).
- **`REQ-010-06` (Auth Enforcement):** IF a request to `PUT /auth/me/picture` or `DELETE /auth/me/picture` lacks a valid Bearer JWT, the backend SHALL reject the request with HTTP `401 Unauthorized` without modifying any user record.
- **`REQ-010-07` (Immediate State Sync & Persistence):** WHEN `PUT /auth/me/picture` or `DELETE /auth/me/picture` succeeds, the frontend SHALL immediately update `AuthContext` (`updateUserPicture(updatedUser.picture ?? null)`), re-render the Profile avatar (or initial placeholder) without reload, and preserve the updated picture across subsequent `GET /auth/me` calls and Google Sign-In sessions.
- **`REQ-010-08` (Graceful Permission & Cancellation Handling):** IF the user cancels the action sheet, gallery picker, or camera, the app SHALL exit cleanly with no API call and no error message; AND IF camera or gallery permission is denied on native, the app SHALL NOT crash, SHALL display localized permission-denied guidance (`profile.permissionDeniedTitle` + `profile.cameraPermissionDenied` / `profile.galleryPermissionDenied`), and SHALL preserve the existing avatar.
- **`REQ-010-09` (Loading, Error Recovery & Concurrency Guard):** WHILE an upload or removal request is in flight, the Profile screen SHALL render a loading indicator (`ActivityIndicator`) and localized status label (`profile.uploading` / `profile.removing`), ignore duplicate avatar taps, and IF an error occurs, clear the loading state, preserve the previous `user.picture`, and show a localized inline error banner (`profile.uploadError` / `profile.removeError` / `profile.tooLargeError`).
- **`REQ-010-10` (Cross-Platform Theme, Viewport & Privacy Compliance):** All new/updated UI elements (Profile avatar + edit badge + action modal, shared `<UserAvatar />`, Reminder sender/recipient row, Archive button) SHALL render cleanly with `#1E6DAC` cobalt brand accents across Light & Dark themes and Cinema (`sana`) & Frontier (`sofi`) styles on `360×780 dp` (Galaxy S25), `411×914 dp` (Pixel), and Web viewports, with 100% EN/PL `i18n` parity, zero `READ_CONTACTS`, zero `RECORD_AUDIO`, and accurate Privacy Policy disclosure in `public/privacy/index.html`.
- **`REQ-010-11` (Reminder User Summaries — Backend Zero-N+1 Enrichment):** WHEN the backend returns reminders from `GET /reminders/`, `POST /reminders/`, or `PUT /reminders/{reminder_id}`, each `ReminderRead` SHALL include optional backward-compatible `creator: Optional[ReminderUserSummary]` and `recipient: Optional[ReminderUserSummary]` objects (`id`, `username`, `full_name`, `picture`); AND `GET /reminders/` SHALL batch-load all referenced users in a single `SELECT ... WHERE User.id.in_(...)` query (zero N+1 queries).
- **`REQ-010-12` (Reminder Sender/Recipient Avatar Display — Frontend):** WHILE viewing `app/(tabs)/index.tsx`, each card in the **Incoming** (`received`) tab SHALL display the sender's `<UserAvatar />` and localized `reminders.from` + display name (`full_name`, else `@username`, else `reminders.unknownUser`), AND each card in the **Outgoing** (`sent`) tab SHALL display the recipient's `<UserAvatar />` and localized `reminders.to` + display name, using single-line truncation (`numberOfLines={1}`) so cards remain uncluttered on `360×780 dp` screens.
- **`REQ-010-13` (Archive Completed Incoming Reminders — Backend & Frontend):** WHEN a user calls `DELETE /reminders/{reminder_id}`, the backend SHALL allow deletion (`200 {"ok": true}`) IF `reminder.creator_id == current_user.id` (for any status) OR IF `reminder.recipient_id == current_user.id AND reminder.status == ReminderStatus.Completed`, and SHALL reject with HTTP `403 Forbidden` if a recipient attempts to delete a `Created` reminder or if an unrelated user attempts deletion; AND on `app/(tabs)/index.tsx`, **Incoming** cards with `status === 'Completed'` SHALL display an **Archive** action button (`reminders.archive`) that calls `DELETE /reminders/{id}`, cancels any scheduled local notifications for that `id`, and refreshes the list, while **Outgoing** cards retain their existing delete button.
- **`REQ-010-14` (Google Profile Picture Fallback):** WHEN a user signs in with Google (`POST /auth/login`) and has no custom uploaded profile picture set, the backend SHALL take their Google profile picture from the verified Google OAuth `picture` claim if available (returning it via `GET /auth/me` for `<UserAvatar />` rendering); IF the user already has a custom uploaded profile picture set, Google Sign-In SHALL preserve the custom photo without overwriting it; AND IF neither a custom photo nor a Google `picture` claim is available, the app SHALL fall back to the initial-letter placeholder.

---

### Truth Table 1 — Profile Picture Validation & Picker Flows

| Input / Scenario | Platform / Layer | Expected Result | Ref |
| --- | --- | --- | --- |
| Valid `data:image/jpeg;base64,...` (`<= 200 KB`, JPEG magic bytes) | BE & FE | Accepted (`200 UserRead` / `valid: true`) | `REQ-010-03`, `REQ-010-05` |
| Valid `data:image/png;base64,...` (`<= 200 KB`, PNG magic bytes) | BE & FE | Accepted on BE (`200 UserRead`); FE normalizes picks to JPEG | `REQ-010-02`, `REQ-010-05` |
| Valid `data:image/webp;base64,...` (`<= 200 KB`, WebP magic bytes) | BE & FE | Accepted on BE (`200 UserRead`); FE normalizes picks to JPEG | `REQ-010-02`, `REQ-010-05` |
| `picture: null` on `PUT /auth/me/picture` | BE | Clears `user.picture = None`, returns `200 UserRead` (`picture: null`) | `REQ-010-04` |
| `DELETE /auth/me/picture` (when set or already `null`) | BE | Sets `user.picture = None`, returns `200 UserRead` (`picture: null`) | `REQ-010-04` |
| Payload size `204,800` bytes (exact `200 KB` limit) | BE & FE | Accepted (`200 UserRead` / `valid: true`) | `REQ-010-05` |
| Payload size `204,801` bytes (`> 200 KB`) | BE & FE | Rejected (`422` on BE / `valid: false, reason: 'too_large'` on FE) | `REQ-010-05` |
| `data:image/svg+xml;base64,...` (SVG XSS vector) | BE & FE | Rejected (`422` on BE / `valid: false` on FE) | `REQ-010-05` |
| `javascript:alert(1)` or `data:text/html;base64,...` | BE & FE | Rejected (`422` on BE / `valid: false` on FE) | `REQ-010-05` |
| `https://example.com/avatar.jpg` or `http://...` | BE & FE | Rejected (`422` on BE / `valid: false` on FE) | `REQ-010-05` |
| `""` or `"   "` (empty/whitespace string) | BE & FE | Rejected (`422` on BE / `valid: false` on FE) | `REQ-010-05` |
| `data:image/jpeg;base64,!!!invalid!!!` (malformed base64) | BE & FE | Rejected (`422` on BE / `valid: false` on FE) | `REQ-010-05` |
| `data:image/jpeg;base64,<valid base64 of "<script>">` (spoofed magic bytes) | BE | Rejected (`422` — magic bytes mismatch) | `REQ-010-05` |
| Missing or invalid Bearer JWT | BE | Rejected (`401 Unauthorized`) | `REQ-010-06` |
| User taps **Cancel** or dismisses OS picker/camera | FE (Android & Web) | No API call, no error banner, avatar unchanged | `REQ-010-08` |
| Camera permission denied on Android | FE (Android) | No crash, alert + inline error shown, avatar unchanged | `REQ-010-08` |
| Web user taps avatar | FE (Web) | Modal shows **Choose from gallery**, optional **Remove photo**, **Cancel** (**Take photo** hidden) | `REQ-010-01` |
| Google Sign-In with Google `picture` claim & no custom photo | BE & FE | `user.picture` set from Google `picture` claim; `<UserAvatar />` renders Google photo | `REQ-010-14` |
| Google Sign-In with existing custom uploaded photo | BE & FE | Custom photo preserved; Google `picture` does not overwrite | `REQ-010-07`, `REQ-010-14` |
| Google Sign-In with no Google `picture` claim & no custom photo | BE & FE | `user.picture` remains `null`; `<UserAvatar />` renders initial-letter placeholder | `REQ-010-14` |

### Truth Table 2 — Reminder Delete / Archive Authorization (`DELETE /reminders/{id}`)

| Caller Role | `reminder.status` | `DELETE /reminders/{id}` | Incoming Tab UI Action | Outgoing Tab UI Action | Ref |
| --- | --- | --- | --- | --- | --- |
| Creator (`creator_id == me`) | `Created` | `200 {"ok": true}` | — | Trash (Delete) button | `REQ-010-13` |
| Creator (`creator_id == me`) | `Completed` | `200 {"ok": true}` | — | Trash (Delete) button | `REQ-010-13` |
| Recipient (`recipient_id == me`) | `Created` | `403 Forbidden` | Checkmark (Complete) button only | — | `REQ-010-13` |
| Recipient (`recipient_id == me`) | `Completed` | `200 {"ok": true}` | Archive button (`reminders.archive`) | — | `REQ-010-13` |
| Unrelated user | Any | `403 Forbidden` | Not visible | Not visible | `REQ-010-13` |
| Reminder does not exist | N/A | `404 Not Found` | — | — | `REQ-010-13` |

---

## API & Data Contract

### Auth Picture Endpoints (`app/auth/router.py`)

- **`PUT /auth/me/picture`** (`Authorization: Bearer <token>`, `ProfilePictureUpdate { picture: string | null }` -> `200 UserRead` | `401` | `422`)
- **`DELETE /auth/me/picture`** (`Authorization: Bearer <token>` -> `200 UserRead` with `picture: null` | `401`)
- **`POST /auth/login` (Google OAuth `picture` fallback):** Uses the verified Google ID token `picture` claim to populate `user.picture` when available and no custom uploaded picture is set; preserves existing custom uploaded photos.

### Enriched Reminders & Archive Endpoints (`app/reminders/router.py` & `models.py`)

- **`ReminderUserSummary`:**
  ```json
  {
    "id": 2,
    "username": "alice",
    "full_name": "Alice Smith",
    "picture": "data:image/jpeg;base64,/9j/4AAQ..."
  }
  ```
- **`ReminderRead` (backward-compatible extension on `GET /reminders/`, `POST /reminders/`, `PUT /reminders/{id}`):**
  ```json
  {
    "id": 10,
    "title": "Buy milk",
    "description": "2% organic",
    "due_date": "2026-12-21T10:00:00Z",
    "severity": "Medium",
    "status": "Completed",
    "creator_id": 2,
    "recipient_id": 1,
    "created_at": "2026-12-20T12:00:00Z",
    "creator": { "id": 2, "username": "alice", "full_name": "Alice Smith", "picture": "..." },
    "recipient": { "id": 1, "username": "bob", "full_name": "Bob Jones", "picture": null }
  }
  ```
- **`DELETE /reminders/{reminder_id}`:** Allowed for `creator_id == current_user.id` OR `(recipient_id == current_user.id and status == ReminderStatus.Completed)` -> `200 {"ok": true}` | `403` | `404`.

### Database Schema (`app/auth/models.py`)

- Existing `User.picture: Optional[str] = None` compiles in PostgreSQL to unbounded `VARCHAR` (`AutoString()`). **No database migration is required.**

### Frontend State (`context/AuthContext.tsx`)

- Export `User` interface with `picture?: string | null`.
- Expose `updateUserPicture: (picture: string | null) => void` and `refreshUser: () => Promise<void>` on `AuthContextType`.

---

## UI, Platform (Web vs Android) & i18n Impact

### UI / Styling (`STYLE-RULES.md` Compliance)
- **Shared `<UserAvatar />` (`components/user-avatar.tsx`):** Circular avatar rendering `<Image source={{ uri }} />` when `uri` is truthy or a `colors.accentSolid` (`#1E6DAC`) initial circle with `colors.paper` display-font letter fallback. Reused in `app/(tabs)/profile.tsx` (`size={96}`) and `app/(tabs)/index.tsx` (`size={30}`).
- **Profile Screen (`app/(tabs)/profile.tsx`):** Avatar wrapped in `TouchableOpacity` (`testID="profile-avatar-button"`) with `30×30` cobalt `#1E6DAC` edit badge (`pencil` icon), loading overlay + status label, and inline error banner (`colors.danger`).
- **Action Sheet (`components/profile-photo-sheet.tsx`):** Themed React Native `Modal` (bottom-sheet with safe-area padding on narrow mobile; centered dialog on wide Web), themed via `useAppTheme()`.
- **Reminder Cards (`app/(tabs)/index.tsx`):** Compact single-line counterparty header row (`<UserAvatar size={30} />` + `From: <name>` / `To: <name>`, `numberOfLines={1}`, `flexShrink: 1`) designed to stay crisp on `360×780 dp` Galaxy S25 screens; Completed incoming reminders display a compact pill Archive button (`archivebox` icon + `reminders.archive`) in `actionsRow`.

### Localization (`i18n/en.json` & `i18n/pl.json`)

| Key | English (`i18n/en.json`) | Polish (`i18n/pl.json`) |
| --- | --- | --- |
| `profile.changePhoto` | `"Change profile photo"` | `"Zmień zdjęcie profilowe"` |
| `profile.takePhoto` | `"Take photo"` | `"Zrób zdjęcie"` |
| `profile.chooseFromGallery` | `"Choose from gallery"` | `"Wybierz z galerii"` |
| `profile.removePhoto` | `"Remove photo"` | `"Usuń zdjęcie"` |
| `profile.cancel` | `"Cancel"` | `"Anuluj"` |
| `profile.uploading` | `"Updating photo..."` | `"Aktualizowanie zdjęcia..."` |
| `profile.removing` | `"Removing photo..."` | `"Usuwanie zdjęcia..."` |
| `profile.permissionDeniedTitle` | `"Permission required"` | `"Wymagane uprawnienie"` |
| `profile.cameraPermissionDenied` | `"Camera permission is required to take a profile photo. You can enable it in system settings."` | `"Uprawnienie do aparatu jest wymagane, aby zrobić zdjęcie profilowe. Możesz je włączyć w ustawieniach systemu."` |
| `profile.galleryPermissionDenied` | `"Photo access is required to choose a profile picture. You can enable it in system settings."` | `"Dostęp do zdjęć jest wymagany, aby wybrać zdjęcie profilowe. Możesz go włączyć w ustawieniach systemu."` |
| `profile.uploadError` | `"Failed to update profile photo. Please try again."` | `"Nie udało się zaktualizować zdjęcia profilowego. Spróbuj ponownie."` |
| `profile.removeError` | `"Failed to remove profile photo. Please try again."` | `"Nie udało się usunąć zdjęcia profilowego. Spróbuj ponownie."` |
| `profile.tooLargeError` | `"Selected image is too large. Please choose a smaller photo."` | `"Wybrane zdjęcie jest za duże. Wybierz mniejsze zdjęcie."` |
| `reminders.from` | `"From:"` | `"Od:"` |
| `reminders.to` | `"To:"` | `"Do:"` |
| `reminders.archive` | `"Archive"` | `"Archiwizuj"` |
| `reminders.unknownUser` | `"Unknown user"` | `"Nieznany użytkownik"` |

### Privacy / GDPR & Permissions
- **No `READ_CONTACTS`:** Unchanged; strictly forbidden.
- **No `RECORD_AUDIO`:** Blocked in `app.json` (`android.blockedPermissions`) and stripped in `android/app/src/main/AndroidManifest.xml` via `tools:node="remove"`.
- **Android Photo Picker:** Android 13+ gallery selection uses the system Photo Picker without broad `READ_MEDIA_IMAGES` permissions.
- **On-Demand `CAMERA`:** Requested at runtime *only* when the user explicitly taps **Take photo**.
- **User Control & Deletion:** Users can remove their profile picture anytime via `DELETE /auth/me/picture`.
- **Privacy Policy Alignment (`CONSTITUTION.md` §2):** Update EN & PL collected-data bullets in `public/privacy/index.html` to disclose optional user-uploaded profile photos (shared with friends on reminders, removable anytime) and on-demand camera access.

---

## Verification Checklist

- [ ] All EARS requirements (`REQ-010-01`..`REQ-010-14`) and both truth tables verified.
- [ ] Google Sign-In takes the Google OAuth `picture` claim when available and no custom photo is set, preserves custom uploaded photos across logins, and falls back to initials when neither is available.
- [ ] Backend `pytest` suite passes for `/auth/me/picture` (PUT/DELETE/validation/auth) and `/reminders/` (batch-enriched `creator`/`recipient` summaries + recipient delete Completed `200` / Created `403`).
- [x] Frontend Node `node:test` unit suite (`utils/__tests__/profilePicture.test.ts`) passes.
- [x] `i18n/en.json` and `i18n/pl.json` have matching non-empty `profile.*` and `reminders.*` keys.
- [x] `npx tsc --noEmit`, `npm run lint`, and `npx expo export -c --platform web` all exit `0`.
- [x] Merged Android manifest contains zero `READ_CONTACTS` and zero `RECORD_AUDIO`.
- [ ] Backend deployed to Cloud Run (`remindanyone`, `us-central1`) and live `/auth/me/picture` + `/reminders/` verified.
- [ ] Dual-emulator QA (`pixel_34` `411×914 dp` + `galaxy_s25_34` `360×780 dp`) visually verified in Light & Dark themes (Profile photo sheet + Reminder avatars + Archive Completed button) with zero `FATAL EXCEPTION` / `ReactNativeJS.*Error`.
