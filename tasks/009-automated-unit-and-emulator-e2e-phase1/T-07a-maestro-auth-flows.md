## Task T-07a: Create Maestro auth flows (`login-dev`, `sign-out`)
- **Depends on:** `T-02`, `T-03`, `T-04`
- **Allowed files (edit ONLY these):**
  - `e2e/flows/login-dev.yaml`
  - `e2e/flows/sign-out.yaml`
- **Read-only reference files:**
  - `specs/features/009-automated-unit-and-emulator-e2e-phase1.md` (Selector Contract Table)
- **Requirement refs:** `REQ-009-05`, `REQ-009-07`

### Goal
Author Maestro YAML flows for signing in via `Dev Login` (`login-dev.yaml`) and signing out from Profile (`sign-out.yaml`) using `testID` (`id:`) selectors strictly from the `FEAT-009` Selector Contract Table.

### Pre-Verified Selectors & App ID
- `appId: com.wlodek14a.remindanyonefe`
- Allowed `id:` values in these two flows:
  - `welcome-get-started`
  - `login-dev`
  - `login-google`
  - `tab-reminders`
  - `tab-profile`
  - `profile-sign-out`

### Contract / Edge Cases
- **`e2e/flows/login-dev.yaml`:**
  1. `launchApp` (do NOT pass `clearState: true` so existing channels/permissions remain intact unless caller resets).
  2. Conditionally tap `welcome-get-started` when visible (`runFlow: { when: { visible: { id: "welcome-get-started" } }, commands: [{ tapOn: { id: "welcome-get-started" } }] }`).
  3. Wait for and tap `login-dev` (`extendedWaitUntil` with timeout `15000` for `login-dev`, then `tapOn: { id: "login-dev" }`).
  4. Assert `tab-reminders` becomes visible (`extendedWaitUntil` timeout `15000`).
- **`e2e/flows/sign-out.yaml`:**
  1. `tapOn: { id: "tab-profile" }`.
  2. `scrollUntilVisible: { element: { id: "profile-sign-out" }, direction: DOWN }` (handles small screens safely).
  3. `tapOn: { id: "profile-sign-out" }`.
  4. Assert `login-google` becomes visible (`extendedWaitUntil` timeout `15000`).

### Do NOT
- Do not modify files outside **Allowed files**.
- Do not use raw pixel coordinates (`point:`, `start:`, `end:` coordinates) or localized text matchers.
- Do not reference any `id:` outside the `FEAT-009` Selector Contract Table.

### Verification Gate (must pass before finishing)
- Command:
  ```bash
  node -e '
    const fs=require("fs"), a=require("assert");
    const allowed = new Set(["welcome-get-started","login-dev","login-google","tab-reminders","tab-profile","profile-sign-out"]);
    for (const f of ["e2e/flows/login-dev.yaml","e2e/flows/sign-out.yaml"]) {
      const s = fs.readFileSync(f,"utf8");
      a.ok(s.includes("appId: com.wlodek14a.remindanyonefe"), f);
      a.ok(!/point\s*:/i.test(s), f + " contains coordinate point:");
      const ids = [...s.matchAll(/id:\s*["'\'']?([a-z0-9-${}_]+)["'\'']?/g)].map(m=>m[1]);
      a.ok(ids.length > 0, f + " has no id selectors");
      for (const id of ids) a.ok(allowed.has(id), `${f}: unexpected id ${id}`);
    }
    console.log("OK");
  '
  ```
- Expected: exit code 0, prints `OK`.
- Return: created files and gate result (≤10 lines).
