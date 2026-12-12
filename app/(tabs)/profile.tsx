import { useTranslation } from 'react-i18next';
import { Image, StyleSheet, Text, View } from 'react-native';

import { AppButton } from '@/components/app-button';
import { ThemeSegmentedControl } from '@/components/theme-toggle';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Palette, getThemeColors } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useColorScheme } from '@/hooks/use-color-scheme';

export default function ProfileScreen() {
  const { user, signOut } = useAuth();
  const { t } = useTranslation();
  const colorScheme = useColorScheme();
  const theme = getThemeColors(colorScheme);

  return (
    <ThemedView style={styles.container}>
      <View style={styles.inner}>
        <ThemedText type="title" style={styles.header}>
          {t('profile.title')}
        </ThemedText>

        {user && (
          <View
            style={[
              styles.userCard,
              {
                backgroundColor: theme.isDark ? Palette.colors.brandSoftDark : Palette.colors.brand,
                borderColor: theme.isDark ? theme.border : Palette.colors.brand,
              },
            ]}
          >
            {user.picture ? (
              <Image source={{ uri: user.picture }} style={styles.avatar} />
            ) : (
              <View style={styles.avatarPlaceholder}>
                <Text style={styles.avatarPlaceholderText}>
                  {(user.full_name || user.username || '?').charAt(0).toUpperCase()}
                </Text>
              </View>
            )}

            <Text style={styles.userName}>{user.full_name || t('profile.noName')}</Text>

            <View style={styles.usernameChip}>
              <Text style={styles.usernameChipText}>@{user.username}</Text>
            </View>

            <Text style={styles.userEmail}>{user.email}</Text>
          </View>
        )}

        <View
          style={[
            styles.themeCard,
            { backgroundColor: theme.panel, borderColor: theme.border },
          ]}
        >
          <ThemedText style={styles.themeLabel}>{t('theme.label')}</ThemedText>
          <ThemeSegmentedControl />
        </View>

        <View
          style={[
            styles.signOutCard,
            { backgroundColor: theme.panel, borderColor: theme.border },
          ]}
        >
          <AppButton title={t('profile.signOut')} onPress={signOut} variant="accent" />
        </View>
      </View>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 52,
  },
  inner: {
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
  },
  header: {
    fontSize: 40,
    lineHeight: 42,
    marginBottom: 20,
  },
  userCard: {
    borderRadius: Palette.radius.panel,
    borderWidth: 1,
    padding: 32,
    alignItems: 'center',
    marginBottom: 16,
  },
  avatar: {
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: 3,
    borderColor: Palette.colors.paper,
    marginBottom: 16,
    backgroundColor: Palette.colors.panel,
  },
  avatarPlaceholder: {
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: 3,
    borderColor: Palette.colors.paper,
    backgroundColor: Palette.colors.brandDeep,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  avatarPlaceholderText: {
    fontFamily: Palette.fonts.display,
    fontSize: 40,
    fontWeight: '800',
    color: Palette.colors.paper,
  },
  userName: {
    fontFamily: Palette.fonts.display,
    fontSize: 32,
    lineHeight: 34,
    fontWeight: '800',
    color: Palette.colors.paper,
    marginBottom: 10,
    textAlign: 'center',
  },
  usernameChip: {
    backgroundColor: Palette.colors.accentSoft,
    borderRadius: Palette.radius.utility,
    paddingHorizontal: 14,
    paddingVertical: 5,
    marginBottom: 10,
  },
  usernameChipText: {
    fontFamily: Palette.fonts.body,
    fontSize: 14,
    fontWeight: '500',
    color: Palette.colors.ink,
  },
  userEmail: {
    fontFamily: Palette.fonts.body,
    fontSize: 15,
    fontWeight: '500',
    color: Palette.colors.paper,
    opacity: 0.9,
  },
  themeCard: {
    borderRadius: Palette.radius.card,
    borderWidth: 1,
    padding: 20,
    marginBottom: 16,
    gap: 12,
  },
  themeLabel: {
    fontFamily: Palette.fonts.bodyBold,
    fontWeight: '700',
    fontSize: 15,
  },
  signOutCard: {
    width: '100%',
    borderRadius: Palette.radius.card,
    borderWidth: 1,
    padding: 20,
  },
});
