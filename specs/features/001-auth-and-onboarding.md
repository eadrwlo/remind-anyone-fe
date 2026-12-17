# Feature Spec 001: Auth & Onboarding

## Overview
Handles onboarding on the Welcome screen, Google Sign-In on Web and Android/native, backend session exchange and user hydration, global auth route guarding, and sign-out.

## Source Files
- `app/_layout.tsx`
- `context/AuthContext.tsx`
- `app/(auth)/welcome.tsx`
- `app/(auth)/login.tsx`
- `app/(auth)/login.web.tsx`
- `app/(tabs)/profile.tsx`
- `services/api.ts`

## API Endpoints & Data Contracts
- `POST /auth/login`
  - Request body: `{ id_token: string }`
  - Response: `{ access_token: string }`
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

### 2. Welcome Screen & 3-Card Shuffled Deck (`app/(auth)/welcome.tsx`)
- **Given** an unauthenticated user opens `/(auth)/welcome`
- **When** the screen renders
- **Then** it displays:
  - A floating header capsule with `StyleToggle` and `ThemeToggle`.
  - A centered introduction card with the app logo (`assets/images/logo.png`), desktop-only (`width >= 768`) `REMIND ANYONE` tag, tagline (`welcome.desktop.tagline`), and a primary `Get Started` button that navigates to `/(auth)/login` via `router.replace('/(auth)/login')`.
  - A 3-card shuffled capability deck (`01` bell, `02` friends, `03` send) showing one animated front card (`fadeAnim`, `slideAnim`) and two tilted peeking back cards (`back1`, `back2`).
- **Given** the user interacts with the capability deck
- **When** the user taps the previous/next circular controls, a peeking back card, or a step indicator dot
- **Then** `activeIndex` updates modulo 3 and animates the front card transition.
- **Given** the user is on Web (`Platform.OS === 'web'`)
- **When** scrolling to the bottom of the Welcome screen
- **Then** a footer is rendered with brand summary, Product links (`aboutApp`, `androidApp` with a "Coming Soon" badge), and Legal & Support links (`privacyPolicy`, `deleteAccount`, and `mailto:adrianwlodarczykco@gmail.com`). On non-web platforms, this footer is not rendered.

### 3. Google Sign-In — Web (`app/(auth)/login.web.tsx`)
- **Given** the user is on the Web login screen
- **When** the user clicks the Google Sign-In button (`!request || isLoading` is false)
- **Then** `promptAsync()` launches Google OAuth via `expo-auth-session/providers/google` (`EXPO_PUBLIC_GOOGLE_CLIENT_ID`, scopes `['profile', 'email', 'openid']`, `responseType: ResponseType.IdToken`, `redirectUri: makeRedirectUri({ preferLocalhost: true })`).
- **When** OAuth completes with `response.type === 'success'` and an `id_token` (`response.authentication?.idToken || response.params?.id_token`)
- **Then** `signIn(id_token)` is called.

### 4. Google Sign-In — Android / Native (`app/(auth)/login.tsx`)
- **Given** the user is on the native login screen
- **When** the screen mounts
- **Then** `GoogleSignin.configure({ webClientId: process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID, offlineAccess: true })` is called.
- **When** the user taps the Google Sign-In button
- **Then** `GoogleSignin.hasPlayServices()` and `GoogleSignin.signIn()` are invoked; if `userInfo.data?.idToken` is present, `signIn(userInfo.data.idToken)` is called.
- **When** `GoogleSignin` throws a coded error (`SIGN_IN_CANCELLED`, `IN_PROGRESS`, `PLAY_SERVICES_NOT_AVAILABLE`), it is caught and logged without crashing.
- **Given** `__DEV__` is true on either Web or Native login screens
- **When** the user taps the dev login button
- **Then** `signIn('test-token')` is called.

### 5. Session Exchange, Hydration & Sign-Out (`context/AuthContext.tsx`)
- **Given** `signIn(idToken)` is called
- **When** `POST /auth/login` succeeds with `{ access_token }`
- **Then** `access_token` is persisted under key `'token'` in `Storage`, `GET /auth/me` is called, `user` state is set, and the login screen / auth guard redirects to `/(tabs)`.
- **Given** the app starts with a persisted `'token'` in `Storage`
- **When** `loadUser()` runs on mount
- **Then** `GET /auth/me` is called to hydrate `user`; if the request fails, `'token'` is deleted from `Storage`.
- **Given** an authenticated user taps Sign Out on `app/(tabs)/profile.tsx`
- **When** `signOut()` executes
- **Then** `'token'` is deleted from `Storage`, `user` is set to `null`, and the auth guard redirects to `/(auth)/welcome`.
