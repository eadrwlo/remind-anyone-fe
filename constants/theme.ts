import { Platform } from 'react-native';

export type DesignStyleId = 'sana' | 'sofi';
export type ResolvedScheme = 'light' | 'dark';

export const BRAND_COBALT = '#1E6DAC';

export interface SlideThemeColors {
  bg: string;
  border: string;
  title: string;
  body: string;
  step: string;
  emblemBg: string;
  emblemPrimary: string;
  emblemSecondary: string;
}

export interface ThemeColors {
  isDark: boolean;
  canvas: string;
  panel: string;
  surface: string;
  heroStage: string;
  heroStageText: string;
  heroStageMuted: string;
  introCardBg: string;
  introCardTitle: string;
  introCardBody: string;
  introTagBg: string;
  introTagText: string;
  closingStage: string;
  closingStageText: string;
  text: string;
  textMuted: string;
  border: string;
  accent: string;
  accentSolid: string;
  primaryBtnBg: string;
  primaryBtnText: string;
  secondaryBtnBg: string;
  secondaryBtnText: string;
  accentBtnBg: string;
  accentBtnText: string;
  danger: string;
  warning: string;
  warningText: string;
  success: string;
  info: string;
  paper: string;
  ink: string;
  slides: [SlideThemeColors, SlideThemeColors, SlideThemeColors];
  art: {
    cloud: string;
    arch: string;
    primary: string;
    secondary: string;
    tertiary: string;
    stroke: string;
  };
}

export interface DesignStyleRadius {
  pill: number;
  button: number;
  card: number;
  panel: number;
  tag: number;
  badge: number;
  input: number;
}

export interface DesignStyleFonts {
  display: string;
  sculpture: string;
  body: string;
  bodyBold: string;
}

export interface DesignStyleTypography {
  displayUppercase: boolean;
  displayWeight: '500' | '700' | '900';
  letterSpacingDisplay: number;
  letterSpacingBody: number;
}

export interface DesignStyleDefinition {
  id: DesignStyleId;
  labelKey: string;
  radius: DesignStyleRadius;
  fonts: DesignStyleFonts;
  typography: DesignStyleTypography;
  getColors: (scheme: ResolvedScheme) => ThemeColors;
}

export const DEFAULT_DESIGN_STYLE: DesignStyleId = 'sana';

const sanaStyle: DesignStyleDefinition = {
  id: 'sana',
  labelKey: 'style.sana',
  radius: {
    pill: 32,
    button: 32,
    card: 24,
    panel: 16,
    tag: 8,
    badge: 16,
    input: 12,
  },
  fonts: {
    display: Platform.select({
      web: "'Sana Sans', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
      default: 'DMSans-Bold',
    }) as string,
    sculpture: Platform.select({
      web: "'Sana Sans', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
      default: 'DMSans-Bold',
    }) as string,
    body: Platform.select({
      web: "'Sana Sans', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
      default: 'DMSans-Medium',
    }) as string,
    bodyBold: Platform.select({
      web: "'Sana Sans', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
      default: 'DMSans-Bold',
    }) as string,
  },
  typography: {
    displayUppercase: false,
    displayWeight: '500',
    letterSpacingDisplay: -0.6,
    letterSpacingBody: 0,
  },
  getColors: (scheme) => {
    const isDark = scheme === 'dark';
    return {
      isDark,
      canvas: isDark ? '#111111' : '#f5f5f4',
      panel: isDark ? '#1a1a1a' : '#ffffff',
      surface: isDark ? '#242424' : '#f2f2f2',
      heroStage: isDark ? '#161615' : '#f6f5f4',
      heroStageText: isDark ? '#f5f5f4' : '#000000',
      heroStageMuted: isDark ? '#a3a3a3' : '#626262',
      introCardBg: isDark ? '#1e1e1e' : '#000000',
      introCardTitle: '#ffffff',
      introCardBody: '#d4d4d4',
      introTagBg: BRAND_COBALT,
      introTagText: '#ffffff',
      closingStage: isDark ? '#161615' : '#000000',
      closingStageText: '#ffffff',
      text: isDark ? '#f5f5f4' : '#000000',
      textMuted: isDark ? '#a3a3a3' : '#626262',
      border: isDark ? '#2a2a2a' : 'rgba(10, 10, 10, 0.08)',
      accent: isDark ? '#4a8fe8' : BRAND_COBALT,
      accentSolid: BRAND_COBALT,
      primaryBtnBg: isDark ? '#ffffff' : '#000000',
      primaryBtnText: isDark ? '#000000' : '#ffffff',
      secondaryBtnBg: isDark ? '#242424' : '#f2f2f2',
      secondaryBtnText: isDark ? '#f5f5f4' : '#000000',
      accentBtnBg: BRAND_COBALT,
      accentBtnText: '#ffffff',
      danger: isDark ? '#f87171' : '#b91c1c',
      warning: isDark ? '#d4d4d4' : '#313131',
      warningText: isDark ? '#000000' : '#ffffff',
      success: isDark ? '#4ade80' : '#15803d',
      info: isDark ? '#4a8fe8' : BRAND_COBALT,
      paper: '#ffffff',
      ink: '#000000',
      slides: [
        {
          bg: isDark ? '#222222' : '#000000',
          border: isDark ? '#333333' : '#000000',
          title: '#ffffff',
          body: '#e5e5e5',
          step: '#000000',
          emblemBg: isDark ? '#313131' : '#1a1a1a',
          emblemPrimary: BRAND_COBALT,
          emblemSecondary: '#ffffff',
        },
        {
          bg: BRAND_COBALT,
          border: BRAND_COBALT,
          title: '#ffffff',
          body: '#e8f1ff',
          step: BRAND_COBALT,
          emblemBg: '#155487',
          emblemPrimary: '#ffffff',
          emblemSecondary: '#f5f5f4',
        },
        {
          bg: isDark ? '#1a1a1a' : '#ffffff',
          border: isDark ? '#2e2e2e' : 'rgba(10, 10, 10, 0.1)',
          title: isDark ? '#ffffff' : '#000000',
          body: isDark ? '#b8b8b8' : '#313131',
          step: isDark ? '#737373' : '#313131',
          emblemBg: isDark ? '#262626' : '#f2f2f2',
          emblemPrimary: isDark ? '#ffffff' : '#000000',
          emblemSecondary: BRAND_COBALT,
        },
      ],
      art: {
        cloud: isDark ? '#20201e' : '#ffffff',
        arch: isDark ? '#1f1f1d' : '#ebebea',
        primary: BRAND_COBALT,
        secondary: isDark ? '#2d2d2b' : '#d6d5d2',
        tertiary: isDark ? '#3a3a37' : '#e5e5e3',
        stroke: isDark ? '#737373' : '#313131',
      },
    };
  },
};

const sofiStyle: DesignStyleDefinition = {
  id: 'sofi',
  labelKey: 'style.sofi',
  radius: {
    pill: 7,
    button: 7,
    card: 14,
    panel: 14,
    tag: 7,
    badge: 10,
    input: 7,
  },
  fonts: {
    display: Platform.select({
      web: "'TT Norms', 'DM Sans', Arial, sans-serif",
      default: 'DMSans-Bold',
    }) as string,
    sculpture: Platform.select({
      web: "'TT Norms', 'DM Sans', Arial, sans-serif",
      default: 'DMSans-Bold',
    }) as string,
    body: Platform.select({
      web: "'TT Norms', 'DM Sans', Arial, sans-serif",
      default: 'DMSans-Medium',
    }) as string,
    bodyBold: Platform.select({
      web: "'TT Norms', 'DM Sans', Arial, sans-serif",
      default: 'DMSans-Bold',
    }) as string,
  },
  typography: {
    displayUppercase: false,
    displayWeight: '500',
    letterSpacingDisplay: -1.0,
    letterSpacingBody: 0,
  },
  getColors: (scheme) => {
    const isDark = scheme === 'dark';
    return {
      isDark,
      canvas: isDark ? '#070a10' : '#f5f6ff',
      panel: isDark ? '#0c111d' : '#ffffff',
      surface: isDark ? '#13161c' : '#f0f4ff',
      heroStage: isDark ? '#070a10' : '#0f3275',
      heroStageText: '#ffffff',
      heroStageMuted: '#a3c4f7',
      introCardBg: isDark ? '#0c111d' : '#ffffff',
      introCardTitle: isDark ? '#ffffff' : '#070a10',
      introCardBody: isDark ? '#c1c2c3' : '#555860',
      introTagBg: '#e8f1ff',
      introTagText: '#0f3275',
      closingStage: '#070a10',
      closingStageText: '#ffffff',
      text: isDark ? '#ffffff' : '#070a10',
      textMuted: isDark ? '#c1c2c3' : '#555860',
      border: isDark ? '#2c2f34' : 'rgba(15, 50, 117, 0.12)',
      accent: isDark ? '#4a8fe8' : BRAND_COBALT,
      accentSolid: BRAND_COBALT,
      primaryBtnBg: BRAND_COBALT,
      primaryBtnText: '#ffffff',
      secondaryBtnBg: isDark ? '#202329' : '#e8f1ff',
      secondaryBtnText: isDark ? '#ffffff' : '#0f3275',
      accentBtnBg: isDark ? '#ffffff' : '#070a10',
      accentBtnText: isDark ? '#070a10' : '#ffffff',
      danger: isDark ? '#f87171' : '#dc2626',
      warning: isDark ? '#a855f7' : '#7c3aed',
      warningText: '#ffffff',
      success: isDark ? '#34d399' : '#059669',
      info: isDark ? '#4a8fe8' : '#2563eb',
      paper: '#ffffff',
      ink: '#070a10',
      slides: [
        {
          bg: '#0f3275',
          border: '#1848a0',
          title: '#ffffff',
          body: '#e8f1ff',
          step: '#0f3275',
          emblemBg: '#1848a0',
          emblemPrimary: '#a3c4f7',
          emblemSecondary: '#ffffff',
        },
        {
          bg: BRAND_COBALT,
          border: '#2563eb',
          title: '#ffffff',
          body: '#f0f4ff',
          step: BRAND_COBALT,
          emblemBg: '#0f3275',
          emblemPrimary: '#ffffff',
          emblemSecondary: '#a3c4f7',
        },
        {
          bg: isDark ? '#13161c' : '#f5f0ff',
          border: isDark ? '#2c2f34' : '#e0d7ff',
          title: isDark ? '#ffffff' : '#070a10',
          body: isDark ? '#c1c2c3' : '#555860',
          step: '#a855f7',
          emblemBg: isDark ? '#202329' : '#e8f1ff',
          emblemPrimary: '#2563eb',
          emblemSecondary: '#a855f7',
        },
      ],
      art: {
        cloud: isDark ? '#13161c' : '#1848a0',
        arch: isDark ? '#0c111d' : '#1848a0',
        primary: '#4a8fe8',
        secondary: '#a3c4f7',
        tertiary: '#a855f7',
        stroke: '#a3c4f7',
      },
    };
  },
};

export const DESIGN_STYLES: Record<DesignStyleId, DesignStyleDefinition> = {
  sana: sanaStyle,
  sofi: sofiStyle,
};

export const DESIGN_STYLE_LIST: DesignStyleDefinition[] = Object.values(DESIGN_STYLES);

export function isDesignStyleId(value: unknown): value is DesignStyleId {
  return typeof value === 'string' && value in DESIGN_STYLES;
}

export function getDesignStyle(styleId: DesignStyleId = DEFAULT_DESIGN_STYLE): DesignStyleDefinition {
  return DESIGN_STYLES[styleId] ?? DESIGN_STYLES[DEFAULT_DESIGN_STYLE];
}

export function getThemeTokens(
  styleId: DesignStyleId = DEFAULT_DESIGN_STYLE,
  scheme: ResolvedScheme | null | undefined = 'light'
) {
  const style = getDesignStyle(styleId);
  const resolvedScheme: ResolvedScheme = scheme === 'dark' ? 'dark' : 'light';
  return {
    styleId: style.id,
    style,
    colors: style.getColors(resolvedScheme),
    radius: style.radius,
    fonts: style.fonts,
    typography: style.typography,
  };
}

export function getThemeColors(
  scheme: ResolvedScheme | null | undefined,
  styleId: DesignStyleId = DEFAULT_DESIGN_STYLE
): ThemeColors {
  return getDesignStyle(styleId).getColors(scheme === 'dark' ? 'dark' : 'light');
}

const defaultLight = sanaStyle.getColors('light');
const defaultDark = sanaStyle.getColors('dark');

export const Colors = {
  light: {
    text: defaultLight.text,
    background: defaultLight.canvas,
    tint: defaultLight.accent,
    icon: defaultLight.accent,
    tabIconDefault: defaultLight.textMuted,
    tabIconSelected: defaultLight.accent,
  },
  dark: {
    text: defaultDark.text,
    background: defaultDark.canvas,
    tint: defaultDark.accent,
    icon: defaultDark.accent,
    tabIconDefault: defaultDark.textMuted,
    tabIconSelected: defaultDark.accent,
  },
};

export const Fonts = {
  sans: sanaStyle.fonts.body,
  display: sanaStyle.fonts.display,
  serif: Platform.select({ web: "Georgia, 'Times New Roman', serif", ios: 'ui-serif', default: 'serif' }) as string,
  rounded: sanaStyle.fonts.bodyBold,
  mono: Platform.select({
    web: "SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace",
    ios: 'ui-monospace',
    default: 'monospace',
  }) as string,
};
