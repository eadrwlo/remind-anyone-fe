# Feature Spec: Reminder Photo Attachments & Done Proof

## Metadata

- **Feature ID:** `FEAT-018`
- **Status:** `Implemented`
- **Owner:** `remind-anyone-fe` (+ `remind-anyone-be-fastapi`)
- **Last Updated:** `2026-12-25`

---

## Goal & Non-Goals

### Goal
Allow users to attach a clear, readable photo (e.g., handwritten grocery list, product label, receipt, or visual proof of completion) to a reminder in two moments:
1. **Attachment Photo (on creation):** Sender optionally attaches a photo when creating a reminder so the recipient can see what is needed.
2. **Done Proof Photo (on completion):** Recipient optionally attaches a photo when marking an incoming reminder as `Completed` so the sender can verify completion.

Both photos are compressed client-side to preserve legibility (including handwritten grocery lists and small product labels) while keeping backend storage and `GET /reminders/` payloads fast via lazy-loaded photo endpoints.

### Non-Goals
- Multi-photo galleries per reminder (v1 supports at most 1 attachment photo + 1 completion proof photo per reminder).
- Editing/replacing photos after creation or completion.
- Cloud object storage / GCS bucket migration (v1 uses lazy-loaded Postgres endpoints with a strict 500 KB cap).
- Sending image bytes inside Expo Push Notification payloads (strictly forbidden due to the 4 KB push payload limit).

---

## EARS Requirements

1. **Photo Compression & Validation:**
   - **WHEN** a user picks or captures a photo for a reminder attachment or completion proof, the frontend SHALL resize it preserving aspect ratio so the longer edge is at most **`1440 px`** (never upscaling smaller images) and encode as JPEG at **`quality = 0.76`**.
   - **IF** the resulting base64 Data URI exceeds **`500 KB`** (`512,000` UTF-8 bytes), **THEN** the frontend SHALL automatically re-encode at max long edge **`1280 px`** and **`quality = 0.68`**.
   - **IF** the Data URI still exceeds `500 KB` or is not a valid `image/jpeg`, `image/png`, or `image/webp` Data URI, **THEN** the frontend SHALL reject it with a localized error message without calling the API.
   - **WHEN** the backend receives `attachment_photo` (on `POST /reminders/`) or `completion_photo` (on `PUT /reminders/{id}`), the backend SHALL validate that it is a valid `data:image/(jpeg|png|webp);base64,...` Data URI with UTF-8 byte length `<= 512,000` bytes; otherwise it SHALL respond with `422 Unprocessable Entity`.

2. **Sender Photo Attachment (`POST /reminders/` & `app/reminders/create.tsx`):**
   - **WHILE** composing a reminder in `app/reminders/create.tsx`, the user SHALL see an optional **"Attach photo"** section offering Camera / Gallery selection (on native) or Gallery selection (on Web).
   - **WHEN** a photo is selected, the form SHALL display a rounded thumbnail preview with a remove (`×`) button.
   - **WHEN** the user submits the form with an attached photo, `POST /reminders/` SHALL persist `attachment_photo` on the reminder and return `has_attachment_photo: true` (without embedding raw base64 in list/read responses).

3. **Recipient Done Proof (`PUT /reminders/{id}` & `app/(tabs)/index.tsx`):**
   - **WHILE** viewing an active Incoming reminder card, the `[✓ Mark as done]` pill SHALL remain a fast 1-tap completion without a photo, AND an adjacent compact **`[📷 Proof]`** button (`testID="reminder-complete-with-photo-${id}"`) SHALL allow completing the reminder with a proof photo.
   - **WHEN** the user taps `[📷 Proof]`, chooses Camera or Gallery (or Web file picker), and confirms a photo, the frontend SHALL call `PUT /reminders/{id}` with `{ status: "Completed", completion_photo }` and refresh the reminders list.
   - **WHEN** the backend handles `PUT /reminders/{id}` with `completion_photo`, **IF** the caller is not the recipient or `status` is not `"Completed"` (and reminder is not already completed), **THEN** the backend SHALL reject with `403 Forbidden` or `400 Bad Request`.

4. **Lazy Photo Loading & Full-Screen Viewer (`GET /reminders/{id}/photo/{kind}`):**
   - **WHEN** `GET /reminders/` is called, the backend SHALL return `has_attachment_photo: bool` and `has_completion_photo: bool` on every `ReminderRead` item and SHALL NOT include raw photo base64 strings in `GET /reminders/`.
   - **WHEN** a card has `has_attachment_photo === true`, it SHALL render a compact side micro-thumbnail (`52×52` when single, `46×46` when paired, `testID="reminder-attachment-thumb-${id}"`) tucked on the right side of the card body (adding zero extra vertical card height), lazy-fetched via `GET /reminders/{id}/photo/attachment` and cached in memory.
   - **WHEN** a completed card has `has_completion_photo === true`, it SHALL render a compact side micro-thumbnail (`46×46`, `testID="reminder-proof-thumb-${id}"`) with a small green check badge in the corner, lazy-fetched via `GET /reminders/{id}/photo/completion`.
   - **WHEN** the user taps either thumbnail, a full-screen photo viewer modal (`testID="reminder-photo-viewer-modal"`) SHALL open showing the full image (`resizeMode="contain"`) and a close button (`testID="reminder-photo-viewer-close"`).
   - **WHEN** `GET /reminders/{id}/photo/{kind}` (`kind` in `attachment | completion`) is called:
     - **IF** reminder does not exist or photo is null → `404 Not Found`.
     - **IF** caller is neither `creator_id` nor `recipient_id` → `403 Forbidden`.
     - **OTHERWISE** → `200 OK` returning `{ "photo": "<data-uri>" }`.

### Permission & Role Truth Table

| Action | Caller = Creator | Caller = Recipient | Caller = Other User |
| :--- | :--- | :--- | :--- |
| `POST /reminders/` with `attachment_photo` | Allowed (if friend) | N/A | N/A |
| `PUT /reminders/{id}` with `status=Completed` + `completion_photo` | `403 Forbidden` | Allowed | `403 Forbidden` |
| `GET /reminders/{id}/photo/attachment` | `200 OK` (or `404` if none) | `200 OK` (or `404` if none) | `403 Forbidden` |
| `GET /reminders/{id}/photo/completion` | `200 OK` (or `404` if none) | `200 OK` (or `404` if none) | `403 Forbidden` |

---

## API & Data Contract

- **Database (`Reminder` table):**
  - `attachment_photo: Optional[str]` (`TEXT`, nullable)
  - `completion_photo: Optional[str]` (`TEXT`, nullable)
  - Idempotent migration in `app/core/database.py` (`init_db()`): `ALTER TABLE reminder ADD COLUMN IF NOT EXISTS attachment_photo TEXT` and `ALTER TABLE reminder ADD COLUMN IF NOT EXISTS completion_photo TEXT` (gated on PostgreSQL).
- **Schemas (`app/reminders/models.py`):**
  - `ReminderCreate`: add `attachment_photo: Optional[str] = None`
  - `ReminderUpdate`: add `completion_photo: Optional[str] = None`
  - `ReminderRead`: add `has_attachment_photo: bool = False`, `has_completion_photo: bool = False`
  - `ReminderPhotoRead`: `{ photo: str }`
- **Push Notifications (`_build_reminder_push_data`):**
  - NEVER include `attachment_photo` or `completion_photo` strings in Expo push payloads.

---

## UI, Platform (Web vs Android), i18n & Privacy Impact

- **UI / Styling:** Follows `STYLE-RULES.md` (`#1E6DAC` accent, Light & Dark modes, Cinema & Frontier styles). Uses existing mapped icons (`camera.fill`, `photo.fill`, `xmark`).
- **Web vs Android:** Native offers Camera + Photo Library picker; Web uses Photo Library file picker gracefully (`Platform.OS === 'web'`).
- **Localization (`i18n/en.json` & `i18n/pl.json`):** Matching keys under `createReminder.*` and `reminders.*`:
  - `createReminder.attachPhotoLabel`, `createReminder.takePhoto`, `createReminder.chooseFromGallery`, `createReminder.removePhoto`, `createReminder.photoTooLarge`, `createReminder.photoError`
  - `reminders.doneWithPhoto`, `reminders.attachmentPhotoBadge`, `reminders.proofPhotoBadge`, `reminders.photoViewerClose`, `reminders.photoLoadError`, `reminders.chooseProofSourceTitle`
- **Privacy & GDPR (`specs/CONSTITUTION.md`):**
  - Zero device contacts access (`expo-contacts` remains absent).
  - Photos are deleted automatically when the parent reminder is deleted.
  - Access strictly restricted to `creator_id` and `recipient_id`.

---

## Verification Checklist

- [ ] Backend pytest suite passes covering create with attachment, complete with proof, lazy fetch `200`/`403`/`404`, and `422` oversize/invalid photo rejection.
- [ ] Unit tests in `utils/__tests__/reminderPhoto.test.ts` cover resize dimension math and Data URI validation (`<= 500 KB`).
- [ ] `i18n/en.json` and `i18n/pl.json` have 100% key parity.
- [ ] `npx tsc --noEmit`, `npm run lint`, `node --test utils/__tests__/*.test.ts`, and `npx expo export -c --platform web` all pass with 0 errors.
- [ ] Dual-emulator E2E & visual QA (`pixel_34` and `galaxy_s25_34`) pass in Light and Dark modes.
