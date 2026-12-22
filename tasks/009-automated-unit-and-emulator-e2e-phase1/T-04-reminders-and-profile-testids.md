## Task T-04: Add Reminders & Profile `testID`s and icon-only `accessibilityLabel`s
- **Depends on:** none
- **Allowed files (edit ONLY these):**
  - `app/(tabs)/index.tsx`
  - `app/(tabs)/profile.tsx`
- **Read-only reference files:**
  - `components/app-button.tsx` (spreads `{...rest}` onto `<TouchableOpacity>`)
  - `specs/features/009-automated-unit-and-emulator-e2e-phase1.md` (Selector Contract Table)
- **Requirement refs:** `REQ-009-01`

### Goal
Wire all Reminders and Profile `testID` selectors from the `FEAT-009` Selector Contract Table and add `accessibilityRole="button"` + `accessibilityLabel` to the icon-only checkmark, delete, and create FAB buttons in `app/(tabs)/index.tsx` with zero visual changes.

### Pre-Verified Anchors
1. `app/(tabs)/index.tsx`:
   - Line 101 card `<View style={[styles.card, ...]}>` → add `testID={`reminder-card-${item.id}`}`
   - Line 159 complete `<TouchableOpacity onPress={() => markCompleted(item.id)} ...>` → add `testID={`reminder-complete-${item.id}`}`, `accessibilityRole="button"`, `accessibilityLabel={`Mark reminder ${item.id} completed`}`
   - Line 165 delete `<TouchableOpacity onPress={() => deleteReminder(item.id)} ...>` → add `testID={`reminder-delete-${item.id}`}`, `accessibilityRole="button"`, `accessibilityLabel={`Delete reminder ${item.id}`}`
   - Line 191 incoming tab `<TouchableOpacity ... onPress={() => setActiveTab('received')} ...>` → add `testID="reminders-tab-incoming"`
   - Line 216 outgoing tab `<TouchableOpacity ... onPress={() => setActiveTab('sent')} ...>` → add `testID="reminders-tab-outgoing"`
   - Line 244 `<FlatList ... />` → add `testID="reminders-list"`
   - Line 271 FAB `<TouchableOpacity style={[styles.fab, ...]} onPress={() => router.push('/reminders/create')} ...>` → add `testID="reminders-fab-create"`, `accessibilityRole="button"`, `accessibilityLabel={t('createReminder.title')}`
2. `app/(tabs)/profile.tsx`:
   - Line 127 `<AppButton title={t('profile.signOut')} onPress={signOut} variant="secondary" />` → add `testID="profile-sign-out"`

### Contract / Edge Cases
- **Verified i18n note:** `createReminder.title` exists in both `i18n/en.json` and `i18n/pl.json`. `reminders.markCompleted` / `reminders.delete` do **not** exist in `i18n/*.json`; do NOT reference nonexistent keys or edit `i18n/`.
- **Behavior:** `fetchReminders`, `markCompleted`, `deleteReminder`, notification sync/cancellation, and `signOut` remain completely unchanged.

### Do NOT
- Do not modify files outside **Allowed files**.
- Do not edit `i18n/`, styles, layout, colors, or notification calls.

### Verification Gate (must pass before finishing)
- Command: `npx tsc --noEmit && npm run lint`
- Expected: exit code 0, zero errors (pre-existing `exhaustive-deps` warnings may remain unchanged).
- Return: changed files and gate result (≤10 lines).
