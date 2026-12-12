import { StyleSheet, Text, TouchableOpacity, TouchableOpacityProps, ViewStyle } from 'react-native';

import { Palette, getThemeColors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';

interface AppButtonProps extends TouchableOpacityProps {
  title: string;
  /** Visual variant: primary (brand blue), accent (vivid coral), secondary (dotted outline), dark */
  variant?: 'primary' | 'accent' | 'secondary' | 'dark';
  /** Optional background override */
  color?: string;
  /** Makes the button fill the full width of its container */
  fullWidth?: boolean;
  /** Compact / small variant (e.g. inline "Add" button) */
  compact?: boolean;
}

export function AppButton({
  title,
  variant = 'primary',
  color,
  fullWidth = true,
  compact = false,
  disabled,
  style,
  ...rest
}: AppButtonProps) {
  const colorScheme = useColorScheme();
  const theme = getThemeColors(colorScheme);

  const isSecondary = variant === 'secondary';
  const bgColor = isSecondary
    ? 'transparent'
    : color ??
      (variant === 'accent'
        ? Palette.colors.accent
        : variant === 'dark'
          ? Palette.colors.ink
          : Palette.colors.brand);

  return (
    <TouchableOpacity
      activeOpacity={0.82}
      disabled={disabled}
      style={[
        styles.btn,
        compact ? styles.btnCompact : styles.btnFull,
        fullWidth && !compact && styles.fullWidth,
        isSecondary && [styles.btnSecondary, { borderColor: theme.dottedBorder }],
        { backgroundColor: bgColor },
        disabled && styles.btnDisabled,
        style as ViewStyle,
      ]}
      {...rest}
    >
      <Text
        style={[
          styles.text,
          compact && styles.textCompact,
          isSecondary && { color: theme.text },
        ]}
      >
        {title}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  btn: {
    borderRadius: Palette.radius.pill,
    justifyContent: 'center',
    alignItems: 'center',
  },
  btnFull: {
    height: 48,
    paddingHorizontal: 24,
  },
  btnCompact: {
    height: 42,
    paddingHorizontal: 18,
  },
  btnSecondary: {
    borderWidth: 1.5,
    borderStyle: 'dotted',
  },
  btnDisabled: {
    opacity: 0.45,
  },
  fullWidth: {
    width: '100%',
  },
  text: {
    color: Palette.colors.paper,
    fontFamily: Palette.fonts.body,
    fontSize: 16,
    fontWeight: '500',
    lineHeight: 20,
  },
  textCompact: {
    fontSize: 14,
    lineHeight: 18,
  },
});
