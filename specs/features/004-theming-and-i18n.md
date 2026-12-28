# Feature Spec 004: Theming & Internationalization (i18n)

## Overview

Remind Anyone supports two independent visual axes—**Color Mode** (`light` / `dark`, with `system` default) and **Visual Style** (`sana` / `sofi`, localized as **Cinema / Kinowy** and **Frontier / Nowoczesny**)—persisted across sessions via `utils/storage.ts`, alongside automatic **English (EN) / Polish (PL)** localization via `expo-localization` and `i18next`, including `?lang=` query propagation to external web pages.

---

## Key Files

- `constants/theme.ts` — Design style definitions (`sana`, `sofi`), `BRAND_COBALT` (`#1E6DAC`), `ThemeColors`, `DesignStyleDefinition`, `getThemeTokens`, `getThemeColors`, `isDesignStyleId`, `Colors`, `Fonts`
- `context/ThemeContext.tsx` — `ThemePreferenceProvider`, `useThemePreference`, `useAppTheme`
- `components/theme-toggle.tsx` — `ThemeToggle`, `StyleToggle`, `ThemeSegmentedControl`, `StyleSegmentedControl`
- `utils/storage.ts` — Cross-platform key-value persistence (`localStorage` on web, `expo-secure-store` on native)
- `STYLE-RULES.md` — Project-specific UI & branding rules (brand cobalt `#1E6DAC`, required switcher placements)
- `i18n/index.ts` — `i18next` initialization and locale detection via `expo-localization`
- `i18n/en.json`, `i18n/pl.json` — English and Polish translation dictionaries
- `utils/legalLinks.ts` — `getWebPageUrl` helper for `?lang=` propagation

---

## 1. Color Modes (`system` / `light` / `dark`)

- **Types**: `ThemePreference = 'system' | 'light' | 'dark'`, `ResolvedScheme = 'light' | 'dark'`.
- **Default**: `'system'`.
- **Resolution** (`context/ThemeContext.tsx`):
  - When `preference === 'system'`, resolves to `'dark'` if `hasHydrated && systemScheme === 'dark'`, otherwise `'light'`.
  - On web (`Platform.OS === 'web'`), `hasHydrated` initializes to `false` and flips to `true` in `useEffect` so initial render matches SSR/static HTML before reading `systemScheme` and stored preferences. On native, `hasHydrated` initializes to `true`.
  - When `preference` is `'light'` or `'dark'`, resolves directly to that scheme.
- **Toggling**: `toggleTheme()` switches to `'light'` if `colorScheme === 'dark'`, otherwise `'dark'`, and persists the explicit choice.
- **Web Document Sync**: On `Platform.OS === 'web'`, `ThemePreferenceProvider` updates `document.documentElement.style` and `document.body.style` `backgroundColor` and `color` to `tokens.colors.canvas` and `tokens.colors.text`.

## 2. Visual Styles (`sana` / `sofi`)

- **Types**: `DesignStyleId = 'sana' | 'sofi'`, `DEFAULT_DESIGN_STYLE = 'sana'`.
- **Labels** (`i18n/en.json`, `i18n/pl.json`):
  - `sana` (`style.sana`): `"Cinema"` (EN) / `"Kinowy"` (PL)
  - `sofi` (`style.sofi`): `"Frontier"` (EN) / `"Nowoczesny"` (PL)
- **Token Structure**: Each `DesignStyleDefinition` provides `radius` (`pill`, `button`, `card`, `panel`, `tag`, `badge`, `input`), `fonts` (`display`, `sculpture`, `body`, `bodyBold`), `typography` (`displayUppercase`, `displayWeight`, `letterSpacingDisplay`, `letterSpacingBody`), and `getColors(scheme)` returning `ThemeColors` (including the 3-card `slides` tuple and `art` tokens).
- **Brand Accent**: `BRAND_COBALT = '#1E6DAC'` is defined in `constants/theme.ts` and required as a visible accent per `STYLE-RULES.md`.
- **Switching**: `setDesignStyle(styleId)` sets and persists a specific style; `cycleDesignStyle()` advances through `DESIGN_STYLE_LIST` (`['sana', 'sofi']`).

## 3. Switcher Controls & Screen Placement

- `ThemeToggle` (pill button, supporting `compact` mode) is rendered on unauthenticated screens:
  - `app/(auth)/welcome.tsx`
  - `app/(auth)/welcome.web.tsx`
  - `app/(auth)/login.tsx`
  - `app/(auth)/login.web.tsx`
- Inside the authenticated tab navigator, both the Light/Dark theme switcher (`ThemeSegmentedControl`) and the Cinema / Frontier visual style switcher (`StyleSegmentedControl`) are rendered ONLY on `app/(tabs)/profile.tsx`. Neither `ThemeToggle` nor `StyleToggle` is rendered on the Reminders (`app/(tabs)/index.tsx`) or Friends (`app/(tabs)/friends.tsx`) tabs.

## 4. Persistence (`utils/storage.ts`)

- Storage keys in `context/ThemeContext.tsx`:
  - `theme_preference` for `ThemePreference`
  - `design_style` for `DesignStyleId`
- **Web**: Uses `localStorage.getItem`, `localStorage.setItem`, and `localStorage.removeItem` (guarded by `typeof localStorage !== 'undefined'`).
- **Native**: Uses `expo-secure-store` (`getItemAsync`, `setItemAsync`, `deleteItemAsync`).
- On mount, `ThemePreferenceProvider` reads both keys via `Promise.all`; `savedTheme` is applied only if it is `'light' | 'dark' | 'system'`, and `savedStyle` is applied only if `isDesignStyleId(savedStyle)` is `true`.

## 5. Localization & `?lang=` Propagation

- `i18n/index.ts` reads `Localization.getLocales()[0]?.languageTag`:
  - If the tag starts with `'pl'`, initializes `i18next` with `lng: 'pl'`.
  - Otherwise initializes with `lng: 'en'`.
  - `fallbackLng` is `'en'`, and `interpolation.escapeValue` is `false`.
- `en.json` and `pl.json` provide matching keys for `welcome`, `login`, `tabs`, `reminders`, `friends`, `profile`, `createReminder`, `theme`, `style`, `legal`, and `footer`.
- `getWebPageUrl(path, language?)` in `utils/legalLinks.ts` builds `${WEB_APP_ORIGIN}${path}?lang=${lang}` (`WEB_APP_ORIGIN = 'https://remindanyone.web.app'`), setting `lang` to `'pl'` when `language?.startsWith('pl')` is true and `'en'` otherwise.

---

## Acceptance Criteria

### Color Mode Resolution & Switching
- **Given** no `theme_preference` is stored in `utils/storage.ts`
- **When** `ThemePreferenceProvider` mounts
- **Then** `preference` defaults to `'system'`, resolving to `'dark'` when `systemScheme === 'dark'` (after hydration on web) and `'light'` otherwise.

- **Given** the user taps `ThemeToggle` while `colorScheme` is `'light'`
- **When** `toggleTheme()` runs
- **Then** `preference` is set to `'dark'`, `tokens.colors` updates to the dark palette for the active `designStyle`, `theme_preference` is persisted via `utils/storage.ts`, and on web `document.documentElement` and `document.body` background/text colors update to `tokens.colors.canvas` and `tokens.colors.text`.

- **Given** the user selects Light or Dark in `ThemeSegmentedControl` on `app/(tabs)/profile.tsx`
- **When** `setPreference('light' | 'dark')` runs
- **Then** the active color scheme updates immediately and is persisted under `theme_preference`.

### Visual Style Switching & Persistence
- **Given** no `design_style` is stored in `utils/storage.ts`
- **When** `ThemePreferenceProvider` mounts
- **Then** `designStyle` defaults to `'sana'` (`DEFAULT_DESIGN_STYLE`).

- **Given** the user selects Cinema (`sana`) or Frontier (`sofi`) in `StyleSegmentedControl` on `app/(tabs)/profile.tsx` (the only screen exposing the visual style switcher; no `StyleToggle` is rendered on welcome, login, or reminders)
- **When** `setDesignStyle(styleId)` runs
- **Then** `designStyle` switches between `'sana'` and `'sofi'`, `tokens` (`colors`, `radius`, `fonts`, `typography`) update across the app, and `design_style` is persisted via `utils/storage.ts`.

- **Given** `theme_preference` and `design_style` were previously persisted
- **When** the app reloads
- **Then** `ThemePreferenceProvider` restores valid values (`'light' | 'dark' | 'system'` and `isDesignStyleId(...)`) from `localStorage` (web) or `expo-secure-store` (native).

### Automatic EN/PL Detection & `?lang=` Propagation
- **Given** `Localization.getLocales()[0]?.languageTag` starts with `'pl'` (e.g., `'pl-PL'`)
- **When** `i18n/index.ts` initializes `i18next`
- **Then** `i18n.language` is set to `'pl'` and UI strings render from `i18n/pl.json`.

- **Given** `Localization.getLocales()[0]?.languageTag` does not start with `'pl'` (or is unavailable)
- **When** `i18n/index.ts` initializes `i18next`
- **Then** `i18n.language` is set to `'en'` (with `fallbackLng: 'en'`) and UI strings render from `i18n/en.json`.

- **Given** an active language `i18n.language` and a `WebPagePath` (`'/privacy'`, `'/delete-account'`, or `'/about'`)
- **When** `getWebPageUrl(path, i18n.language)` is called
- **Then** it returns `https://remindanyone.web.app${path}?lang=pl` if `i18n.language` starts with `'pl'`, or `https://remindanyone.web.app${path}?lang=en` otherwise.
