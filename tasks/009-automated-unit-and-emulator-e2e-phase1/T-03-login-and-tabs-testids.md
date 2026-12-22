## Task T-03: Add Login `testID`s, E2E dev-login guard, and Bottom Tab `testID`s
- **Depends on:** none
- **Allowed files (edit ONLY these):**
  - `app/(auth)/login.tsx`
  - `app/(tabs)/_layout.tsx`
- **Read-only reference files:**
  - `components/app-button.tsx` (spreads `{...rest}` onto `<TouchableOpacity>`)
  - `components/haptic-tab.tsx` (spreads `{...props}` onto `<PlatformPressable>`)
- **Requirement refs:** `REQ-009-01`, `REQ-009-02`

### Goal
Expose `login-google` and `login-dev` on `LoginScreen` (enabling `login-dev` when `__DEV__ || process.env.EXPO_PUBLIC_E2E === 'true'`), and add `tabBarButtonTestID` to the three visible tabs in `app/(tabs)/_layout.tsx` using the verified `@react-navigation/bottom-tabs` v7 API.

### Pre-Verified Anchors
1. `app/(auth)/login.tsx` lines 155–169:
   ```tsx
        <AppButton
          testID="login-google"
          disabled={isLoading}
          title={isLoading ? t('login.signingIn') : t('login.signInGoogle')}
          onPress={handleGoogleSignIn}
          variant="primary"
        />

        {(__DEV__ || process.env.EXPO_PUBLIC_E2E === 'true') && (
          <AppButton
            testID="login-dev"
            title={t('login.devLogin')}
            onPress={() => signIn('test-token')}
            variant="secondary"
            style={{ marginTop: 12 }}
          />
        )}
   ```
2. `app/(tabs)/_layout.tsx` lines 39–59 (`@react-navigation/bottom-tabs` `^7.4.0` uses `tabBarButtonTestID`, NOT v6's removed `tabBarTestID`):
   - `name="index"` → add `tabBarButtonTestID: 'tab-reminders'` in `options`
   - `name="friends"` → add `tabBarButtonTestID: 'tab-friends'` in `options`
   - `name="profile"` → add `tabBarButtonTestID: 'tab-profile'` in `options`

### Contract / Edge Cases
- **Production (`__DEV__ === false`, `EXPO_PUBLIC_E2E !== 'true'`):** `login-dev` stays hidden.
- **E2E (`EXPO_PUBLIC_E2E === 'true'`):** `login-dev` renders even in non-dev bundles (prepares for Phase 2 `assembleE2e`).
- **Tab bar:** Visual styling, icons, labels, and `explore` (`href: null`) remain untouched.

### Do NOT
- Do not modify files outside **Allowed files**.
- Do not use deprecated `tabBarTestID`.
- Do not edit `app/(auth)/login.web.tsx` or `components/haptic-tab.tsx`.

### Verification Gate (must pass before finishing)
- Command: `npx tsc --noEmit && node -e 'const fs=require("fs"),a=require("assert"); const l=fs.readFileSync("app/(auth)/login.tsx","utf8"); const t=fs.readFileSync("app/(tabs)/_layout.tsx","utf8"); for (const s of ["login-google","login-dev","EXPO_PUBLIC_E2E"]) a.ok(l.includes(s), s); for (const s of ["tabBarButtonTestID","tab-reminders","tab-friends","tab-profile"]) a.ok(t.includes(s), s); console.log("OK");'`
- Expected: exit code 0, prints `OK`.
- Return: changed files and gate result (≤10 lines).
