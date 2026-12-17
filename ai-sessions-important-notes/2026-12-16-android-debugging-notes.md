# Android & Layout Debugging Notes (2026-12-16)

Summary of issues encountered and resolved while testing `remind-anyone-fe` on Android (physical device + local emulator).

---

## 1. Android Edge-to-Edge Layout & Safe-Area Fixes

- **Symptom:** Bottom tabs (`Profile`, `Friends`, `Reminders`) were unclickable/clipped by the Android navigation bar; pre-login (`Welcome`, `Login`) overlapped the status bar and looked stretched like a web page.
- **Root Cause:** `app.json` has `"edgeToEdgeEnabled": true`, so views draw behind the system status bar and bottom navigation/gesture bar. Screens used hardcoded `paddingTop: 52` / `top: 20` and a fixed `tabBarStyle.height: 66` without `useSafeAreaInsets()`.
- **Fix:**
  - Wrapped root in `SafeAreaProvider` (`app/_layout.tsx`).
  - Updated `tabBarStyle` in `app/(tabs)/_layout.tsx` to `height: 58 + bottomInset`, `paddingBottom: bottomInset` (`Math.max(insets.bottom, 8)`).
  - Replaced hardcoded top/bottom paddings with `useSafeAreaInsets()` across `welcome.tsx`, `login.tsx`, `index.tsx`, `friends.tsx`, `profile.tsx`, and `reminders/create.tsx`.
  - Wrapped `login.tsx` and `profile.tsx` in `ScrollView` for smaller screens/large font scales.
  - Added `marginHorizontal: 18` to `shuffledDeckWrap` on mobile in `welcome.tsx` so tilted deck cards don't clip horizontally.

---

## 2. `INSTALL_FAILED_VERSION_DOWNGRADE` on `npx expo run:android`

- **Error:** `Update version code 1 is older than current 4`
- **Root Cause:** `android/app/build.gradle` has `versionCode 1`, while the phone already had `versionCode 4` installed (from `app.json` / EAS / Play Store). Also, EAS/Play Store builds use a different signing key than the local debug keystore.
- **Fix:** Uninstall the existing app first, then install the debug build:
  ```bash
  adb uninstall com.wlodek14a.remindanyonefe
  npx expo run:android
  ```

---

## 3. Multiple Devices Connected (`error: more than one device/emulator`)

- **Root Cause:** Both a physical Android phone and `emulator-5554` were connected at once.
- **Fix:**
  - Target the emulator with `adb -e <cmd>` or `-s emulator-5554`.
  - Target the physical USB device with `adb -d <cmd>` or `-s <serial>` (see `adb devices`).

---

## 4. `CommandError: Could not find device with name: emulator-5554` / `sdk_gphone64_x86_64`

- **Root Cause:** `npx expo run:android -d <name>` matches the **AVD name** (e.g., `pixel_34`), not the ADB serial (`emulator-5554`) or model (`sdk_gphone64_x86_64`).
- **Fix:**
  ```bash
  npx expo run:android -d pixel_34
  ```
  (Or run `npx expo run:android -d` with no value to pick interactively.)

---

## 5. Fish Shell `PATH` Setup

- **Root Cause:** `export VAR=...` is bash/zsh syntax and fails in `fish`.
- **Fix:**
  ```fish
  fish_add_path "$HOME/android-sdk/emulator" "$HOME/android-sdk/platform-tools"
  ```

---

## 6. Laptop Keyboard Not Working in Emulator

- **Root Cause:** `avdmanager create avd` sets `hw.keyboard=no` by default in `~/.android/avd/pixel_34.avd/config.ini`.
- **Fix:** Set `hw.keyboard=yes` in `~/.android/avd/pixel_34.avd/config.ini` and cold-boot the emulator.

---

## 7. Emulator Window Freeze (`Okno "emulator" nie odpowiada`) & Black Screen

- **Root Cause 1 (Wayland Freeze):** Running the Qt emulator window natively on GNOME Wayland (`XDG_SESSION_TYPE=wayland`) with `-gpu host` stalled the UI event loop.
- **Root Cause 2 (Black Screen):** Launching with `-gpu swiftshader_indirect` while loading a `default_boot` snapshot previously saved under `-gpu host` caused `glFinish: error null ctx`.
- **Root Cause 3 (App Black Screen):** Launching the debug APK without Metro running (or before Metro finishes the initial ~2s bundle) shows a black screen until JS loads.
- **Fix:**
  - Deleted `~/.android/avd/pixel_34.avd/snapshots/default_boot`.
  - Added `make emulator` to `Makefile`:
    ```makefile
    emulator:
    	env QT_QPA_PLATFORM=xcb $(HOME)/android-sdk/emulator/emulator -avd pixel_34 -gpu swiftshader_indirect -no-snapshot-load
    ```

---

## 8. Running `make deploy` and `npx expo run:android` Concurrently

- **Note:** `make deploy` runs `rm -rf dist .expo` and `npx expo export -c`, which deletes `.expo` and clears Metro's cache. Avoid running `make deploy` at the exact same time as `npx expo run:android`; run them sequentially instead.
