import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { IconSymbol } from '@/components/ui/icon-symbol';
import { Palette, getThemeColors } from '@/constants/theme';
import { useThemePreference } from '@/context/ThemeContext';

export function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const { colorScheme, toggleTheme } = useThemePreference();
  const { t } = useTranslation();
  const theme = getThemeColors(colorScheme);
  const nextIsLight = theme.isDark;

  return (
    <TouchableOpacity
      onPress={toggleTheme}
      activeOpacity={0.8}
      accessibilityRole="button"
      accessibilityLabel={nextIsLight ? t('theme.light') : t('theme.dark')}
      style={[
        styles.pill,
        compact && styles.pillCompact,
        {
          backgroundColor: theme.panel,
          borderColor: theme.border,
        },
      ]}
    >
      <IconSymbol
        name={nextIsLight ? 'sun.max.fill' : 'moon.fill'}
        size={16}
        color={nextIsLight ? Palette.colors.accent : theme.brand}
      />
      <Text style={[styles.pillText, { color: theme.text }]}>
        {nextIsLight ? t('theme.light') : t('theme.dark')}
      </Text>
    </TouchableOpacity>
  );
}

export function ThemeSegmentedControl() {
  const { colorScheme, setPreference } = useThemePreference();
  const { t } = useTranslation();
  const theme = getThemeColors(colorScheme);

  return (
    <View
      style={[
        styles.segmented,
        {
          backgroundColor: theme.surface,
          borderColor: theme.border,
        },
      ]}
    >
      <TouchableOpacity
        onPress={() => setPreference('light')}
        activeOpacity={0.85}
        style={[
          styles.segmentOption,
          colorScheme === 'light' && { backgroundColor: Palette.colors.brand },
        ]}
      >
        <IconSymbol
          name="sun.max.fill"
          size={16}
          color={colorScheme === 'light' ? Palette.colors.paper : theme.textMuted}
        />
        <Text
          style={[
            styles.segmentText,
            { color: colorScheme === 'light' ? Palette.colors.paper : theme.textMuted },
          ]}
        >
          {t('theme.light')}
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        onPress={() => setPreference('dark')}
        activeOpacity={0.85}
        style={[
          styles.segmentOption,
          colorScheme === 'dark' && { backgroundColor: Palette.colors.brand },
        ]}
      >
        <IconSymbol
          name="moon.fill"
          size={16}
          color={colorScheme === 'dark' ? Palette.colors.paper : theme.textMuted}
        />
        <Text
          style={[
            styles.segmentText,
            { color: colorScheme === 'dark' ? Palette.colors.paper : theme.textMuted },
          ]}
        >
          {t('theme.dark')}
        </Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 38,
    paddingHorizontal: 14,
    borderRadius: Palette.radius.pill,
    borderWidth: 1,
  },
  pillCompact: {
    height: 34,
    paddingHorizontal: 12,
  },
  pillText: {
    fontFamily: Palette.fonts.body,
    fontSize: 13,
    fontWeight: '500',
  },
  segmented: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: Palette.radius.pill,
    borderWidth: 1,
    gap: 4,
  },
  segmentOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 38,
    borderRadius: Palette.radius.pill,
  },
  segmentText: {
    fontFamily: Palette.fonts.body,
    fontSize: 14,
    fontWeight: '500',
  },
});
