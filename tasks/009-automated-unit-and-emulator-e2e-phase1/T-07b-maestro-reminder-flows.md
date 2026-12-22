## Task T-07b: Create Maestro reminder flows (`refresh-reminders`, `complete-reminder`)
- **Depends on:** `T-04`
- **Allowed files (edit ONLY these):**
  - `e2e/flows/refresh-reminders.yaml`
  - `e2e/flows/complete-reminder.yaml`
- **Read-only reference files:**
  - `specs/features/009-automated-unit-and-emulator-e2e-phase1.md` (Selector Contract Table)
- **Requirement refs:** `REQ-009-05`, `REQ-009-07`

### Goal
Author Maestro YAML flows for pulling to refresh the incoming Reminders list (`refresh-reminders.yaml`) and marking a specific reminder completed by `${REMINDER_ID}` (`complete-reminder.yaml`) using `id:` selectors only.

### Pre-Verified Selectors & App ID
- `appId: com.wlodek14a.remindanyonefe`
- Allowed `id:` values in these two flows:
  - `tab-reminders`
  - `reminders-tab-incoming`
  - `reminders-list`
  - `reminder-card-${REMINDER_ID}`
  - `reminder-complete-${REMINDER_ID}`

### Contract / Edge Cases
- **`e2e/flows/refresh-reminders.yaml`:**
  1. `tapOn: { id: "tab-reminders" }`
  2. `tapOn: { id: "reminders-tab-incoming" }`
  3. `extendedWaitUntil: { visible: { id: "reminders-list" }, timeout: 10000 }`
  4. Pull-to-refresh using `swipe: { from: { id: "reminders-list" }, direction: DOWN }` (element-relative swipe; zero raw coordinates), followed by short wait for sync (`waitForAnimationToEnd` or `sleep: 1500` equivalent — Maestro uses `extendedWaitUntil` or `repeat`).
- **`e2e/flows/complete-reminder.yaml`:**
  1. Expects env var `REMINDER_ID` passed via `maestro test -e REMINDER_ID=<id>`.
  2. `tapOn: { id: "tab-reminders" }`
  3. `tapOn: { id: "reminders-tab-incoming" }`
  4. `scrollUntilVisible: { element: { id: "reminder-complete-${REMINDER_ID}" }, direction: DOWN }`
  5. `tapOn: { id: "reminder-complete-${REMINDER_ID}" }`
  6. `extendedWaitUntil: { notVisible: { id: "reminder-complete-${REMINDER_ID}" }, timeout: 10000 }`

### Do NOT
- Do not modify files outside **Allowed files**.
- Do not use raw pixel coordinates (`point:`, `start:`, `end:` coordinates) or localized text matchers.
- Do not reference any `id:` outside the `FEAT-009` Selector Contract Table.

### Verification Gate (must pass before finishing)
- Command:
  ```bash
  node -e '
    const fs=require("fs"), a=require("assert");
    const allowed = new Set(["tab-reminders","reminders-tab-incoming","reminders-list","reminder-card-${REMINDER_ID}","reminder-complete-${REMINDER_ID}"]);
    for (const f of ["e2e/flows/refresh-reminders.yaml","e2e/flows/complete-reminder.yaml"]) {
      const s = fs.readFileSync(f,"utf8");
      a.ok(s.includes("appId: com.wlodek14a.remindanyonefe"), f);
      a.ok(!/point\s*:/i.test(s), f + " contains coordinate point:");
      const ids = [...s.matchAll(/id:\s*["'\'']?([a-z0-9-${}_]+)["'\'']?/g)].map(m=>m[1]);
      a.ok(ids.length > 0, f + " has no id selectors");
      for (const id of ids) a.ok(allowed.has(id), `${f}: unexpected id ${id}`);
    }
    a.ok(fs.readFileSync("e2e/flows/complete-reminder.yaml","utf8").includes("${REMINDER_ID}"));
    console.log("OK");
  '
  ```
- Expected: exit code 0, prints `OK`.
- Return: created files and gate result (≤10 lines).
