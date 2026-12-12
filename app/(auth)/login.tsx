import { GoogleSignin, isErrorWithCode, statusCodes } from '@react-native-google-signin/google-signin';
import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { AppButton } from '@/components/app-button';
import { GrayHalftoneAtmosphere } from '@/components/halftone-pattern';
import { ThemeToggle } from '@/components/theme-toggle';
import { Palette, getThemeColors } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useColorScheme } from '@/hooks/use-color-scheme';

export default function LoginScreen() {
  const { signIn, user, isLoading } = useAuth();
  const router = useRouter();
  const { t } = useTranslation();
  const colorScheme = useColorScheme();
  const theme = getThemeColors(colorScheme);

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
    <View style={[styles.container, { backgroundColor: theme.canvas }]}>
      <GrayHalftoneAtmosphere
        dotColor={theme.isDark ? 'rgba(248, 250, 252, 0.045)' : 'rgba(30, 109, 172, 0.055)'}
      />

      <View style={styles.topRightToggle}>
        <ThemeToggle compact />
      </View>

      <View
        style={[
          styles.card,
          { backgroundColor: theme.panel, borderColor: theme.border },
        ]}
      >
        <View
          style={[
            styles.logoContainer,
            { borderColor: theme.border },
          ]}
        >
          <Image source={require('@/assets/images/logo.png')} style={styles.logo} />
        </View>

        <Text style={[styles.title, { color: theme.text }]}>{t('login.title')}</Text>
        <Text style={[styles.subtitle, { color: theme.textMuted }]}>{t('login.subtitle')}</Text>

        <AppButton
          disabled={isLoading}
          title={isLoading ? t('login.signingIn') : t('login.signInGoogle')}
          onPress={handleGoogleSignIn}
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
          style={[styles.learnMore, { borderTopColor: theme.dottedBorder }]}
        >
          <Text style={[styles.learnMoreText, { color: theme.brand }]}>
            {t('login.learnMore')}
          </Text>
        </TouchableOpacity>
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
  },
  topRightToggle: {
    position: 'absolute',
    top: 20,
    right: 20,
    zIndex: 10,
  },
  card: {
    width: '100%',
    maxWidth: 440,
    borderRadius: Palette.radius.panel,
    borderWidth: 1,
    padding: 32,
    alignItems: 'center',
  },
  logoContainer: {
    width: 168,
    height: 168,
    borderRadius: 84,
    borderWidth: 2,
    backgroundColor: Palette.colors.paper,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
    marginBottom: 20,
  },
  logo: {
    width: 148,
    height: 148,
    resizeMode: 'contain',
  },
  title: {
    fontFamily: Palette.fonts.display,
    fontSize: 36,
    lineHeight: 38,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 8,
  },
  subtitle: {
    fontFamily: Palette.fonts.body,
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '500',
    textAlign: 'center',
    marginBottom: 28,
  },
  learnMore: {
    width: '100%',
    marginTop: 24,
    paddingTop: 16,
    borderTopWidth: 1.5,
    borderStyle: 'dotted',
    alignItems: 'center',
  },
  learnMoreText: {
    fontFamily: Palette.fonts.body,
    fontSize: 14,
    fontWeight: '500',
  },
});
