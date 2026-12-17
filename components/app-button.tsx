import { StyleSheet, Text, TouchableOpacity, TouchableOpacityProps, ViewStyle } from 'react-native';

import { useAppTheme } from '@/context/ThemeContext';

interface AppButtonProps extends TouchableOpacityProps {
  title: string;
  /** Visual variant: primary, accent, yellow/soft, secondary, dark */
  variant?: 'primary' | 'accent' | 'yellow' | 'secondary' | 'dark';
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
  const { colors, radius, fonts } = useAppTheme();

  const isSecondary = variant === 'secondary' || variant === 'yellow';
  const bgColor =
    color ??
    (isSecondary
      ? colors.secondaryBtnBg
      : variant === 'accent'
        ? colors.accentBtnBg
        : variant === 'dark'
          ? colors.ink
          : colors.primaryBtnBg);

  const textColor = isSecondary
    ? colors.secondaryBtnText
    : variant === 'accent'
      ? colors.accentBtnText
      : variant === 'dark'
        ? colors.paper
        : colors.primaryBtnText;

  return (
    <TouchableOpacity
      activeOpacity={0.82}
      disabled={disabled}
      style={[
        styles.btn,
        compact ? styles.btnCompact : styles.btnFull,
        { borderRadius: radius.button },
        isSecondary && { borderWidth: 1, borderColor: colors.border },
        fullWidth && !compact && styles.fullWidth,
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
          { color: textColor, fontFamily: fonts.body },
        ]}
      >
        {title}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  btn: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  btnFull: {
    height: 48,
    paddingHorizontal: 24,
  },
  btnCompact: {
    height: 38,
    paddingHorizontal: 16,
  },
  btnDisabled: {
    opacity: 0.45,
  },
  fullWidth: {
    width: '100%',
  },
  text: {
    fontSize: 15,
    fontWeight: '500',
    lineHeight: 20,
    letterSpacing: -0.2,
  },
  textCompact: {
    fontSize: 14,
    lineHeight: 18,
  },
});
