import React from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { AppButton } from '@/components/app-button';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { useAppTheme } from '@/context/ThemeContext';

export interface ExactAlarmPromptModalProps {
  visible: boolean;
  onOpenSettings: () => void;
  onDismiss: () => void;
}

/**
 * Centered dialog prompting the user to grant Android exact alarm permission.
 */
export function ExactAlarmPromptModal({
  visible,
  onOpenSettings,
  onDismiss,
}: ExactAlarmPromptModalProps): React.JSX.Element {
  const { t } = useTranslation();
  const { colors, radius, fonts, typography } = useAppTheme();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onDismiss}>
      <View style={styles.overlay}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onDismiss}
          accessibilityRole="button"
          accessibilityLabel={t('profile.exactAlarmNotNow')}
        />

        <View
          testID="exact-alarm-modal"
          style={[
            styles.card,
            {
              backgroundColor: colors.panel,
              borderColor: colors.border,
              borderRadius: radius.card,
            },
          ]}
        >
          <View style={[styles.iconBadge, { backgroundColor: colors.accentSolid }]}>
            <IconSymbol name="bell.fill" size={26} color={colors.paper} />
          </View>

          <Text
            style={[
              styles.title,
              {
                color: colors.text,
                fontFamily: fonts.display,
                fontWeight: typography.displayWeight,
              },
            ]}
          >
            {t('profile.exactAlarmTitle')}
          </Text>

          <Text
            style={[
              styles.description,
              {
                color: colors.textMuted,
                fontFamily: fonts.body,
              },
            ]}
          >
            {t('profile.exactAlarmDescription')}
          </Text>

          <View style={styles.actions}>
            <AppButton
              testID="exact-alarm-modal-open"
              variant="primary"
              title={t('profile.exactAlarmAction')}
              onPress={onOpenSettings}
            />
            <AppButton
              testID="exact-alarm-modal-dismiss"
              variant="secondary"
              title={t('profile.exactAlarmNotNow')}
              onPress={onDismiss}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.48)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  card: {
    width: '100%',
    maxWidth: 400,
    borderWidth: 1,
    padding: 24,
    alignItems: 'center',
  },
  iconBadge: {
    width: 52,
    height: 52,
    borderRadius: 26,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 20,
    lineHeight: 26,
    letterSpacing: -0.4,
    textAlign: 'center',
    marginBottom: 8,
  },
  description: {
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
    marginBottom: 20,
  },
  actions: {
    width: '100%',
    gap: 10,
  },
});
