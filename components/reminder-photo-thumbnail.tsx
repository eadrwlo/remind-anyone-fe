import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { useAppTheme } from '@/context/ThemeContext';
import { fetchReminderPhotoAsync, getCachedReminderPhoto } from '@/services/reminderPhoto';
import { type ReminderPhotoKind } from '@/utils/reminderPhoto';

export interface ReminderPhotoThumbnailProps {
  reminderId: number;
  kind: ReminderPhotoKind;
  badgeLabel: string;
  testID?: string;
  onPress: (uri: string) => void;
}

/**
 * Lazy-loading rounded thumbnail for a reminder attachment or completion proof photo.
 */
export function ReminderPhotoThumbnail({
  reminderId,
  kind,
  badgeLabel,
  testID,
  onPress,
}: ReminderPhotoThumbnailProps): React.JSX.Element {
  const { t } = useTranslation();
  const { colors, radius, fonts } = useAppTheme();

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
      borderRadius: radius.input,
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
        activeOpacity={0.88}
        style={cardStyle}
      >
        <Image source={{ uri: photoUri }} resizeMode="cover" style={styles.thumbImage} />
        <View style={[styles.badge, { borderRadius: radius.pill }]}>
          <Text style={[styles.badgeText, { fontFamily: fonts.bodyBold }]} numberOfLines={1}>
            {badgeLabel}
          </Text>
        </View>
      </TouchableOpacity>
    );
  }

  if (loading && !hasError) {
    return (
      <View
        testID={testID ? `${testID}-loading` : undefined}
        style={[cardStyle, styles.centerState]}
      >
        <ActivityIndicator size="small" color={colors.accentSolid} />
      </View>
    );
  }

  return (
    <View
      testID={testID ? `${testID}-error` : undefined}
      style={[cardStyle, styles.errorRow]}
    >
      <IconSymbol name="photo.fill" size={16} color={colors.textMuted} />
      <ThemedText
        numberOfLines={1}
        style={[styles.errorText, { color: colors.textMuted, fontFamily: fonts.body }]}
      >
        {t('reminders.photoLoadError')}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    minWidth: 0,
    height: 112,
    borderWidth: 1,
    overflow: 'hidden',
    position: 'relative',
  },
  centerState: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 10,
  },
  errorText: {
    fontSize: 12,
    lineHeight: 16,
    flexShrink: 1,
  },
  thumbImage: {
    width: '100%',
    height: '100%',
  },
  badge: {
    position: 'absolute',
    left: 8,
    bottom: 8,
    backgroundColor: 'rgba(0, 0, 0, 0.66)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    maxWidth: '88%',
  },
  badgeText: {
    color: '#ffffff',
    fontSize: 11,
    lineHeight: 14,
  },
});
