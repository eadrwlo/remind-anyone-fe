import { useTranslation } from 'react-i18next';
import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppButton } from '@/components/app-button';
import { ExternalLink } from '@/components/external-link';
import { StyleSegmentedControl, ThemeSegmentedControl } from '@/components/theme-toggle';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useAuth } from '@/context/AuthContext';
import { useAppTheme } from '@/context/ThemeContext';
import { getWebPageUrl } from '@/utils/legalLinks';

export default function ProfileScreen() {
  const { user, signOut } = useAuth();
  const { t, i18n } = useTranslation();
  const { colors, radius, fonts, typography } = useAppTheme();
  const insets = useSafeAreaInsets();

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
            {user.picture ? (
              <Image
                source={{ uri: user.picture }}
                style={[styles.avatar, { borderColor: colors.panel, backgroundColor: colors.panel }]}
              />
            ) : (
              <View
                style={[
                  styles.avatarPlaceholder,
                  { borderColor: colors.panel, backgroundColor: colors.accentSolid },
                ]}
              >
                <Text
                  style={[
                    styles.avatarPlaceholderText,
                    { color: colors.paper, fontFamily: fonts.display },
                  ]}
                >
                  {(user.full_name || user.username || '?').charAt(0).toUpperCase()}
                </Text>
              </View>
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
          <AppButton title={t('profile.signOut')} onPress={signOut} variant="secondary" />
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
  avatar: {
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: 3,
    marginBottom: 16,
  },
  avatarPlaceholder: {
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: 3,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  avatarPlaceholderText: {
    fontSize: 38,
    fontWeight: '600',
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
  themeCard: {
    padding: 20,
    marginBottom: 16,
    gap: 12,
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
