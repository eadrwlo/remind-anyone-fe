import { StyleSheet, Text, type TextProps } from 'react-native';

import { useAppTheme } from '@/context/ThemeContext';
import { useThemeColor } from '@/hooks/use-theme-color';

export type ThemedTextProps = TextProps & {
  lightColor?: string;
  darkColor?: string;
  type?: 'default' | 'title' | 'defaultSemiBold' | 'subtitle' | 'link';
};

export function ThemedText({
  style,
  lightColor,
  darkColor,
  type = 'default',
  ...rest
}: ThemedTextProps) {
  const color = useThemeColor({ light: lightColor, dark: darkColor }, 'text');
  const { colors, fonts, typography } = useAppTheme();

  return (
    <Text
      style={[
        { color },
        type === 'default' ? [styles.default, { fontFamily: fonts.body }] : undefined,
        type === 'title'
          ? [
              styles.title,
              {
                fontFamily: fonts.display,
                fontWeight: typography.displayWeight,
                letterSpacing: typography.letterSpacingDisplay,
                textTransform: typography.displayUppercase ? 'uppercase' : 'none',
              },
            ]
          : undefined,
        type === 'defaultSemiBold' ? [styles.defaultSemiBold, { fontFamily: fonts.bodyBold }] : undefined,
        type === 'subtitle' ? [styles.subtitle, { fontFamily: fonts.bodyBold }] : undefined,
        type === 'link' ? [styles.link, { color: colors.accent, fontFamily: fonts.body }] : undefined,
        style,
      ]}
      {...rest}
    />
  );
}

const styles = StyleSheet.create({
  default: {
    fontSize: 16,
    fontWeight: '400',
    lineHeight: 23,
  },
  defaultSemiBold: {
    fontSize: 16,
    fontWeight: '600',
    lineHeight: 23,
  },
  title: {
    fontSize: 36,
    lineHeight: 40,
  },
  subtitle: {
    fontSize: 20,
    fontWeight: '500',
    lineHeight: 26,
    letterSpacing: -0.3,
  },
  link: {
    lineHeight: 24,
    fontSize: 15,
    fontWeight: '500',
  },
});
