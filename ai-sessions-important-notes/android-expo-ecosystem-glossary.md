# Android & Expo Ecosystem Glossary

Beginner-friendly reference guide for the tools, processes, and terms used in `remind-anyone-fe`.

---

## Core Build & Bundling Concepts

- **Metro / Metro Server**: A local JavaScript server that runs on your PC on port **`8081`** (started with `make start` / `npx expo start`). It compiles your TypeScript/React Native code (`app/`, `components/`, `node_modules/`) on the fly and sends it to the debug app on your phone or emulator, powering **Fast Refresh** so code edits show up right away without rebuilding Android.
- **JS Bundle**: All of your JavaScript/TypeScript app code and assets packaged into a format React Native's runtime (**Hermes**) can execute.
  - In a **Debug** build, the JS bundle is served live by Metro over port `8081`.
  - In a **Release / Preview / Production** build, the JS bundle is pre-compiled and embedded directly inside the app file so it works offline without Metro.
- **Hermes**: React Native's lightweight JavaScript engine embedded directly inside the Android app, optimized to run the compiled JS bundle quickly with low memory usage.
- **APK vs. AAB**:
  - **APK (Android Package, `.apk`)**: A directly installable Android app file. You can install it onto a phone or emulator via USB (`adb install`) or share it directly with testers (`app-debug.apk`, `app-release.apk`, or `make build-preview`).
  - **AAB (Android App Bundle, `.aab`)**: The publishing format required by the Google Play Store (`make build-prod`, `make build-prod-local`). You cannot install an `.aab` directly like an `.apk`; Google Play uses the `.aab` to generate smaller, device-specific APKs for each user.
- **Gradle (`./gradlew`)**: Android's native build tool that compiles Kotlin/Java code, native React Native modules, and resources into an `.apk` or `.aab`. Inside `android/`, `./gradlew` is the **Gradle Wrapper** script that downloads and runs the exact Gradle version the project expects. Gradle builds directly from `android/` on your PC with **no Expo account** required (used by `make build-dev`, `make build-release-local`, and `make build-prod-local`).
- **EAS (Expo Application Services)**: Expo's build and signing orchestrator driven by [`eas.json`](../eas.json). Unlike raw Gradle, EAS requires an Expo account and manages build profiles, cloud build servers, and Play Store keystores/credentials (`make build-dev-eas`, `make build-preview`, `make build-prod`, as well as `make build-local` / `make build-preview-local` and `make build-prod-eas-local` which run the build locally via `--local` while still using `eas.json` and EAS signing).
- **Local PC Build vs. Cloud Build**:
  - **Local PC Build**: Runs entirely on your own computer using your PC's CPU, Java, and Android SDK (`make build-dev`, `make build-release-local`, `make build-prod-local`, or EAS with `--local` like `make build-preview-local` / `make build-prod-eas-local`). **No phone needs to be connected** while building—only later when installing.
  - **Cloud Build**: Uploads your code to Expo's EAS servers (`make build-dev-eas`, `make build-preview`, `make build-prod`), compiles on Expo's machines, and gives you a downloadable `.apk` or `.aab`. Requires an Expo account.
- **Debug vs. Release Build**:
  - **Debug Build** (`make build-dev` → `app-debug.apk`): Built for active development. Skips embedding the JS bundle, connects to Metro on port `8081` for live updates and Fast Refresh, and includes developer debugging tools.
  - **Release Build** (`make build-release-local` → `app-release.apk`, `make build-prod-local`, `make build-preview`, `make build-prod`): Built as a standalone, optimized app with the JS bundle baked inside. Does **not** need Metro or a PC connection to run. *(Note: in [`android/app/build.gradle`](../android/app/build.gradle), local `release` builds currently sign with `debug.keystore` for easy local testing, whereas real Play Store releases use production/EAS credentials.)*

---

## Android SDK & Emulator

- **Android SDK (`ANDROID_HOME`)**: Collection of tools, platform libraries, and build utilities installed on your PC (for example at `~/android-sdk`).
- **`sdkmanager`**: CLI tool (`cmdline-tools/latest/bin/sdkmanager`) used to download and update Android SDK packages (platforms, build-tools, emulator binary, system images).
- **`avdmanager`**: CLI tool (`cmdline-tools/latest/bin/avdmanager`) used to create and manage **AVDs** (Android Virtual Devices).
- **AVD (Android Virtual Device)**: A configured virtual phone profile stored in `~/.android/avd/<name>.avd/` (ours is `pixel_34`, Android 34 / API 34, x86_64 with Google Play).
- **Emulator (`emulator`)**: The desktop program that runs an AVD using **QEMU** (hardware-accelerated via `/dev/kvm` on Linux). Started in this repo with `make emulator`.
- **`-gpu host` vs. `-gpu swiftshader_indirect`**:
  - `-gpu host`: Uses your PC's physical GPU for OpenGL/Vulkan rendering (faster, but can freeze Qt/Wayland on some Linux drivers).
  - `-gpu swiftshader_indirect`: Uses CPU software rendering via SwiftShader (slower, but avoids host GPU driver hangs; used by `make emulator`).
- **`QT_QPA_PLATFORM=xcb`**: Environment variable forcing Qt apps (like the Android Emulator UI) to run through XWayland instead of native Wayland, preventing window-freeze dialogs on GNOME Wayland.
- **Snapshot (`default_boot` / `-no-snapshot-load`)**: Saved memory/disk state of an emulator for fast resume. Must not be loaded across different `-gpu` modes; `-no-snapshot-load` forces a clean cold boot.

---

## ADB (Android Debug Bridge)

- **`adb`**: CLI bridge (`platform-tools/adb`) that communicates between your PC and connected physical Android phones or running emulators.
  - `adb devices -l`: Lists all connected devices/emulators and their serials/models.
  - `adb -e <cmd>`: Targets the single running **emulator** (`emulator-5554`).
  - `adb -d <cmd>`: Targets the single **USB physical device**.
  - `adb -s <serial> <cmd>`: Targets a specific device by serial when multiple are connected.
  - `adb uninstall <package>`: Removes the installed app (useful when switching between EAS cloud builds and local `debug.keystore` builds).
  - `adb logcat`: Streams Android system and `ReactNativeJS` logs.
  - `adb exec-out screencap -p > file.png`: Captures a screenshot from the device/emulator.
  - `adb reverse tcp:8081 tcp:8081`: Forwards traffic from `localhost:8081` on the phone/emulator to port `8081` on your PC so the debug app can reach Metro (automatically run by `make install-usb` and `make install-emulator`).

---

## Expo CLI Commands

- **`npx expo start`** (`make start`): Starts the Metro dev server on port `8081` without rebuilding native Android/iOS binaries.
- **`npx expo run:android`**: Builds the native `android/` Gradle project locally, installs `app-debug.apk` on a connected phone/emulator, and connects it to Metro.
- **`-c` (`--clear`)**: Clears Metro's transform/bundler cache (used in `npx expo export -c`).
- **`npx expo export`** (`make build-web`): Produces a static production bundle (used for web deployment to `dist/`).
- **Expo Go vs. `expo-dev-client`**:
  - **Expo Go**: Pre-built sandbox app from the Play Store. Cannot run this project because `remind-anyone-fe` includes custom native modules like `@react-native-google-signin/google-signin`.
  - **`expo-dev-client`**: A custom "Expo Go" built specifically for this app with all of `remind-anyone-fe`'s native modules compiled inside (built via `make build-dev` or `make build-dev-eas`, then connected to Metro with `make start`).
- **Keystore (Debug vs. Release)**: Android requires every APK/AAB to be cryptographically signed. Updating an app in-place fails (`INSTALL_FAILED_UPDATE_INCOMPATIBLE`) if the new APK is signed with a different keystore than the already-installed copy.

---

## UI & Layout

- **Edge-to-Edge (`edgeToEdgeEnabled: true`)**: Android mode where the app draws full-screen behind the top status bar and bottom navigation/gesture bar.
- **Safe Area Insets (`SafeAreaProvider`, `useSafeAreaInsets`)**: Runtime pixel measurements (`top`, `bottom`, `left`, `right`) from `react-native-safe-area-context` telling screens how much padding is needed to avoid system bars and camera cutouts.
