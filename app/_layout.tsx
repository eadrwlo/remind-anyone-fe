import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { useFonts } from 'expo-font';
import { Stack, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as WebBrowser from 'expo-web-browser';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import 'react-native-reanimated';
import '../i18n';

import { Palette } from '@/constants/theme';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { ThemePreferenceProvider } from '@/context/ThemeContext';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { registerForPushNotificationsAsync } from '@/services/notifications';

const AppLightTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: Palette.colors.brand,
    background: Palette.colors.canvas,
    card: Palette.colors.panel,
    text: Palette.colors.ink,
    border: Palette.colors.border,
    notification: Palette.colors.accent,
  },
};

const AppDarkTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: Palette.colors.brandBright,
    background: Palette.colors.canvasDark,
    card: Palette.colors.panelDark,
    text: Palette.colors.textDark,
    border: Palette.colors.borderDark,
    notification: Palette.colors.accent,
  },
};

// Handle auth redirects globally (needed for Web popup flows)
WebBrowser.maybeCompleteAuthSession();

// Prevent the splash screen from auto-hiding before asset loading is complete.
SplashScreen.preventAutoHideAsync();

function RootLayoutNav() {
  const colorScheme = useColorScheme();
  const { user, isLoading: isAuthLoading } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  const [loaded] = useFonts({
    ...MaterialIcons.font,
    ...(Platform.OS !== 'web'
      ? {
          'BarlowCondensed-ExtraBold': require('../assets/fonts/BarlowCondensed-ExtraBold.ttf'),
          'DMSans-Medium': require('../assets/fonts/DMSans-Medium.ttf'),
          'DMSans-Bold': require('../assets/fonts/DMSans-Bold.ttf'),
        }
      : {}),
  });

  useEffect(() => {
    if (loaded) {
      SplashScreen.hideAsync();
    }
  }, [loaded]);

  useEffect(() => {
    if (isAuthLoading || !loaded) return;

    const inAuthGroup = segments[0] === '(auth)';

    if (!user && !inAuthGroup) {
      // Redirect to the sign-in page.
      router.replace('/(auth)/welcome');
    } else if (user && inAuthGroup) {
      // Redirect away from the sign-in page.
      router.replace('/(tabs)');
    }
  }, [user, segments, isAuthLoading, loaded]);

  useEffect(() => {
    if (user) {
      registerForPushNotificationsAsync().then((token) => !!token);
    }
  }, [user]);

  if (isAuthLoading || !loaded) return null;

  const inAuthGroup = segments[0] === '(auth)';
  if (!user && !inAuthGroup) return null;

  const isDark = colorScheme === 'dark';

  return (
    <ThemeProvider value={isDark ? AppDarkTheme : AppLightTheme}>
      <Stack>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="(auth)/welcome" options={{ headerShown: false }} />
        <Stack.Screen name="(auth)/login" options={{ headerShown: false }} />
        <Stack.Screen
          name="reminders/create"
          options={{
            presentation: 'modal',
            title: 'New Reminder',
            headerStyle: {
              backgroundColor: isDark ? Palette.colors.canvasDark : Palette.colors.canvas,
            },
            headerShadowVisible: false,
            headerTintColor: isDark ? Palette.colors.textDark : Palette.colors.ink,
            headerTitleStyle: {
              fontFamily: Palette.fonts.display,
              fontWeight: '800',
              fontSize: 24,
            },
          }}
        />
        <Stack.Screen name="+not-found" />
      </Stack>
      <StatusBar style={isDark ? 'light' : 'dark'} />
    </ThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <ThemePreferenceProvider>
      <AuthProvider>
        <RootLayoutNav />
      </AuthProvider>
    </ThemePreferenceProvider>
  );
}
