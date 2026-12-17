import { makeRedirectUri, ResponseType } from 'expo-auth-session';
import * as Google from 'expo-auth-session/providers/google';
import { useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { AppButton } from '@/components/app-button';
import { ExternalLink } from '@/components/external-link';
import { PlayWorldClouds } from '@/components/play-world';
import { StyleToggle, ThemeToggle } from '@/components/theme-toggle';
import { useAppTheme } from '@/context/ThemeContext';
import { useAuth } from '@/context/AuthContext';
import { getWebPageUrl } from '@/utils/legalLinks';

WebBrowser.maybeCompleteAuthSession();

export default function LoginScreen() {
  const { signIn, user, isLoading } = useAuth();
  const router = useRouter();
  const { t, i18n } = useTranslation();
  const { colors, radius, fonts, typography } = useAppTheme();

  const [request, response, promptAsync] = Google.useAuthRequest({
    clientId: process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID,
    scopes: ['profile', 'email', 'openid'],
    responseType: ResponseType.IdToken,
    redirectUri: makeRedirectUri({
      preferLocalhost: true,
    }),
  });

  useEffect(() => {
    if (request) {
      // Request loaded
    }
  }, [request]);

  useEffect(() => {
    if (response?.type === 'success') {
      console.log('Google Auth Response:', JSON.stringify(response, null, 2));
      const id_token = response.authentication?.idToken || response.params?.id_token;
      if (id_token) {
        signIn(id_token);
      } else {
        console.error('No ID token found in response');
      }
    } else if (response) {
      console.log('Google Auth Response (Not Success):', JSON.stringify(response, null, 2));
    }
  }, [response]);

  useEffect(() => {
    if (user) {
      router.replace('/(tabs)');
    }
  }, [user]);

  return (
    <View style={[styles.container, { backgroundColor: colors.heroStage }]}>
      <PlayWorldClouds cloudColor={colors.art.cloud} />

      <View style={styles.topRightToggle}>
        <StyleToggle compact />
        <ThemeToggle compact />
      </View>

      <View
        style={[
          styles.card,
          {
            backgroundColor: colors.panel,
            borderRadius: radius.card,
            borderWidth: 1,
            borderColor: colors.border,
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
          disabled={!request || isLoading}
          title={isLoading ? t('login.signingIn') : t('login.signInGoogle')}
          onPress={() => promptAsync()}
          variant="primary"
        />

        {__DEV__ && (
          <AppButton
            title={t('login.devLogin')}
            onPress={() => signIn('test-token')}
            variant="secondary"
            style={{ marginTop: 12 }}
          />
        )}

        <TouchableOpacity
          onPress={() => router.replace('/(auth)/welcome')}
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
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    overflow: 'hidden',
  },
  topRightToggle: {
    position: 'absolute',
    top: 20,
    right: 20,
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
