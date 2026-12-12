import React, { createContext, useContext, useEffect, useState } from 'react';
import { Platform, useColorScheme as useRNColorScheme } from 'react-native';

import { Palette } from '@/constants/theme';
import { getItem, setItem } from '@/utils/storage';

export type ThemePreference = 'system' | 'light' | 'dark';
export type ResolvedScheme = 'light' | 'dark';

const THEME_STORAGE_KEY = 'theme_preference';

interface ThemeContextType {
  preference: ThemePreference;
  colorScheme: ResolvedScheme;
  setPreference: (pref: ThemePreference) => void;
  toggleTheme: () => void;
}

export const ThemeContext = createContext<ThemeContextType | null>(null);

export function ThemePreferenceProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useRNColorScheme();
  const [preference, setPreferenceState] = useState<ThemePreference>('system');
  const [hasHydrated, setHasHydrated] = useState(Platform.OS !== 'web');

  useEffect(() => {
    setHasHydrated(true);
    let active = true;
    getItem(THEME_STORAGE_KEY)
      .then((saved) => {
        if (!active) return;
        if (saved === 'light' || saved === 'dark' || saved === 'system') {
          setPreferenceState(saved);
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

  useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      const bg = colorScheme === 'dark' ? Palette.colors.canvasDark : Palette.colors.canvas;
      const fg = colorScheme === 'dark' ? Palette.colors.textDark : Palette.colors.ink;
      document.documentElement.style.backgroundColor = bg;
      document.documentElement.style.color = fg;
      if (document.body) {
        document.body.style.backgroundColor = bg;
        document.body.style.color = fg;
      }
    }
  }, [colorScheme]);

  const setPreference = (pref: ThemePreference) => {
    setPreferenceState(pref);
    setItem(THEME_STORAGE_KEY, pref).catch(() => {});
  };

  const toggleTheme = () => {
    const next: ResolvedScheme = colorScheme === 'dark' ? 'light' : 'dark';
    setPreference(next);
  };

  return (
    <ThemeContext.Provider value={{ preference, colorScheme, setPreference, toggleTheme }}>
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
