## Task T-02: Add E2E LogBox suppression and Welcome `testID`
- **Depends on:** none
- **Allowed files (edit ONLY these):**
  - `app/_layout.tsx`
  - `app/(auth)/welcome.tsx`
- **Read-only reference files:**
  - `components/app-button.tsx` (extends `TouchableOpacityProps`, spreads `{...rest}`)
- **Requirement refs:** `REQ-009-01`, `REQ-009-02`

### Goal
Suppress React Native LogBox overlays when `EXPO_PUBLIC_E2E === 'true'` in `app/_layout.tsx`, and add `testID="welcome-get-started"` to the primary Get Started button in `app/(auth)/welcome.tsx` with zero visual changes.

### Pre-Verified Anchors
1. `app/_layout.tsx`:
   - Line 10: `import { AppState, Platform } from 'react-native';` → add `LogBox`.
   - Lines 23–27: right after `SplashScreen.preventAutoHideAsync();` add:
     ```ts
     if (process.env.EXPO_PUBLIC_E2E === 'true') {
       LogBox.ignoreAllLogs(true);
     }
     ```
2. `app/(auth)/welcome.tsx` lines 221–227:
   ```tsx
              <AppButton
                testID="welcome-get-started"
                title={t('welcome.getStarted')}
                onPress={() => router.replace('/(auth)/login')}
                variant="primary"
                fullWidth={false}
                compact={!isDesktop}
              />
   ```

### Contract / Edge Cases
- **Normal dev/prod (`EXPO_PUBLIC_E2E` unset or !== `'true'`):** `LogBox` behaves unchanged.
- **E2E mode (`EXPO_PUBLIC_E2E === 'true'`):** `LogBox.ignoreAllLogs(true)` runs before `RootLayout` mounts so warning banners cannot block Maestro taps.
- **Welcome UI:** Preserves 3-card shuffled deck, logo sizing, toggles, and styling per `STYLE-RULES.md`.

### Do NOT
- Do not modify files outside **Allowed files**.
- Do not alter notification listeners, routing, fonts, splash screen, or Welcome layout/styles.

### Verification Gate (must pass before finishing)
- Command: `npx tsc --noEmit && node -e 'const fs=require("fs"),a=require("assert"); a.ok(fs.readFileSync("app/_layout.tsx","utf8").includes("LogBox.ignoreAllLogs(true)")); a.ok(fs.readFileSync("app/(auth)/welcome.tsx","utf8").includes("testID=\"welcome-get-started\"")); console.log("OK");'`
- Expected: exit code 0, prints `OK`.
- Return: changed files and gate result (≤10 lines).
