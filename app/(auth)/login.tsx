import { GoogleSignin, isErrorWithCode, statusCodes } from '@react-native-google-signin/google-signin';
import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, ScrollView, StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppButton } from '@/components/app-button';
import { ExternalLink } from '@/components/external-link';
import { PlayWorldClouds } from '@/components/play-world';
import { StyleToggle, ThemeToggle } from '@/components/theme-toggle';
import { useAppTheme } from '@/context/ThemeContext';
import { useAuth } from '@/context/AuthContext';
import { getWebPageUrl } from '@/utils/legalLinks';

export default function LoginScreen() {
  const { signIn, user, isLoading } = useAuth();
  const router = useRouter();
  const { t, i18n } = useTranslation();
  const { colors, radius, fonts, typography } = useAppTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isNarrow = width < 380;

  useEffect(() => {
    GoogleSignin.configure({
      webClientId: process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID,
      offlineAccess: true,
    });
  }, []);

  useEffect(() => {
    if (user) {
      router.replace('/(tabs)');
    }
  }, [user]);

  const handleGoogleSignIn = async () => {
    try {
      await GoogleSignin.hasPlayServices();
      const userInfo = await GoogleSignin.signIn();
      console.log('Google Auth Response:', JSON.stringify(userInfo, null, 2));

      if (userInfo.data?.idToken) {
        signIn(userInfo.data.idToken);
      } else {
        console.error('No ID token found in response');
      }
    } catch (error) {
      if (isErrorWithCode(error)) {
        switch (error.code) {
          case statusCodes.SIGN_IN_CANCELLED:
            console.log('User cancelled the login flow');
            break;
          case statusCodes.IN_PROGRESS:
            console.log('Operation (e.g. sign in) is in progress already');
            break;
          case statusCodes.PLAY_SERVICES_NOT_AVAILABLE:
            console.log('Play services not available or outdated');
            break;
          default:
            console.error('Some other error happened:', error);
        }
      } else {
        console.error('An non-recoverable error happened:', error);
      }
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.heroStage }]}>
      <PlayWorldClouds cloudColor={colors.art.cloud} />

      <View style={[styles.topRightToggle, { top: insets.top + 12, right: 16 }]}>
        <StyleToggle compact />
        <ThemeToggle compact />
      </View>

      <ScrollView
        style={{ flex: 1, width: '100%' }}
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: 'center',
          alignItems: 'center',
          paddingTop: insets.top + 64,
          paddingBottom: insets.bottom + 24,
          paddingHorizontal: 20,
        }}
        showsVerticalScrollIndicator={false}
      >
        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.panel,
              borderRadius: radius.card,
              borderWidth: 1,
              borderColor: colors.border,
              paddingHorizontal: isNarrow ? 22 : 32,
              paddingVertical: isNarrow ? 26 : 34,
            },
          ]}
        >
        <View
          style={[
            styles.logoContainer,
            {
              backgroundColor: colors.paper,
              borderWidth: 1,
              borderColor: colors.border,
            },
          ]}
        >
          <Image source={require('@/assets/images/logo.png')} style={styles.logo} />
        </View>

        <View
          style={[
            styles.categoryTag,
            {
              backgroundColor: colors.accentSolid,
              borderRadius: radius.tag,
            },
          ]}
        >
          <Text
            style={[
              styles.categoryTagText,
              { color: colors.paper, fontFamily: fonts.bodyBold },
            ]}
          >
            REMIND ANYONE
          </Text>
        </View>

        <Text
          style={[
            styles.title,
            {
              color: colors.text,
              fontFamily: fonts.display,
              fontWeight: typography.displayWeight,
              letterSpacing: typography.letterSpacingDisplay,
              fontSize: isNarrow ? 26 : 32,
              lineHeight: isNarrow ? 31 : 38,
            },
          ]}
        >
          {t('login.title')}
        </Text>
        <Text
          style={[
            styles.subtitle,
            { color: colors.textMuted, fontFamily: fonts.body },
          ]}
        >
          {t('login.subtitle')}
        </Text>

        <AppButton
          testID="login-google"
          disabled={isLoading}
          title={isLoading ? t('login.signingIn') : t('login.signInGoogle')}
          onPress={handleGoogleSignIn}
          variant="primary"
        />

        {(__DEV__ || process.env.EXPO_PUBLIC_E2E === 'true') && (
          <AppButton
            testID="login-dev"
            title={t('login.devLogin')}
            onPress={() => signIn('test-token')}
            variant="secondary"
            style={{ marginTop: 12 }}
          />
        )}

        <TouchableOpacity
          onPress={() => router.replace({ pathname: '/(auth)/welcome', params: { tab: 'about' } })}
          style={styles.learnMore}
        >
          <Text
            style={[
              styles.learnMoreText,
              { color: colors.accent, fontFamily: fonts.body },
            ]}
          >
            {t('login.learnMore')}
          </Text>
        </TouchableOpacity>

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
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    overflow: 'hidden',
  },
  topRightToggle: {
    position: 'absolute',
    zIndex: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  card: {
    width: '100%',
    maxWidth: 440,
    padding: 36,
    alignItems: 'center',
  },
  logoContainer: {
    width: 156,
    height: 156,
    borderRadius: 78,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
    marginBottom: 16,
  },
  logo: {
    width: 138,
    height: 138,
    resizeMode: 'contain',
  },
  categoryTag: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginBottom: 12,
  },
  categoryTagText: {
    fontSize: 11,
    lineHeight: 15,
    fontWeight: '600',
    letterSpacing: 0.9,
    textTransform: 'uppercase',
  },
  title: {
    fontSize: 34,
    lineHeight: 38,
    textAlign: 'center',
    marginBottom: 10,
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '400',
    textAlign: 'center',
    marginBottom: 28,
  },
  learnMore: {
    marginTop: 22,
    paddingVertical: 6,
  },
  learnMoreText: {
    fontSize: 14,
    fontWeight: '500',
  },
  privacyLink: {
    marginTop: 8,
    paddingVertical: 4,
  },
  privacyLinkText: {
    fontSize: 13,
    fontWeight: '400',
    textDecorationLine: 'underline',
  },
});
