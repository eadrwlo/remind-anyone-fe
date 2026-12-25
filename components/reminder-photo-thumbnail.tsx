import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Image, StyleSheet, TouchableOpacity, View } from 'react-native';

import { IconSymbol } from '@/components/ui/icon-symbol';
import { useAppTheme } from '@/context/ThemeContext';
import { fetchReminderPhotoAsync, getCachedReminderPhoto } from '@/services/reminderPhoto';
import { type ReminderPhotoKind } from '@/utils/reminderPhoto';

export interface ReminderPhotoThumbnailProps {
  reminderId: number;
  kind: ReminderPhotoKind;
  badgeLabel: string;
  size?: number;
  isProof?: boolean;
  testID?: string;
  onPress: (uri: string) => void;
}

/**
 * Lazy-loading square micro-thumbnail for a reminder attachment or completion proof photo.
 */
export function ReminderPhotoThumbnail({
  reminderId,
  kind,
  badgeLabel,
  size = 52,
  isProof = false,
  testID,
  onPress,
}: ReminderPhotoThumbnailProps): React.JSX.Element {
  const { t } = useTranslation();
  const { colors, radius } = useAppTheme();

  const [photoUri, setPhotoUri] = useState<string | null>(() =>
    getCachedReminderPhoto(reminderId, kind),
  );
  const [loading, setLoading] = useState<boolean>(() =>
    getCachedReminderPhoto(reminderId, kind) === null,
  );
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const cached = getCachedReminderPhoto(reminderId, kind);

    if (cached) {
      setPhotoUri(cached);
      setLoading(false);
      setHasError(false);
      return () => {
        cancelled = true;
      };
    }

    setPhotoUri(null);
    setLoading(true);
    setHasError(false);

    void fetchReminderPhotoAsync(reminderId, kind)
      .then((uri) => {
        if (cancelled) return;
        setPhotoUri(uri);
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setHasError(true);
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [reminderId, kind]);

  const cardStyle = [
    styles.card,
    {
      width: size,
      height: size,
      borderRadius: Math.min(radius.input, 12),
      borderColor: colors.border,
      backgroundColor: colors.surface,
    },
  ];

  if (photoUri) {
    return (
      <TouchableOpacity
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={badgeLabel}
        onPress={() => onPress(photoUri)}
        activeOpacity={0.85}
        style={cardStyle}
      >
        <Image source={{ uri: photoUri }} resizeMode="cover" style={styles.thumbImage} />
        <View
          style={[
            styles.cornerBadge,
            {
              backgroundColor: isProof ? colors.success : 'rgba(0, 0, 0, 0.55)',
            },
          ]}
        >
          <IconSymbol
            name={isProof ? 'checkmark.circle.fill' : 'photo.fill'}
            size={isProof ? 12 : 10}
            color="#ffffff"
          />
        </View>
      </TouchableOpacity>
    );
  }

  if (loading && !hasError) {
    return (
      <View
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={badgeLabel}
        style={[cardStyle, styles.centerState]}
      >
        <ActivityIndicator size="small" color={colors.accentSolid} />
      </View>
    );
  }

  return (
    <View
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={`${badgeLabel}: ${t('reminders.photoLoadError')}`}
      style={[cardStyle, styles.centerState]}
    >
      <IconSymbol name="photo.fill" size={Math.round(size * 0.4)} color={colors.textMuted} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    overflow: 'hidden',
    position: 'relative',
  },
  centerState: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbImage: {
    width: '100%',
    height: '100%',
  },
  cornerBadge: {
    position: 'absolute',
    bottom: 3,
    right: 3,
    width: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
