import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  Alert,
  AppState,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AccountLimitsCard } from '@/components/account-limits-card';
import { AppButton } from '@/components/app-button';
import { ExternalLink } from '@/components/external-link';
import { PriorityLevelsCard } from '@/components/priority-levels-card';
import { ProfilePhotoSheet } from '@/components/profile-photo-sheet';
import { StyleSegmentedControl, ThemeSegmentedControl } from '@/components/theme-toggle';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { UserAvatar } from '@/components/user-avatar';
import { useAuth } from '@/context/AuthContext';
import { useAppTheme } from '@/context/ThemeContext';
import api from '@/services/api';
import {
  pickAndPrepareProfilePictureAsync,
  removeProfilePictureAsync,
  uploadProfilePictureAsync,
  type ProfilePictureSource,
} from '@/services/profilePicture';
import {
  canScheduleExactAlarmsAsync,
  openExactAlarmSettingsAsync,
} from '@/services/notifications';
import { getWebPageUrl } from '@/utils/legalLinks';
import { parseFriendshipLimits, type FriendshipLimits } from '@/utils/friendLimits';

export default function ProfileScreen() {
  const { user, signOut, updateUserPicture } = useAuth();
  const { t, i18n } = useTranslation();
  const { colors, radius, fonts, typography } = useAppTheme();
  const insets = useSafeAreaInsets();

  const [sheetVisible, setSheetVisible] = useState(false);
  const [busyMode, setBusyMode] = useState<'uploading' | 'removing' | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [exactAlarmEnabled, setExactAlarmEnabled] = useState<boolean | null>(null);
  const [limits, setLimits] = useState<FriendshipLimits | null>(null);
  const [limitsLoading, setLimitsLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      const loadLimits = async () => {
        try {
          const response = await api.get<unknown>('/friends/limits');
          const parsed = parseFriendshipLimits(response.data);
          if (active && parsed) {
            setLimits(parsed);
          }
        } catch {
          // Keep the Profile screen functional if fetching limits fails.
        } finally {
          if (active) {
            setLimitsLoading(false);
          }
        }
      };

      void loadLimits();

      return () => {
        active = false;
      };
    }, []),
  );

  useEffect(() => {
    if (Platform.OS !== 'android') {
      return;
    }

    let active = true;
    const refresh = async () => {
      try {
        const enabled = await canScheduleExactAlarmsAsync();
        if (active) {
          setExactAlarmEnabled(enabled);
        }
      } catch {
        // Keep the existing badge state if querying exact alarm permission fails.
      }
    };

    void refresh();

    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        void refresh();
      }
    });

    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  const handlePick = async (source: ProfilePictureSource) => {
    if (busyMode !== null) {
      return;
    }

    setSheetVisible(false);
    setErrorMessage(null);

    const pickResult = await pickAndPrepareProfilePictureAsync(source);
    if (pickResult.status === 'cancelled') {
      return;
    }

    if (pickResult.status === 'permission_denied') {
      const msg = t(
        pickResult.source === 'camera'
          ? 'profile.cameraPermissionDenied'
          : 'profile.galleryPermissionDenied',
      );
      setErrorMessage(msg);
      if (Platform.OS !== 'web') {
        Alert.alert(t('profile.permissionDeniedTitle'), msg);
      }
      return;
    }

    if (pickResult.status === 'too_large') {
      setErrorMessage(t('profile.tooLargeError'));
      return;
    }

    if (pickResult.status === 'error') {
      setErrorMessage(t('profile.uploadError'));
      return;
    }

    setBusyMode('uploading');
    try {
      const updatedUser = await uploadProfilePictureAsync(pickResult.dataUri);
      updateUserPicture(updatedUser.picture ?? null);
    } catch {
      setErrorMessage(t('profile.uploadError'));
    } finally {
      setBusyMode(null);
    }
  };

  const handleRemove = async () => {
    if (busyMode !== null) {
      return;
    }

    setSheetVisible(false);
    setErrorMessage(null);
    setBusyMode('removing');

    try {
      const updatedUser = await removeProfilePictureAsync();
      updateUserPicture(updatedUser.picture ?? null);
    } catch {
      setErrorMessage(t('profile.removeError'));
    } finally {
      setBusyMode(null);
    }
  };

  return (
    <ThemedView style={[styles.container, { paddingTop: insets.top + 12 }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 24 }}
      >
        <View style={styles.inner}>
        <ThemedText type="title" style={styles.header}>
          {t('profile.title')}
        </ThemedText>

        {user && (
          <View
            style={[
              styles.userCard,
              {
                backgroundColor: colors.heroStage,
                borderRadius: radius.card,
                borderWidth: 1,
                borderColor: colors.border,
              },
            ]}
          >
            <TouchableOpacity
              testID="profile-avatar-button"
              accessibilityRole="button"
              accessibilityLabel={t('profile.changePhoto')}
              activeOpacity={0.85}
              disabled={busyMode !== null}
              onPress={() => {
                setErrorMessage(null);
                setSheetVisible(true);
              }}
              style={[
                styles.avatarButton,
                busyMode !== null && styles.avatarButtonBusy,
              ]}
            >
              <UserAvatar
                uri={user.picture}
                name={user.full_name}
                username={user.username}
                size={96}
                borderWidth={3}
                borderColor={colors.panel}
                imageTestID="profile-avatar-image"
                placeholderTestID="profile-avatar-placeholder"
              />

              {busyMode !== null && (
                <View style={styles.avatarLoadingOverlay}>
                  <ActivityIndicator color={colors.paper} />
                </View>
              )}

              <View
                testID="profile-avatar-edit-badge"
                style={[
                  styles.editBadge,
                  {
                    backgroundColor: colors.accentSolid,
                    borderColor: colors.heroStage,
                  },
                ]}
              >
                <IconSymbol name="pencil" size={15} color={colors.paper} />
              </View>
            </TouchableOpacity>

            {busyMode !== null && (
              <Text
                style={[
                  styles.statusText,
                  { color: colors.heroStageMuted, fontFamily: fonts.body },
                ]}
              >
                {t(busyMode === 'uploading' ? 'profile.uploading' : 'profile.removing')}
              </Text>
            )}

            <Text
              style={[
                styles.userName,
                {
                  color: colors.heroStageText,
                  fontFamily: fonts.display,
                  fontWeight: typography.displayWeight,
                },
              ]}
            >
              {user.full_name || t('profile.noName')}
            </Text>

            <View
              style={[
                styles.usernameTag,
                { backgroundColor: colors.accentSolid, borderRadius: radius.tag },
              ]}
            >
              <Text
                style={[
                  styles.usernameTagText,
                  { color: colors.paper, fontFamily: fonts.body },
                ]}
              >
                @{user.username}
              </Text>
            </View>

            <Text
              style={[
                styles.userEmail,
                { color: colors.heroStageMuted, fontFamily: fonts.body },
              ]}
            >
              {user.email}
            </Text>

            {errorMessage && (
              <Text
                testID="profile-photo-error"
                style={[
                  styles.errorText,
                  { color: colors.danger, fontFamily: fonts.body },
                ]}
              >
                {errorMessage}
              </Text>
            )}
          </View>
        )}

        <View
          style={[
            styles.themeCard,
            {
              backgroundColor: colors.panel,
              borderRadius: radius.panel,
              borderWidth: 1,
              borderColor: colors.border,
            },
          ]}
        >
          <ThemedText style={[styles.themeLabel, { fontFamily: fonts.bodyBold }]}>
            {t('style.label')}
          </ThemedText>
          <StyleSegmentedControl />

          <ThemedText style={[styles.themeLabel, { fontFamily: fonts.bodyBold, marginTop: 4 }]}>
            {t('theme.label')}
          </ThemedText>
          <ThemeSegmentedControl />
        </View>

        <AccountLimitsCard limits={limits} loading={limitsLoading} />

        <PriorityLevelsCard />

        {Platform.OS === 'android' && (
          <View
            testID="profile-exact-alarm-card"
            style={[
              styles.exactAlarmCard,
              {
                backgroundColor: colors.panel,
                borderRadius: radius.panel,
                borderWidth: 1,
                borderColor: colors.border,
              },
            ]}
          >
            <View style={styles.exactAlarmHeader}>
              <ThemedText style={[styles.themeLabel, { fontFamily: fonts.bodyBold }]}>
                {t('profile.exactAlarmTitle')}
              </ThemedText>
              {exactAlarmEnabled !== null && (
                <View
                  testID="profile-exact-alarm-status"
                  style={[
                    styles.exactAlarmBadge,
                    {
                      backgroundColor: exactAlarmEnabled ? colors.success : colors.warning,
                      borderRadius: radius.tag,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.exactAlarmBadgeText,
                      {
                        color: exactAlarmEnabled ? colors.paper : colors.warningText,
                        fontFamily: fonts.bodyBold,
                      },
                    ]}
                  >
                    {t(exactAlarmEnabled ? 'profile.exactAlarmEnabled' : 'profile.exactAlarmDisabled')}
                  </Text>
                </View>
              )}
            </View>
            <Text
              style={[
                styles.exactAlarmDescription,
                { color: colors.textMuted, fontFamily: fonts.body },
              ]}
            >
              {t('profile.exactAlarmDescription')}
            </Text>
            <AppButton
              testID="profile-exact-alarm-settings"
              title={t('profile.exactAlarmAction')}
              onPress={() => {
                void openExactAlarmSettingsAsync();
              }}
              variant="primary"
            />
          </View>
        )}

        <View
          style={[
            styles.signOutCard,
            {
              backgroundColor: colors.panel,
              borderRadius: radius.panel,
              borderWidth: 1,
              borderColor: colors.border,
            },
          ]}
        >
          <AppButton
            testID="profile-sign-out"
            title={t('profile.signOut')}
            onPress={signOut}
            variant="secondary"
          />
        </View>

        <View style={styles.legalFooter}>
          <ExternalLink href={getWebPageUrl('/privacy', i18n.language)} style={styles.privacyLink}>
            <Text
              style={[
                styles.privacyLinkText,
                { color: colors.textMuted, fontFamily: fonts.body },
              ]}
            >
              {t('legal.privacyPolicy')}
            </Text>
          </ExternalLink>
        </View>
        </View>
      </ScrollView>

      {user && (
        <ProfilePhotoSheet
          visible={sheetVisible}
          hasPicture={Boolean(user.picture && user.picture.trim().length > 0)}
          disabled={busyMode !== null}
          onSelectGallery={() => {
            void handlePick('gallery');
          }}
          onSelectCamera={() => {
            void handlePick('camera');
          }}
          onRemovePhoto={() => {
            void handleRemove();
          }}
          onClose={() => {
            if (busyMode === null) {
              setSheetVisible(false);
            }
          }}
        />
      )}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 20,
  },
  inner: {
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
  },
  header: {
    fontSize: 34,
    lineHeight: 38,
    marginBottom: 20,
  },
  userCard: {
    padding: 32,
    alignItems: 'center',
    marginBottom: 16,
  },
  avatarButton: {
    width: 96,
    height: 96,
    borderRadius: 48,
    position: 'relative',
    marginBottom: 16,
  },
  avatarButtonBusy: {
    marginBottom: 8,
  },
  avatarLoadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 48,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  editBadge: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  statusText: {
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 10,
    textAlign: 'center',
  },
  userName: {
    fontSize: 28,
    lineHeight: 32,
    marginBottom: 10,
    textAlign: 'center',
  },
  usernameTag: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    marginBottom: 10,
  },
  usernameTagText: {
    fontSize: 13,
    fontWeight: '500',
  },
  userEmail: {
    fontSize: 15,
    fontWeight: '400',
  },
  errorText: {
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
    marginTop: 12,
  },
  themeCard: {
    padding: 20,
    marginBottom: 16,
    gap: 12,
  },
  exactAlarmCard: {
    padding: 20,
    marginBottom: 16,
    gap: 10,
  },
  exactAlarmHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  exactAlarmBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  exactAlarmBadgeText: {
    fontSize: 12,
    lineHeight: 16,
  },
  exactAlarmDescription: {
    fontSize: 14,
    lineHeight: 20,
  },
  themeLabel: {
    fontWeight: '600',
    fontSize: 15,
  },
  signOutCard: {
    width: '100%',
    padding: 20,
  },
  legalFooter: {
    marginTop: 16,
    alignItems: 'center',
  },
  privacyLink: {
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  privacyLinkText: {
    fontSize: 14,
    fontWeight: '500',
    textDecorationLine: 'underline',
  },
});
