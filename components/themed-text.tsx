import { StyleSheet, Text, type TextProps } from 'react-native';

import { Palette } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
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
  const colorScheme = useColorScheme();
  const linkColor = colorScheme === 'dark' ? Palette.colors.brandBright : Palette.colors.brand;

  return (
    <Text
      style={[
        { color },
        type === 'default' ? styles.default : undefined,
        type === 'title' ? styles.title : undefined,
        type === 'defaultSemiBold' ? styles.defaultSemiBold : undefined,
        type === 'subtitle' ? styles.subtitle : undefined,
        type === 'link' ? [styles.link, { color: linkColor }] : undefined,
        style,
      ]}
      {...rest}
    />
  );
}

const styles = StyleSheet.create({
  default: {
    fontFamily: Palette.fonts.body,
    fontSize: 16,
    fontWeight: '500',
    lineHeight: 24,
  },
  defaultSemiBold: {
    fontFamily: Palette.fonts.bodyBold,
    fontSize: 16,
    fontWeight: '700',
    lineHeight: 24,
  },
  title: {
    fontFamily: Palette.fonts.display,
    fontSize: 38,
    fontWeight: '800',
    lineHeight: 40,
  },
  subtitle: {
    fontFamily: Palette.fonts.display,
    fontSize: 24,
    fontWeight: '800',
    lineHeight: 26,
    letterSpacing: 0.4,
  },
  link: {
    fontFamily: Palette.fonts.body,
    lineHeight: 28,
    fontSize: 16,
    fontWeight: '500',
  },
});
