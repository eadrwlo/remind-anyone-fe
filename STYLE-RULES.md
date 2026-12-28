# Style rules — Remind Anyone

Project-specific rules that apply on top of any design system (Caldera, Maxima Therapy, ...).
When restyling the app, these rules take precedence over the generic `*-DESIGN.md` guides.

## Feature cards: "Nigdy więcej niczego nie zapomnisz" (3-card deck)

The three cards explaining what the app does (`welcome.slide1/2/3.*` in `i18n/*.json`) MUST always be laid out as a **shuffled deck**, as in the current Maxima Therapy implementation (`app/(auth)/welcome.tsx`):

1. **One card is the active face**, centered, upright (no rotation). The other two sit **behind it**, tilted in opposite directions (about `+6deg` and `-5deg`), so their edges and **upper-right corners with the number badge (`01` / `02` / `03`) stay visible**.
2. **Each card has its own color** (current: orange-red `01`, play blue `02`, sun yellow `03`). Text color contrasts with the card (light text on orange/blue, black text on yellow).
3. **Card content order:** title → flat geometric emblem (`PlayCardEmblem`) → description → 3 bullets with check icons.
4. **Navigation is cyclic:** `1 → 2 → 3 → 1 → 2 ...` and backwards.
   - Desktop: round white `<` / `>` buttons on both sides of the deck.
   - Mobile: the same round buttons below the deck, on both sides of the step pill.
   - A pill with 3 clickable dots (active dot is wider and uses the card's color).
   - Clicking a peeking card behind the front one jumps straight to it.
5. **Switching cards animates** (short fade + horizontal slide, ~240 ms, direction follows next/prev).
6. The deck lives on the pale (butter-yellow) stage with white clouds around it, directly below the intro card. It must not be replaced by a plain grid, a horizontal carousel, or three equal columns.

If a new style is applied, restyle the deck's colors, radius, and typography to the new system, but keep points 1–6 (stacked, tilted, peeking corners, cyclic arrows, dots, animation).

## Other standing rules

- Light/dark switcher (`ThemeToggle`, `ThemeSegmentedControl`) must stay available on the welcome, login, and profile screens (authenticated users switch theme in Profile rather than the reminders tab header); preference is persisted via `utils/storage.ts`.
- The logo (`assets/images/logo.png`, `icon.png`) is shown large on the welcome and login screens; do not shrink it.
- Brand color from the logo is cobalt blue `#1E6DAC`; keep it as a visible accent in any new palette.
- Do not use proprietary names, logos, or artwork of the reference sites (caldera.xyz, maximatherapy.com).
