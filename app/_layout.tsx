import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { useFonts } from 'expo-font';
import { Stack, useRouter, useSegments } from 'expo-router';
import * as Notifications from 'expo-notifications';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useMemo, useState } from 'react';
import { AppState, LogBox, Platform } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import 'react-native-reanimated';
import '../i18n';

import { ExactAlarmPromptModal } from '@/components/exact-alarm-prompt-modal';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { ThemePreferenceProvider, useAppTheme } from '@/context/ThemeContext';
// Top-level import ensures TaskManager.defineTask runs before React mounts on Android.
import { registerBackgroundNotificationTaskAsync } from '@/services/backgroundNotifications';
import {
  handleIncomingPushNotificationAsync,
  markExactAlarmPromptedAsync,
  openExactAlarmSettingsAsync,
  registerForPushNotificationsAsync,
  shouldPromptExactAlarmAsync,
  syncIncomingReminderNotificationsAsync,
} from '@/services/notifications';
import {
  emitRemindersRefresh,
  shouldRefreshRemindersForNotificationData,
} from '@/utils/reminderEvents';

// Handle auth redirects globally (needed for Web popup flows)
WebBrowser.maybeCompleteAuthSession();

// Prevent the splash screen from auto-hiding before asset loading is complete.
SplashScreen.preventAutoHideAsync();

if (process.env.EXPO_PUBLIC_E2E === 'true') {
  LogBox.ignoreAllLogs(true);
}

function RootLayoutNav() {
  const { colors, fonts, colorScheme } = useAppTheme();
  const { user, isLoading: isAuthLoading } = useAuth();
  const segments = useSegments();
  const router = useRouter();
  const [exactAlarmModalVisible, setExactAlarmModalVisible] = useState(false);

  const [loaded] = useFonts({
    ...MaterialIcons.font,
    ...(Platform.OS !== 'web'
      ? {
          'DMSans-Medium': require('../assets/fonts/DMSans-Medium.ttf'),
          'DMSans-Bold': require('../assets/fonts/DMSans-Bold.ttf'),
        }
      : {}),
  });

  const navTheme = useMemo(() => {
    const base = colorScheme === 'dark' ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        primary: colors.accent,
        background: colors.canvas,
        card: colors.panel,
        text: colors.text,
        border: colors.border,
        notification: colors.accentSolid,
      },
    };
  }, [colorScheme, colors]);

  useEffect(() => {
    if (loaded) {
      SplashScreen.hideAsync();
    }
  }, [loaded]);

  useEffect(() => {
    if (isAuthLoading || !loaded) return;

    const inAuthGroup = segments[0] === '(auth)';

    if (!user && !inAuthGroup) {
      router.replace('/(auth)/welcome');
    } else if (user && inAuthGroup) {
      router.replace('/(tabs)');
    }
  }, [user, segments, isAuthLoading, loaded]);

  useEffect(() => {
    if (!user) {
      setExactAlarmModalVisible(false);
      return;
    }

    let cancelled = false;
    void registerForPushNotificationsAsync().then(async () => {
      if (cancelled || Platform.OS !== 'android') return;
      if (await shouldPromptExactAlarmAsync()) {
        if (!cancelled) {
          setExactAlarmModalVisible(true);
        }
      }
    });

    const appStateSub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        emitRemindersRefresh();
        if (Platform.OS === 'android') {
          void syncIncomingReminderNotificationsAsync(user.id);
        }
      }
    });

    if (Platform.OS !== 'android') {
      return () => {
        cancelled = true;
        appStateSub.remove();
      };
    }

    void registerBackgroundNotificationTaskAsync();
    void syncIncomingReminderNotificationsAsync(user.id);

    const lastResponse = Notifications.getLastNotificationResponse();
    if (lastResponse) {
      void syncIncomingReminderNotificationsAsync(user.id);
    }

    const receivedSub = Notifications.addNotificationReceivedListener((notification) => {
      if (shouldRefreshRemindersForNotificationData(notification.request.content.data)) {
        emitRemindersRefresh();
      }
      void handleIncomingPushNotificationAsync(notification, user.id);
    });
    const responseSub = Notifications.addNotificationResponseReceivedListener(() => {
      void syncIncomingReminderNotificationsAsync(user.id);
    });

    return () => {
      cancelled = true;
      receivedSub.remove();
      responseSub.remove();
      appStateSub.remove();
    };
  }, [user]);

  if (isAuthLoading || !loaded) return null;

  const inAuthGroup = segments[0] === '(auth)';
  if (!user && !inAuthGroup) return null;

  return (
    <ThemeProvider value={navTheme}>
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
              backgroundColor: colors.canvas,
            },
            headerShadowVisible: false,
            headerTintColor: colors.text,
            headerTitleStyle: {
              fontFamily: fonts.display,
              fontWeight: '500',
              fontSize: 22,
            },
          }}
        />
        <Stack.Screen name="+not-found" />
      </Stack>
      <StatusBar style={colors.isDark ? 'light' : 'dark'} />
      <ExactAlarmPromptModal
        visible={exactAlarmModalVisible}
        onOpenSettings={() => {
          setExactAlarmModalVisible(false);
          void markExactAlarmPromptedAsync().then(() => openExactAlarmSettingsAsync());
        }}
        onDismiss={() => {
          setExactAlarmModalVisible(false);
          void markExactAlarmPromptedAsync();
        }}
      />
    </ThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ThemePreferenceProvider>
        <AuthProvider>
          <RootLayoutNav />
        </AuthProvider>
      </ThemePreferenceProvider>
    </SafeAreaProvider>
  );
}
