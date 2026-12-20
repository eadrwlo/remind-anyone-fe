## Task T-02: Add missing Polish `notifications.*` i18n keys
- **Depends on:** none
- **Allowed files (edit ONLY these):**
  - `i18n/en.json`
  - `i18n/pl.json`
- **Read-only reference files:**
  - `specs/features/006-android-local-notification-scheduling.md` (Localization section)
- **Requirement refs:** `REQ-006-05`, `REQ-006-06`, `TC-00`

### Goal
Ensure both `i18n/en.json` and `i18n/pl.json` contain matching `notifications` translation objects. `i18n/en.json` **already** has `notifications.*` (lines 109–113) — verify it only and do **not** duplicate it. Add the matching Polish `notifications` block to `i18n/pl.json` after `"footer"`.

### Pre-Verified Values
Already present in `i18n/en.json` (verify only — do not duplicate):
```json
  "notifications": {
    "channelName": "Reminder Alerts",
    "localTitle": "Reminder: {{title}}",
    "localBodyDue": "Due: {{time}}"
  }
```

Add to `i18n/pl.json` (after the closing `}` of `"footer"`):
```json
  "notifications": {
    "channelName": "Alerty przypomnień",
    "localTitle": "Przypomnienie: {{title}}",
    "localBodyDue": "Termin: {{time}}"
  }
```

### Contract / Edge Cases
- Both files must remain valid JSON with identical keys under `notifications`: `channelName`, `localTitle`, `localBodyDue`.
- Interpolation placeholders `{{title}}` and `{{time}}` must match exactly in EN and PL.

### Do NOT
- Do not modify files outside **Allowed files**.
- Do not duplicate the `"notifications"` key in `i18n/en.json`.
- Do not alter any other existing translation keys in either file.

### Verification Gate (must pass before finishing)
- Command:
  ```bash
  node -e '
    const en = require("./i18n/en.json").notifications;
    const pl = require("./i18n/pl.json").notifications;
    const keys = ["channelName", "localTitle", "localBodyDue"];
    for (const k of keys) {
      if (!en?.[k] || !pl?.[k]) throw new Error("Missing key: notifications." + k);
    }
    if (Object.keys(en).sort().join(",") !== Object.keys(pl).sort().join(",")) {
      throw new Error("Key mismatch between EN and PL notifications objects");
    }
    console.log("PASS:", { en, pl });
  ' && npx tsc --noEmit
  ```
- Expected: exit code 0, prints `PASS` with both EN and PL `notifications` objects.
- Return: short summary of changed files and gate result (≤10 lines).
