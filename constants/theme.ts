import { Platform } from 'react-native';

export const Palette = {
  colors: {
    brand: '#1E6DAC',
    brandBright: '#3B93DB',
    brandDeep: '#124E82',
    brandDeepBright: '#60A5FA',
    brandSoft: '#E8F2FB',
    brandSoftDark: '#152942',

    accent: '#FF5C35',
    accentSoft: '#FFF0EC',
    accentSoftDark: '#331C19',

    slateSoft: '#EDF2F8',
    slateSoftDark: '#1A273D',

    amberBg: '#FEF3C7',
    amberText: '#92400E',
    amberBgDark: '#3B2E12',
    amberTextDark: '#FCD34D',

    success: '#10B981',
    paper: '#FFFFFF',

    canvas: '#F3F5F9',
    panel: '#FFFFFF',
    surface: '#F8FAFC',
    ink: '#0F172A',
    inkMuted: '#526074',
    border: '#DDE4EE',
    dottedBorder: 'rgba(15, 23, 42, 0.24)',

    canvasDark: '#0B1220',
    panelDark: '#131E33',
    surfaceDark: '#1B2942',
    textDark: '#F8FAFC',
    textMutedDark: '#94A3B8',
    borderDark: '#243451',
    dottedBorderDark: 'rgba(248, 250, 252, 0.28)',
  },
  radius: {
    panel: 32,
    card: 28,
    utility: 24,
    badge: 16,
    input: 100,
    pill: 800,
  },
  fonts: {
    display: Platform.select({
      web: "'Barlow Condensed', sans-serif",
      default: 'BarlowCondensed-ExtraBold',
    }) as string,
    body: Platform.select({
      web: "'DM Sans', sans-serif",
      default: 'DMSans-Medium',
    }) as string,
    bodyBold: Platform.select({
      web: "'DM Sans', sans-serif",
      default: 'DMSans-Bold',
    }) as string,
  },
} as const;

export function getThemeColors(scheme: 'light' | 'dark' | null | undefined) {
  const isDark = scheme === 'dark';
  const c = Palette.colors;
  return {
    isDark,
    canvas: isDark ? c.canvasDark : c.canvas,
    panel: isDark ? c.panelDark : c.panel,
    surface: isDark ? c.surfaceDark : c.surface,
    text: isDark ? c.textDark : c.ink,
    textMuted: isDark ? c.textMutedDark : c.inkMuted,
    border: isDark ? c.borderDark : c.border,
    dottedBorder: isDark ? c.dottedBorderDark : c.dottedBorder,
    brand: isDark ? c.brandBright : c.brand,
    brandSolid: c.brand,
    brandDeep: isDark ? c.brandDeepBright : c.brandDeep,
    brandSoft: isDark ? c.brandSoftDark : c.brandSoft,
    slateSoft: isDark ? c.slateSoftDark : c.slateSoft,
    accent: c.accent,
    accentSoft: isDark ? c.accentSoftDark : c.accentSoft,
    amberBg: isDark ? c.amberBgDark : c.amberBg,
    amberText: isDark ? c.amberTextDark : c.amberText,
    success: c.success,
    paper: c.paper,
  };
}

/** Backwards-compatible alias for Caldera-named references */
export const Caldera = {
  colors: {
    orange: Palette.colors.accent,
    violet: Palette.colors.brand,
    ink: Palette.colors.ink,
    inkMuted: Palette.colors.inkMuted,
    canvas: Palette.colors.canvas,
    navWash: 'rgba(255, 255, 255, 0.85)',
    paper: Palette.colors.paper,
    panel: Palette.colors.panel,
    whiteRule: '#FFFFFF',
    lemon: Palette.colors.amberBg,
    softLemon: Palette.colors.amberBg,
    charcoal: Palette.colors.canvasDark,
    charcoalCard: Palette.colors.panelDark,
    borderSubtle: Palette.colors.border,
    green: Palette.colors.success,
  },
  radius: Palette.radius,
  fonts: Palette.fonts,
} as const;

export const Colors = {
  light: {
    text: Palette.colors.ink,
    background: Palette.colors.canvas,
    tint: Palette.colors.brand,
    icon: Palette.colors.brand,
    tabIconDefault: '#64748B',
    tabIconSelected: Palette.colors.brand,
  },
  dark: {
    text: Palette.colors.textDark,
    background: Palette.colors.canvasDark,
    tint: Palette.colors.brandBright,
    icon: Palette.colors.brandBright,
    tabIconDefault: Palette.colors.textMutedDark,
    tabIconSelected: Palette.colors.brandBright,
  },
};

export const Fonts = Platform.select({
  ios: {
    sans: 'DMSans-Medium',
    display: 'BarlowCondensed-ExtraBold',
    serif: 'ui-serif',
    rounded: 'ui-rounded',
    mono: 'ui-monospace',
  },
  default: {
    sans: 'DMSans-Medium',
    display: 'BarlowCondensed-ExtraBold',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: "'DM Sans', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    display: "'Barlow Condensed', sans-serif",
    serif: "Georgia, 'Times New Roman', serif",
    rounded: "'DM Sans', sans-serif",
    mono: "SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace",
  },
});
