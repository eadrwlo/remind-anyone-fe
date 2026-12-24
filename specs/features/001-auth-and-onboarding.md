# Feature Spec 001: Auth & Onboarding

## Overview
Handles onboarding on the Welcome screen, Google Sign-In on Web and Android/native, backend session exchange and user hydration, global auth route guarding, and sign-out.

## Source Files
- `app/_layout.tsx`
- `context/AuthContext.tsx`
- `app/(auth)/welcome.tsx` (Android / iOS native segmented Welcome/Login)
- `app/(auth)/welcome.web.tsx` (Web scrolling landing page)
- `app/(auth)/login.tsx` (Android / iOS standalone login route)
- `app/(auth)/login.web.tsx` (Web login route)
- `app/(tabs)/profile.tsx`
- `services/api.ts`

## API Endpoints & Data Contracts
- `POST /auth/login`
  - Request body: `{ id_token: string }`
  - Response: `{ access_token: string, token_type: "bearer" }`
  - Access tokens are issued with a 30-day expiry (`ACCESS_TOKEN_EXPIRE_MINUTES = 43200`) to support persistent mobile sessions.
- `POST /auth/refresh`
  - Headers: `Authorization: Bearer <token>` (valid, non-expired token)
  - Response: `{ access_token: string, token_type: "bearer" }` (issues a fresh 30-day JWT for sliding sessions; returns `401` if unauthenticated or expired)
- `GET /auth/me`
  - Headers: `Authorization: Bearer <token>` (attached automatically by `services/api.ts` request interceptor from `Storage.getItem('token')`)
  - Response (`User`): `{ id: number, email: string, username: string, full_name?: string, picture?: string }`

## Acceptance Criteria

### 1. Auth Redirect Guard (`app/_layout.tsx`)
- **Given** fonts have loaded (`loaded === true`) and auth initialization has finished (`isAuthLoading === false`)
- **When** `user` is `null` and the current route is not in the `(auth)` group (`segments[0] !== '(auth)'`)
- **Then** the app redirects to `/(auth)/welcome` via `router.replace('/(auth)/welcome')` and renders `null` until redirected.
- **Given** `user` is authenticated (`user !== null`) and the current route is in the `(auth)` group (`segments[0] === '(auth)'`)
- **When** the guard effect runs
- **Then** the app redirects to `/(tabs)` via `router.replace('/(tabs)')`.

### 2a. Welcome Screen — Web (`app/(auth)/welcome.web.tsx`)
- **Given** an unauthenticated user opens `/(auth)/welcome` on Web (desktop or mobile web)
- **When** the screen renders
- **Then** it preserves the scrolling landing page layout and never imports native `@react-native-google-signin/google-signin`, displaying:
  - A floating header capsule with `StyleToggle` and `ThemeToggle`.
  - A centered introduction card with the app logo (`assets/images/logo.png`), desktop-only (`width >= 768`) `REMIND ANYONE` tag, tagline (`welcome.desktop.tagline`), and a primary `Get Started` button that navigates to `/(auth)/login` via `router.replace('/(auth)/login')`.
  - A 3-card shuffled capability deck (`01` bell, `02` friends, `03` send) showing one animated front card (`fadeAnim`, `slideAnim`) and two tilted peeking back cards (`back1`, `back2`).
  - A Web footer with brand summary, Product links (`aboutApp`, `androidApp` with a "Coming Soon" badge), and Legal & Support links (`privacyPolicy`, `deleteAccount`, and `mailto:adrianwlodarczykco@gmail.com`).
- **Given** the user interacts with the capability deck
- **When** the user taps the previous/next circular controls, a peeking back card, or a step indicator dot
- **Then** `activeIndex` updates modulo 3 and animates the front card transition (~240ms fade + horizontal slide).

### 2b. Welcome / Login Segmented Screen — Android / Native (`app/(auth)/welcome.tsx`)
- **Given** an unauthenticated user opens `/(auth)/welcome` on native mobile (Android / iOS)
- **When** the screen renders
- **Then** instead of stacking the intro card and 3-card deck vertically, it displays:
  - A top floating capsule with `<StyleToggle compact />` and `<ThemeToggle compact />` respecting `insets.top`.
  - A 2-option segmented switcher pill (`welcome.tabs.login` / `welcome.tabs.about`) with high contrast in both Cinema (`sana`) and Frontier (`sofi`) styles across Light and Dark modes.
  - Default active tab `'login'`; when navigated with query parameter `?tab=about` (`useLocalSearchParams<{ tab?: string }>`), opens directly on the `'about'` tab.
  - Content centered in a `flexGrow: 1` `ScrollView` safety net that fits comfortably on a `360 × 780 dp` viewport at normal font scale without requiring vertical scrolling.
- **Given** the `'login'` tab is active
- **When** rendered
- **Then** it displays a centered Login card (`colors.panel`) with the large brand logo (`140–156 dp` container / `124–138 dp` image), `REMIND ANYONE` tag, responsive title and subtitle, native Google Sign-In primary button (`GoogleSignin`), `__DEV__` dev login button (`signIn('test-token')`), and Privacy Policy `ExternalLink`.
- **Given** the `'about'` tab is active
- **When** rendered
- **Then** it displays the 3-card shuffled capability deck (`01` bell, `02` friends, `03` send) on the `colors.heroStage` stage with `PlayWorldClouds`, preserving all `STYLE-RULES.md` deck invariants:
  - Upright active front card with a consistent `minHeight` (preventing `< ••• >` pagination jump between slides of varying copy length) and 2 tilted peeking back cards whose upper-right `01` / `02` / `03` badges remain completely visible and unclipped on narrow viewports (`360 dp` width) without overflowing the viewport.
  - Each card keeps its themed palette (`colors.slides[idx]`) and content order (title → `PlayCardEmblem` → description → 3 bullets with check icons).
  - Cyclic `<` / `>` circular controls below the deck flanking the 3-dot step pill, peeking back-card tap navigation, and ~240ms fade + horizontal slide transition.
  - A primary `welcome.getStarted` CTA button below the deck controls that switches directly to the `'login'` tab.

### 3. Google Sign-In — Web (`app/(auth)/login.web.tsx`)
- **Given** the user is on the Web login screen
- **When** the user clicks the Google Sign-In button (`!request || isLoading` is false)
- **Then** `promptAsync()` launches Google OAuth via `expo-auth-session/providers/google` (`EXPO_PUBLIC_GOOGLE_CLIENT_ID`, scopes `['profile', 'email', 'openid']`, `responseType: ResponseType.IdToken`, `redirectUri: makeRedirectUri({ preferLocalhost: true })`).
- **When** OAuth completes with `response.type === 'success'` and an `id_token` (`response.authentication?.idToken || response.params?.id_token`)
- **Then** `signIn(id_token)` is called.

### 4. Google Sign-In — Android / Native (`app/(auth)/welcome.tsx` & `app/(auth)/login.tsx`)
- **Given** the user is on the native `/(auth)/welcome` (`login` tab) or `/(auth)/login` screen
- **When** the screen mounts
- **Then** `GoogleSignin.configure({ webClientId: process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID, offlineAccess: true })` is called.
- **When** the user taps the Google Sign-In button
- **Then** `GoogleSignin.hasPlayServices()` and `GoogleSignin.signIn()` are invoked; if `userInfo.data?.idToken` is present, `signIn(userInfo.data.idToken)` is called.
- **When** `GoogleSignin` throws a coded error (`SIGN_IN_CANCELLED`, `IN_PROGRESS`, `PLAY_SERVICES_NOT_AVAILABLE`), it is caught and logged without crashing.
- **Given** `__DEV__` is true on either Web or Native login screens
- **When** the user taps the dev login button
- **Then** `signIn('test-token')` is called.
- **Given** the user is on standalone `/(auth)/login` on native
- **When** the user taps `login.learnMore`
- **Then** the app navigates to `/(auth)/welcome?tab=about` so the 3-card capability deck tab opens directly.

### 5. Session Exchange, Hydration, Sliding Refresh & Sign-Out (`context/AuthContext.tsx`, `services/api.ts`)
- **Given** `signIn(idToken)` is called
- **When** `POST /auth/login` succeeds with `{ access_token }`
- **Then** `access_token` is persisted under key `'token'` in `Storage`, `GET /auth/me` is called, `user` state is set, and the login screen / auth guard redirects to `/(tabs)`.
- **Given** the app starts with a persisted `'token'` in `Storage`
- **When** `loadUser()` runs on mount
- **Then** `GET /auth/me` is called to hydrate `user`:
  - If `GET /auth/me` succeeds, `user` is set and a best-effort background `POST /auth/refresh` updates `'token'` in `Storage` so active sessions roll forward without forcing re-login.
  - If `GET /auth/me` fails with `401 Unauthorized`, `'token'` is deleted from `Storage`.
  - If `GET /auth/me` fails with a non-`401` error (e.g., transient network/offline or `5xx`), `'token'` is preserved in `Storage`.
- **Given** an authenticated user makes any API request (excluding `/auth/login` and `/auth/token`) while the app is open
- **When** the backend responds with `401 Unauthorized`
- **Then** the Axios response interceptor in `services/api.ts` triggers the registered unauthorized handler (deduplicated across concurrent `401` responses), which clears `'token'` from `Storage`, cancels scheduled reminder notifications, sets `user` to `null`, and lets the auth guard redirect to `/(auth)/welcome` instead of failing silently.
- **Given** an authenticated user taps Sign Out on `app/(tabs)/profile.tsx`
- **When** `signOut()` executes
- **Then** `'token'` is deleted from `Storage`, `user` is set to `null`, and the auth guard redirects to `/(auth)/welcome`.
