import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { IconSymbol } from '@/components/ui/icon-symbol';
import { useAppTheme, useThemePreference } from '@/context/ThemeContext';

export function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const { toggleTheme } = useThemePreference();
  const { colors, radius, fonts } = useAppTheme();
  const { t } = useTranslation();
  const nextIsLight = colors.isDark;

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
          backgroundColor: colors.surface,
          borderRadius: radius.pill,
          borderWidth: 1,
          borderColor: colors.border,
        },
      ]}
    >
      <IconSymbol
        name={nextIsLight ? 'sun.max.fill' : 'moon.fill'}
        size={16}
        color={colors.accent}
      />
      <Text
        style={[
          styles.pillText,
          { color: colors.text, fontFamily: fonts.body },
        ]}
      >
        {nextIsLight ? t('theme.light') : t('theme.dark')}
      </Text>
    </TouchableOpacity>
  );
}

export function StyleToggle({ compact = false }: { compact?: boolean }) {
  const { colors, radius, fonts, style, cycleDesignStyle } = useAppTheme();
  const { t } = useTranslation();

  return (
    <TouchableOpacity
      onPress={cycleDesignStyle}
      activeOpacity={0.8}
      accessibilityRole="button"
      accessibilityLabel={`${t('style.label')}: ${t(style.labelKey)}`}
      style={[
        styles.pill,
        compact && styles.pillCompact,
        {
          backgroundColor: colors.surface,
          borderRadius: radius.pill,
          borderWidth: 1,
          borderColor: colors.border,
        },
      ]}
    >
      <IconSymbol name="sparkles" size={15} color={colors.accent} />
      <Text
        style={[
          styles.pillText,
          { color: colors.text, fontFamily: fonts.body },
        ]}
      >
        {t(style.labelKey)}
      </Text>
    </TouchableOpacity>
  );
}

export function ThemeSegmentedControl() {
  const { colorScheme, setPreference } = useThemePreference();
  const { colors, radius, fonts } = useAppTheme();
  const { t } = useTranslation();

  return (
    <View
      style={[
        styles.segmented,
        {
          backgroundColor: colors.surface,
          borderRadius: radius.pill,
          borderWidth: 1,
          borderColor: colors.border,
        },
      ]}
    >
      <TouchableOpacity
        testID="theme-segmented-light"
        accessibilityRole="button"
        accessibilityState={{ selected: colorScheme === 'light' }}
        onPress={() => setPreference('light')}
        activeOpacity={0.85}
        style={[
          styles.segmentOption,
          { borderRadius: Math.max(radius.pill - 2, 4) },
          colorScheme === 'light' && { backgroundColor: colors.primaryBtnBg },
        ]}
      >
        <IconSymbol
          name="sun.max.fill"
          size={16}
          color={colorScheme === 'light' ? colors.primaryBtnText : colors.textMuted}
        />
        <Text
          style={[
            styles.segmentText,
            {
              fontFamily: fonts.body,
              color: colorScheme === 'light' ? colors.primaryBtnText : colors.textMuted,
            },
          ]}
        >
          {t('theme.light')}
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        testID="theme-segmented-dark"
        accessibilityRole="button"
        accessibilityState={{ selected: colorScheme === 'dark' }}
        onPress={() => setPreference('dark')}
        activeOpacity={0.85}
        style={[
          styles.segmentOption,
          { borderRadius: Math.max(radius.pill - 2, 4) },
          colorScheme === 'dark' && { backgroundColor: colors.primaryBtnBg },
        ]}
      >
        <IconSymbol
          name="moon.fill"
          size={16}
          color={colorScheme === 'dark' ? colors.primaryBtnText : colors.textMuted}
        />
        <Text
          style={[
            styles.segmentText,
            {
              fontFamily: fonts.body,
              color: colorScheme === 'dark' ? colors.primaryBtnText : colors.textMuted,
            },
          ]}
        >
          {t('theme.dark')}
        </Text>
      </TouchableOpacity>
    </View>
  );
}

export function StyleSegmentedControl() {
  const { colors, radius, fonts, designStyle, setDesignStyle, availableStyles } = useAppTheme();
  const { t } = useTranslation();

  return (
    <View
      style={[
        styles.segmented,
        {
          backgroundColor: colors.surface,
          borderRadius: radius.pill,
          borderWidth: 1,
          borderColor: colors.border,
        },
      ]}
    >
      {availableStyles.map((item) => {
        const isActive = item.id === designStyle;
        return (
          <TouchableOpacity
            key={item.id}
            testID={`style-segmented-${item.id}`}
            accessibilityRole="button"
            accessibilityState={{ selected: isActive }}
            onPress={() => setDesignStyle(item.id)}
            activeOpacity={0.85}
            style={[
              styles.segmentOption,
              { borderRadius: Math.max(radius.pill - 2, 4) },
              isActive && { backgroundColor: colors.accentSolid },
            ]}
          >
            <Text
              style={[
                styles.segmentText,
                {
                  fontFamily: fonts.body,
                  color: isActive ? colors.paper : colors.textMuted,
                },
              ]}
            >
              {t(item.labelKey)}
            </Text>
          </TouchableOpacity>
        );
      })}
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
  },
  pillCompact: {
    height: 36,
    paddingHorizontal: 12,
  },
  pillText: {
    fontSize: 13,
    fontWeight: '500',
    letterSpacing: -0.2,
  },
  segmented: {
    flexDirection: 'row',
    padding: 4,
    gap: 4,
  },
  segmentOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 40,
  },
  segmentText: {
    fontSize: 14,
    fontWeight: '500',
    letterSpacing: -0.2,
  },
});
