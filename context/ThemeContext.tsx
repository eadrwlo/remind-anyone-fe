import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { Platform, useColorScheme as useRNColorScheme } from 'react-native';

import {
  DEFAULT_DESIGN_STYLE,
  DESIGN_STYLE_LIST,
  type DesignStyleDefinition,
  type DesignStyleId,
  type ResolvedScheme,
  getThemeTokens,
  isDesignStyleId,
} from '@/constants/theme';
import { getItem, setItem } from '@/utils/storage';

export type ThemePreference = 'system' | 'light' | 'dark';
export type { ResolvedScheme };

const THEME_STORAGE_KEY = 'theme_preference';
const STYLE_STORAGE_KEY = 'design_style';

interface ThemeContextType {
  preference: ThemePreference;
  colorScheme: ResolvedScheme;
  setPreference: (pref: ThemePreference) => void;
  toggleTheme: () => void;
  designStyle: DesignStyleId;
  setDesignStyle: (styleId: DesignStyleId) => void;
  cycleDesignStyle: () => void;
  availableStyles: DesignStyleDefinition[];
  tokens: ReturnType<typeof getThemeTokens>;
}

export const ThemeContext = createContext<ThemeContextType | null>(null);

export function ThemePreferenceProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useRNColorScheme();
  const [preference, setPreferenceState] = useState<ThemePreference>('system');
  const [designStyle, setDesignStyleState] = useState<DesignStyleId>(DEFAULT_DESIGN_STYLE);
  const [hasHydrated, setHasHydrated] = useState(Platform.OS !== 'web');

  useEffect(() => {
    setHasHydrated(true);
    let active = true;
    Promise.all([getItem(THEME_STORAGE_KEY), getItem(STYLE_STORAGE_KEY)])
      .then(([savedTheme, savedStyle]) => {
        if (!active) return;
        if (savedTheme === 'light' || savedTheme === 'dark' || savedTheme === 'system') {
          setPreferenceState(savedTheme);
        }
        if (isDesignStyleId(savedStyle)) {
          setDesignStyleState(savedStyle);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const colorScheme: ResolvedScheme =
    preference === 'system'
      ? hasHydrated && systemScheme === 'dark'
        ? 'dark'
        : 'light'
      : preference;

  const tokens = useMemo(() => getThemeTokens(designStyle, colorScheme), [designStyle, colorScheme]);

  useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      const bg = tokens.colors.canvas;
      const fg = tokens.colors.text;
      document.documentElement.style.backgroundColor = bg;
      document.documentElement.style.color = fg;
      if (document.body) {
        document.body.style.backgroundColor = bg;
        document.body.style.color = fg;
      }
    }
  }, [tokens]);

  const setPreference = (pref: ThemePreference) => {
    setPreferenceState(pref);
    setItem(THEME_STORAGE_KEY, pref).catch(() => {});
  };

  const toggleTheme = () => {
    const next: ResolvedScheme = colorScheme === 'dark' ? 'light' : 'dark';
    setPreference(next);
  };

  const setDesignStyle = (styleId: DesignStyleId) => {
    setDesignStyleState(styleId);
    setItem(STYLE_STORAGE_KEY, styleId).catch(() => {});
  };

  const cycleDesignStyle = () => {
    const idx = DESIGN_STYLE_LIST.findIndex((s) => s.id === designStyle);
    const next = DESIGN_STYLE_LIST[(idx + 1) % DESIGN_STYLE_LIST.length];
    setDesignStyle(next.id);
  };

  return (
    <ThemeContext.Provider
      value={{
        preference,
        colorScheme,
        setPreference,
        toggleTheme,
        designStyle,
        setDesignStyle,
        cycleDesignStyle,
        availableStyles: DESIGN_STYLE_LIST,
        tokens,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useThemePreference() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useThemePreference must be used inside ThemePreferenceProvider');
  }
  return ctx;
}

export function useAppTheme() {
  const ctx = useThemePreference();
  return {
    ...ctx.tokens,
    colors: ctx.tokens.colors,
    theme: ctx.tokens.colors,
    colorScheme: ctx.colorScheme,
    designStyle: ctx.designStyle,
    setDesignStyle: ctx.setDesignStyle,
    cycleDesignStyle: ctx.cycleDesignStyle,
    availableStyles: ctx.availableStyles,
  };
}
