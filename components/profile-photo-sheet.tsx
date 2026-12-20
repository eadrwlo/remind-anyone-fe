import React from 'react';
import { useTranslation } from 'react-i18next';
import {
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { IconSymbol } from '@/components/ui/icon-symbol';
import { useAppTheme } from '@/context/ThemeContext';

export interface ProfilePhotoSheetProps {
  visible: boolean;
  hasPicture: boolean;
  disabled?: boolean;
  onSelectGallery: () => void;
  onSelectCamera: () => void;
  onRemovePhoto: () => void;
  onClose: () => void;
}

/**
 * Responsive themed sheet/dialog for selecting, capturing, or removing a profile photo.
 */
export function ProfilePhotoSheet({
  visible,
  hasPicture,
  disabled = false,
  onSelectGallery,
  onSelectCamera,
  onRemovePhoto,
  onClose,
}: ProfilePhotoSheetProps): React.JSX.Element {
  const { t } = useTranslation();
  const { colors, radius, fonts, typography } = useAppTheme();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const isBottomSheet = width < 600;
  const bottomPadding = Math.max(insets.bottom, 16) + 8;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View
        style={[
          styles.overlay,
          isBottomSheet
            ? [styles.overlayBottom, { paddingBottom: bottomPadding }]
            : styles.overlayCenter,
        ]}
      >
        <Pressable
          style={StyleSheet.absoluteFill}
          disabled={disabled}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={t('profile.cancel')}
        />

        <View
          testID="profile-photo-modal"
          style={[
            styles.sheet,
            !isBottomSheet && styles.sheetDialog,
            {
              backgroundColor: colors.panel,
              borderColor: colors.border,
              borderRadius: radius.card,
            },
          ]}
        >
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
            {t('profile.changePhoto')}
          </Text>

          <View style={styles.options}>
            <TouchableOpacity
              testID="profile-photo-option-gallery"
              activeOpacity={0.8}
              disabled={disabled}
              onPress={onSelectGallery}
              accessibilityRole="button"
              style={[
                styles.optionRow,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  borderRadius: radius.button,
                },
                disabled && styles.optionDisabled,
              ]}
            >
              <IconSymbol name="photo.fill" size={20} color={colors.accentSolid} />
              <Text
                style={[
                  styles.optionText,
                  { color: colors.text, fontFamily: fonts.body },
                ]}
              >
                {t('profile.chooseFromGallery')}
              </Text>
            </TouchableOpacity>

            {Platform.OS !== 'web' && (
              <TouchableOpacity
                testID="profile-photo-option-camera"
                activeOpacity={0.8}
                disabled={disabled}
                onPress={onSelectCamera}
                accessibilityRole="button"
                style={[
                  styles.optionRow,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    borderRadius: radius.button,
                  },
                  disabled && styles.optionDisabled,
                ]}
              >
                <IconSymbol name="camera.fill" size={20} color={colors.accentSolid} />
                <Text
                  style={[
                    styles.optionText,
                    { color: colors.text, fontFamily: fonts.body },
                  ]}
                >
                  {t('profile.takePhoto')}
                </Text>
              </TouchableOpacity>
            )}

            {hasPicture && (
              <TouchableOpacity
                testID="profile-photo-option-remove"
                activeOpacity={0.8}
                disabled={disabled}
                onPress={onRemovePhoto}
                accessibilityRole="button"
                style={[
                  styles.optionRow,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    borderRadius: radius.button,
                  },
                  disabled && styles.optionDisabled,
                ]}
              >
                <IconSymbol name="trash" size={20} color={colors.danger} />
                <Text
                  style={[
                    styles.optionText,
                    { color: colors.danger, fontFamily: fonts.body },
                  ]}
                >
                  {t('profile.removePhoto')}
                </Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              testID="profile-photo-option-cancel"
              activeOpacity={0.8}
              disabled={disabled}
              onPress={onClose}
              accessibilityRole="button"
              style={[
                styles.cancelRow,
                {
                  backgroundColor: colors.panel,
                  borderColor: colors.border,
                  borderRadius: radius.button,
                },
                disabled && styles.optionDisabled,
              ]}
            >
              <Text
                style={[
                  styles.cancelText,
                  { color: colors.textMuted, fontFamily: fonts.body },
                ]}
              >
                {t('profile.cancel')}
              </Text>
            </TouchableOpacity>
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
    paddingHorizontal: 12,
  },
  overlayBottom: {
    justifyContent: 'flex-end',
  },
  overlayCenter: {
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  sheet: {
    width: '100%',
    borderWidth: 1,
    padding: 16,
  },
  sheetDialog: {
    maxWidth: 400,
    width: '100%',
  },
  title: {
    fontSize: 18,
    lineHeight: 24,
    letterSpacing: -0.3,
    marginBottom: 14,
  },
  options: {
    gap: 10,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 48,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderWidth: 1,
  },
  optionText: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '500',
  },
  cancelRow: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 46,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderWidth: 1,
    marginTop: 4,
  },
  cancelText: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '500',
  },
  optionDisabled: {
    opacity: 0.5,
  },
});
