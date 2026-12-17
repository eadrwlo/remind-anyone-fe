# Android Builds & Metro Recap

Beginner-friendly guide to how Android builds and Metro work in `remind-anyone-fe`, based on [`Makefile`](../Makefile), [`eas.json`](../eas.json), and [`android/app/build.gradle`](../android/app/build.gradle).

> **Recommended Daily Workflow**
>
> For everyday coding:
> 1. `make build-dev` — build the debug APK once (re-run only when native dependencies or `android/` config change).
> 2. `make install-usb` (or `make install-emulator`) — install the debug APK and forward Metro's port `8081`.
> 3. `make start` — start Metro and edit JS/TS files with Fast Refresh.
>
> *Shortcut:* `npx expo run:android` acts as an all-in-one command that builds the local debug APK, installs it on a connected device/emulator, and starts Metro for you.

---

## 1. What Is Metro?

- **Metro** is a local JavaScript server that runs **on your PC** on port **`8081`** (started with `make start`, which runs `npx expo start`).
- Instead of baking your TypeScript/React Native code into the app every time you make an edit, Metro **compiles your code on the fly** and sends the resulting JavaScript bundle over the network (or USB tunnel) to the debug app on your phone or emulator.
- This is also what powers **Fast Refresh**—when you save a file in your editor, Metro immediately pushes the updated UI to the running app without rebuilding Android.

---

## 2. Why Debug Builds Need Metro (and Release Builds Don't)

- **Debug / Development builds** (`app-debug.apk`) contain the native Android shell and native libraries (camera, Google Sign-In, etc.), **not** your compiled JavaScript/TypeScript code.
  - When you open a debug app, it asks Metro on port `8081` for the JS bundle.
  - If Metro is not running—or if `adb reverse tcp:8081 tcp:8081` has not forwarded port `8081`—the app cannot load your screens.
- **Release / Preview / Production builds** embed a pre-compiled JS bundle (generated via Expo's `export:embed` command configured in [`android/app/build.gradle`](../android/app/build.gradle)) directly **inside** the `.apk` or `.aab`.
  - They are completely standalone and **do not need Metro** or a PC connection to run.

---

## 3. Where Builds Run: PC vs. Cloud (and When You Need a Phone)

- **All "local" builds run on your PC** using your PC's CPU, Java, and Android SDK (`make build-dev`, `make build-release-local`, `make build-prod-local`, `make build-preview-local` / `make build-local`, `make build-prod-eas-local`).
- **No phone or emulator needs to be connected during a build.** Your PC simply produces an `.apk` or `.aab` file on disk.
- You only need a USB-connected phone or a running emulator later when you run an **`install-*`** target to copy the `.apk` onto a device.
- **Cloud builds** (`make build-dev-eas`, `make build-preview`, `make build-prod`) upload your project to Expo's EAS servers, compile on Expo's machines, and give you a download link when finished.

---

## 4. All Android Build Types in `Makefile`

### A. Local Gradle Builds (On Your PC, No Expo/EAS Account Needed)

These call Gradle (`cd android && ./gradlew ...`) directly on your PC:

1. **Local Debug APK (`make build-dev`)**
   - Runs `cd android && ./gradlew assembleDebug`.
   - Output: `android/app/build/outputs/apk/debug/app-debug.apk`.
   - Signed with the local debug keystore (`android/app/debug.keystore`).
   - **Needs Metro** (`make start`) on port `8081`.
   - *(Tip: `npx expo run:android` also builds and immediately installs/launches a debug build.)*

2. **Local Standalone Release APK (`make build-release-local`)**
   - Runs `cd android && ./gradlew assembleRelease`.
   - Output: `android/app/build/outputs/apk/release/app-release.apk`.
   - **Does NOT need Metro** and **does NOT need an Expo account**—your JS/TS code is compiled and embedded inside the APK.
   - **Signing note:** In [`android/app/build.gradle`](../android/app/build.gradle), `buildTypes.release` is currently configured with `signingConfig signingConfigs.debug` (`debug.keystore`). That makes `make build-release-local` convenient for local standalone testing on your phone/emulator, but a Play Store release would require a dedicated production keystore.

3. **Local Release AAB (`make build-prod-local`)**
   - Runs `cd android && ./gradlew bundleRelease`.
   - Output: a release **`.aab`** (Android App Bundle) file.
   - **Does NOT need Metro** and **does NOT need an Expo account**.
   - *(Same signing note as above: `android/app/build.gradle` currently points `release` to `signingConfigs.debug`, so use EAS or configure a release keystore before uploading to Google Play.)*

### B. EAS Builds (Requires an Expo Account)

These use `eas build` with the profiles defined in [`eas.json`](../eas.json):

1. **EAS Development APK (`make build-dev-eas`)**
   - Runs `eas build --profile development --platform android` (on Expo Cloud Servers).
   - Builds an `expo-dev-client` `.apk` (`"developmentClient": true`, `"distribution": "internal"`).
   - **Needs Metro** (`make start`) on port `8081`.

2. **EAS Preview / Internal APK (`make build-preview` / `make build-preview-local` / `make build-local`)**
   - Uses the `preview` profile (`"distribution": "internal"`, `"android": { "buildType": "apk" }`).
   - Produces a standalone `.apk` with the JS bundle embedded (**does NOT need Metro**).
   - `make build-preview` → runs on **Expo Cloud Servers** (`eas build --profile preview --platform android`).
   - `make build-preview-local` (or its alias `make build-local`) → runs **on your PC** via EAS CLI (`eas build --profile preview --platform android --local`), outputting a `build-*.apk` file in the project root.
   - *(Note: `make build-local` uses **EAS** (`eas.json` + Expo credentials), unlike `make build-release-local` and `make build-prod-local` which use **Gradle** directly with no Expo account.)*

3. **EAS Production AAB (`make build-prod` / `make build-prod-eas-local`)**
   - Uses the `production` profile to build an **`.aab`** for the Google Play Store (**does NOT need Metro**).
   - `make build-prod` → runs on **Expo Cloud Servers** (`eas build --profile production --platform android`).
   - `make build-prod-eas-local` → runs **on your PC** via EAS CLI (`eas build --profile production --platform android --local`).

---

## 5. Installing & Running on USB Phone vs. Emulator

Once a local APK is built on your PC, install it with `adb` using the `Makefile` helpers:

| Target | Device | Which APK it installs | Sets up Metro tunnel (`adb reverse tcp:8081 tcp:8081`)? |
| :--- | :--- | :--- | :--- |
| `make install-usb` | Physical phone over USB (`adb -d`) | `android/app/build/outputs/apk/debug/app-debug.apk` (from `make build-dev`) | **Yes** (run `make start` on your PC) |
| `make install-emulator` | Running emulator (`adb -e`) | `android/app/build/outputs/apk/debug/app-debug.apk` (from `make build-dev`) | **Yes** (run `make start` on your PC) |
| `make install-release-usb` | Physical phone over USB (`adb -d`) | Gradle's `android/app/build/outputs/apk/release/app-release.apk` (from `make build-release-local`) | **No** (standalone, no Metro needed) |
| `make install-release-emulator` | Running emulator (`adb -e`) | Gradle's `android/app/build/outputs/apk/release/app-release.apk` (from `make build-release-local`) | **No** (standalone, no Metro needed) |

- **Installing EAS `--local` builds (`make build-local` / `make build-preview-local`):** EAS local builds do **not** write to `android/app/build/outputs/apk/release/app-release.apk`, so `make install-release-usb` / `make install-release-emulator` will not install them. Instead, EAS outputs a `build-*.apk` file in the **project root**—install it manually with `adb -d install <file>.apk` (or `adb -e install <file>.apk` for an emulator).

*(Need to boot the emulator first? Run `make emulator`. Need to start Metro for a debug APK? Run `make start` in a terminal.)*

> **Keystore tip:** If an install fails with `INSTALL_FAILED_UPDATE_INCOMPATIBLE`, an older copy of the app signed with a different keystore (for example, an EAS cloud build vs. a local `debug.keystore` build) is already on the device. Uninstall it first (`adb uninstall com.wlodek14a.remindanyonefe`) and re-run the install command.

---

## 6. Quick Comparison Table

| Build type | Where it runs | Needs Expo account? | Needs Metro? | Output | Signed with | Command |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Local Debug** | Your PC | No | Yes (`8081`) | `android/app/build/outputs/apk/debug/app-debug.apk` | Local `debug.keystore` | `make build-dev` |
| **Local Standalone Release APK** | Your PC | No | No (JS embedded) | `android/app/build/outputs/apk/release/app-release.apk` | Local `debug.keystore` (in `build.gradle`) | `make build-release-local` |
| **Local Release AAB** | Your PC | No | No (JS embedded) | Release `.aab` | Local `debug.keystore` (in `build.gradle`) | `make build-prod-local` |
| **EAS Development** | Expo Cloud | Yes | Yes (`8081`) | `expo-dev-client` `.apk` | EAS credentials | `make build-dev-eas` |
| **EAS Preview APK (Cloud)** | Expo Cloud | Yes | No (JS embedded) | Standalone `.apk` | EAS credentials | `make build-preview` |
| **EAS Preview APK (Local)** | Your PC (via EAS) | Yes | No (JS embedded) | `build-*.apk` (project root) | EAS credentials | `make build-preview-local` / `make build-local` |
| **EAS Production AAB (Cloud)** | Expo Cloud | Yes | No (JS embedded) | Play Store `.aab` | EAS credentials | `make build-prod` |
| **EAS Production AAB (Local)** | Your PC | Yes | No (JS embedded) | Play Store `.aab` | EAS credentials | `make build-prod-eas-local` |
