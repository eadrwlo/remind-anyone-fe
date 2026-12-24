# === Development & Emulator ===
.PHONY: start emulator run-android

# Start the local Metro/Expo development server
start:
	npx expo start

# Start the Android emulator (Wayland-safe with hardware keyboard)
emulator:
	env QT_QPA_PLATFORM=xcb $(HOME)/android-sdk/emulator/emulator -avd pixel_34 -gpu swiftshader_indirect -no-snapshot-load

# Build, install, and run the Android development build with Metro
run-android:
	npx expo run:android

# === Local Android Builds (on PC, no EAS account needed) ===
.PHONY: build-dev build-release-local build-prod-local

# Build a debug APK locally (requires Metro running on port 8081)
build-dev:
	cd android && ./gradlew assembleDebug

# Build a standalone release APK locally with Gradle (no Metro, no EAS account)
build-release-local:
	cd android && ./gradlew assembleRelease

# Build a release AAB locally with Gradle (no EAS account)
build-prod-local:
	cd android && ./gradlew bundleRelease

# === Install on Device / Emulator ===
.PHONY: install-usb install-emulator install-release-usb install-release-emulator

# Install debug APK on USB-connected phone and forward Metro port
install-usb:
	adb -d install -r android/app/build/outputs/apk/debug/app-debug.apk
	adb -d reverse tcp:8081 tcp:8081

# Install debug APK on running emulator and forward Metro port
install-emulator:
	adb -e install -r android/app/build/outputs/apk/debug/app-debug.apk
	adb -e reverse tcp:8081 tcp:8081

# Install standalone release APK on USB-connected phone (no Metro needed)
install-release-usb:
	adb -d install -r android/app/build/outputs/apk/release/app-release.apk

# Install standalone release APK on running emulator (no Metro needed)
install-release-emulator:
	adb -e install -r android/app/build/outputs/apk/release/app-release.apk

# === EAS Cloud & EAS Local Builds (requires Expo account) ===
.PHONY: build-dev-eas build-preview build-preview-local build-local build-prod build-prod-eas-local

# Build an expo-dev-client APK on Expo Cloud Servers (requires Metro)
build-dev-eas:
	eas build --profile development --platform android

# Build a standalone preview APK on Expo Cloud Servers (no Metro needed)
build-preview:
	eas build --profile preview --platform android

# Build a standalone preview APK locally via EAS CLI (no Metro needed)
build-preview-local:
	eas build --profile preview --platform android --local

# Alias for build-preview-local
build-local: build-preview-local

# Build a Play Store AAB on Expo Cloud Servers
build-prod:
	eas build --profile production --platform android

# Build a Play Store AAB locally via EAS CLI
build-prod-eas-local:
	eas build --profile production --platform android --local

# === Web & Firebase ===
.PHONY: build-web deploy

# Build the app for the web (outputs to the 'dist' folder)
build-web:
	rm -rf dist .expo
	npx expo export -c

# Build for web and deploy to Firebase Hosting
deploy: build-web
	npx firebase deploy --only hosting

# === Google Play Internal Testing (EAS Submit) ===
.PHONY: bump-version submit-internal submit-internal-eas publish-internal

AAB ?= android/app/build/outputs/bundle/release/app-release.aab
BUMP ?= patch

# Bump app version and Android versionCode (override with BUMP=patch|minor|major|code)
bump-version:
	node scripts/bump-version.js $(BUMP)

# Submit a local release AAB to Google Play Internal Testing track via EAS Submit
submit-internal:
	eas submit --platform android --profile internal --path $(AAB)

# Submit the latest EAS Cloud production build to Google Play Internal Testing track
submit-internal-eas:
	eas submit --platform android --profile internal --latest

# Bump version, build a release AAB locally, and submit it to Google Play Internal Testing track
publish-internal: bump-version build-prod-local submit-internal

# === Testing & E2E ===
.PHONY: test-unit install-maestro test-e2e-local test-e2e-exact-alarm

# Tier 1: static checks and pure Node unit tests (no emulator required)
test-unit:
	npx tsc --noEmit
	npm run lint
	node --test utils/__tests__/*.test.ts

# One-time Maestro CLI install (no sudo; uses preinstalled Java 21)
install-maestro:
	curl -Ls "https://get.maestro.mobile.dev" | bash

# Tier 2: Android emulator E2E suite (requires pixel_34 + EXPO_PUBLIC_E2E=true make start)
test-e2e-local:
	node --test e2e/tests/006-local-notifications.e2e.ts

# Tier 2: FEAT-011 Android exact alarm prompt & scheduling E2E suite
test-e2e-exact-alarm:
	node --test e2e/tests/011-exact-alarm-prompt.e2e.ts
