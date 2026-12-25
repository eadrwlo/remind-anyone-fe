import React from 'react';
import { useTranslation } from 'react-i18next';
import { Image, Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { IconSymbol } from '@/components/ui/icon-symbol';
import { useAppTheme } from '@/context/ThemeContext';

export interface ReminderPhotoViewerModalProps {
  visible: boolean;
  uri: string | null;
  label?: string;
  onClose: () => void;
}

/**
 * Full-screen dark modal for inspecting a reminder attachment or completion proof photo.
 */
export function ReminderPhotoViewerModal({
  visible,
  uri,
  label,
  onClose,
}: ReminderPhotoViewerModalProps): React.JSX.Element {
  const { t } = useTranslation();
  const { fonts } = useAppTheme();
  const insets = useSafeAreaInsets();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View testID="reminder-photo-viewer-modal" style={styles.backdrop}>
        <View
          style={[
            styles.topBar,
            {
              paddingTop: Math.max(insets.top, 12) + 8,
            },
          ]}
        >
          <Text
            numberOfLines={1}
            ellipsizeMode="tail"
            style={[styles.caption, { fontFamily: fonts.bodyBold }]}
          >
            {label ?? ''}
          </Text>

          <TouchableOpacity
            testID="reminder-photo-viewer-close"
            accessibilityRole="button"
            accessibilityLabel={t('reminders.photoViewerClose')}
            onPress={onClose}
            activeOpacity={0.8}
            style={styles.closeButton}
          >
            <IconSymbol name="xmark" size={20} color="#ffffff" />
          </TouchableOpacity>
        </View>

        <View
          style={[
            styles.imageWrap,
            {
              paddingBottom: Math.max(insets.bottom, 16),
            },
          ]}
        >
          {uri ? (
            <Image
              source={{ uri }}
              resizeMode="contain"
              style={styles.image}
            />
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.94)',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  caption: {
    flex: 1,
    color: '#ffffff',
    fontSize: 16,
    lineHeight: 22,
  },
  closeButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  imageWrap: {
    flex: 1,
    paddingHorizontal: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  image: {
    width: '100%',
    height: '100%',
  },
});
