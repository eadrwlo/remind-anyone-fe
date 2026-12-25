import { Tabs } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { HapticTab } from '@/components/haptic-tab';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { useAuth } from '@/context/AuthContext';
import { useAppTheme } from '@/context/ThemeContext';
import api from '@/services/api';
import {
  emitPendingInviteCount,
  getFriendTabBadge,
  getPendingInviteCount,
  onPendingInviteCount,
} from '@/utils/friendEvents';

export default function TabLayout() {
  const { colors, fonts } = useAppTheme();
  const { t } = useTranslation();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, 8);
  const [pendingInviteCount, setPendingInviteCount] = useState<number>(() =>
    getPendingInviteCount()
  );

  useEffect(() => {
    return onPendingInviteCount(setPendingInviteCount);
  }, []);

  useEffect(() => {
    if (!user?.id) {
      emitPendingInviteCount(0);
      return;
    }

    let active = true;
    api
      .get<{ incoming?: unknown[] }>('/friends/invitations')
      .then((res) => {
        if (!active) return;
        emitPendingInviteCount(res.data?.incoming?.length ?? 0);
      })
      .catch(() => {
        // Ignore badge preload errors silently
      });

    return () => {
      active = false;
    };
  }, [user?.id]);

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textMuted,
        headerShown: false,
        tabBarButton: HapticTab,
        tabBarStyle: {
          backgroundColor: colors.panel,
          borderTopWidth: 1,
          borderTopColor: colors.border,
          elevation: 0,
          shadowOpacity: 0,
          height: 58 + bottomInset,
          paddingBottom: bottomInset,
          paddingTop: 6,
        },
        tabBarLabelStyle: {
          fontFamily: fonts.body,
          fontSize: 12,
          fontWeight: '500',
          letterSpacing: -0.2,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t('tabs.reminders'),
          tabBarButtonTestID: 'tab-reminders',
          tabBarIcon: ({ color }) => <IconSymbol size={26} name="list.bullet" color={color} />,
        }}
      />
      <Tabs.Screen
        name="friends"
        options={{
          title: t('tabs.friends'),
          tabBarButtonTestID: 'tab-friends',
          tabBarBadge: getFriendTabBadge(pendingInviteCount),
          tabBarBadgeStyle: {
            backgroundColor: colors.accentSolid,
            color: colors.paper,
            fontSize: 11,
          },
          tabBarIcon: ({ color }) => <IconSymbol size={26} name="person.2.fill" color={color} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: t('tabs.profile'),
          tabBarButtonTestID: 'tab-profile',
          tabBarIcon: ({ color }) => <IconSymbol size={26} name="person.circle.fill" color={color} />,
        }}
      />
      <Tabs.Screen
        name="explore"
        options={{
          href: null,
        }}
      />
    </Tabs>
  );
}
