import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, RefreshControl, StyleSheet, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { StyleToggle, ThemeToggle } from '@/components/theme-toggle';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { UserAvatar } from '@/components/user-avatar';
import { type ThemeColors } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useAppTheme } from '@/context/ThemeContext';
import api from '@/services/api';
import {
  cancelReminderNotificationAsync,
  syncReminderNotificationsFromListAsync,
} from '@/services/notifications';
import { getUserDisplayName } from '@/utils/profilePicture';
import { onRemindersRefresh } from '@/utils/reminderEvents';

interface ReminderUserSummary {
  id: number;
  username: string;
  full_name?: string | null;
  picture?: string | null;
}

interface Reminder {
  id: number;
  title: string;
  description?: string;
  due_date: string;
  severity: 'Low' | 'Medium' | 'High';
  status: 'Created' | 'Completed';
  creator_id: number;
  recipient_id: number;
  creator?: ReminderUserSummary | null;
  recipient?: ReminderUserSummary | null;
}

const getSeverityBadgeStyle = (severity: string, colors: ThemeColors) => {
  switch (severity) {
    case 'High':
      return { bg: colors.danger, text: colors.paper };
    case 'Medium':
      return { bg: colors.warning, text: colors.warningText };
    case 'Low':
      return { bg: colors.success, text: colors.paper };
    default:
      return { bg: colors.accentSolid, text: colors.paper };
  }
};

export default function RemindersScreen() {
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'received' | 'sent'>('received');
  const { user } = useAuth();
  const userId = user?.id;
  const router = useRouter();
  const { colors, radius, fonts } = useAppTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  const fetchReminders = useCallback(async (options?: { silent?: boolean }) => {
    const silent = options?.silent ?? false;
    try {
      if (!silent) {
        setLoading(true);
      }
      const response = await api.get('/reminders/');
      setReminders(response.data);
      if (userId != null) {
        void syncReminderNotificationsFromListAsync(response.data, userId);
      }
    } catch (e) {
      console.error(e);
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  }, [userId]);

  useFocusEffect(
    useCallback(() => {
      void fetchReminders();
      const unsubscribe = onRemindersRefresh(() => {
        void fetchReminders({ silent: true });
      });
      return unsubscribe;
    }, [fetchReminders])
  );

  const filteredReminders = reminders.filter((r) => {
    if (activeTab === 'received') return r.recipient_id === user?.id;
    return r.creator_id === user?.id;
  });

  const markCompleted = async (id: number) => {
    try {
      await api.put(`/reminders/${id}`, { status: 'Completed' });
      await cancelReminderNotificationAsync(id);
      fetchReminders();
    } catch (e) {
      console.error(e);
    }
  };

  const deleteReminder = async (id: number) => {
    try {
      await api.delete(`/reminders/${id}`);
      await cancelReminderNotificationAsync(id);
      fetchReminders();
    } catch (e) {
      console.error(e);
    }
  };

  const renderItem = ({ item }: { item: Reminder }) => {
    const severityColors = getSeverityBadgeStyle(item.severity, colors);
    const severityLabel = t(`createReminder.severity${item.severity}`);
    const counterparty = activeTab === 'received' ? item.creator : item.recipient;
    const prefixLabel = activeTab === 'received' ? t('reminders.from') : t('reminders.to');
    const displayName = getUserDisplayName(counterparty, t('reminders.unknownUser'));

    return (
      <View
        testID={`reminder-card-${item.id}`}
        style={[
          styles.card,
          {
            backgroundColor: colors.panel,
            borderRadius: radius.panel,
            borderWidth: 1,
            borderColor: colors.border,
          },
        ]}
      >
        <View style={styles.cardTopRow}>
          <View
            style={[
              styles.severityTag,
              { backgroundColor: severityColors.bg, borderRadius: radius.tag },
            ]}
          >
            <ThemedText
              style={[
                styles.severityTagText,
                { color: severityColors.text, fontFamily: fonts.body },
              ]}
            >
              {severityLabel}
            </ThemedText>
          </View>
          {item.status === 'Completed' && (
            <IconSymbol
              name="checkmark.circle.fill"
              size={22}
              color={colors.success}
            />
          )}
        </View>

        <View style={styles.counterpartyRow}>
          <UserAvatar
            uri={counterparty?.picture}
            name={counterparty?.full_name}
            username={counterparty?.username}
            size={30}
            borderWidth={1}
            borderColor={colors.border}
          />
          <View style={styles.counterpartyTextWrap}>
            <ThemedText
              numberOfLines={1}
              ellipsizeMode="tail"
              style={[styles.counterpartyText, { color: colors.textMuted }]}
            >
              {prefixLabel}{' '}
              <ThemedText
                style={[
                  styles.counterpartyName,
                  { color: colors.text, fontFamily: fonts.bodyBold },
                ]}
              >
                {displayName}
              </ThemedText>
            </ThemedText>
          </View>
        </View>

        <ThemedText type="subtitle" style={styles.title}>
          {item.title}
        </ThemedText>

        {item.description ? (
          <ThemedText style={[styles.desc, { color: colors.textMuted }]}>
            {item.description}
          </ThemedText>
        ) : null}

        <ThemedText style={[styles.date, { color: colors.textMuted }]}>
          {t('reminders.due')}
          {new Date(item.due_date).toLocaleString()}
        </ThemedText>

        <View style={styles.actionsRow}>
          <View style={[styles.statusCircle, { backgroundColor: colors.surface }]}>
            <IconSymbol name="bell.fill" size={18} color={colors.accent} />
          </View>

          <View style={styles.actionButtons}>
            {activeTab === 'received' && item.status !== 'Completed' && (
              <TouchableOpacity
                testID={`reminder-complete-${item.id}`}
                accessibilityRole="button"
                accessibilityLabel={`Mark reminder ${item.id} completed`}
                onPress={() => markCompleted(item.id)}
                style={styles.actionBtn}
              >
                <IconSymbol name="checkmark.circle" size={26} color={colors.success} />
              </TouchableOpacity>
            )}

            {activeTab === 'received' && item.status === 'Completed' && (
              <TouchableOpacity
                testID={`reminder-archive-btn-${item.id}`}
                accessibilityRole="button"
                accessibilityLabel={t('reminders.archive')}
                onPress={() => deleteReminder(item.id)}
                activeOpacity={0.85}
                style={[
                  styles.archiveBtn,
                  {
                    backgroundColor: colors.surface,
                    borderWidth: 1,
                    borderColor: colors.border,
                    borderRadius: radius.pill,
                  },
                ]}
              >
                <IconSymbol name="archivebox" size={16} color={colors.textMuted} />
                <ThemedText
                  style={[
                    styles.archiveBtnText,
                    { color: colors.textMuted, fontFamily: fonts.body },
                  ]}
                >
                  {t('reminders.archive')}
                </ThemedText>
              </TouchableOpacity>
            )}

            {activeTab === 'sent' && (
              <TouchableOpacity
                testID={`reminder-delete-${item.id}`}
                accessibilityRole="button"
                accessibilityLabel={`Delete reminder ${item.id}`}
                onPress={() => deleteReminder(item.id)}
                style={styles.actionBtn}
              >
                <IconSymbol name="trash" size={26} color={colors.danger} />
              </TouchableOpacity>
            )}
          </View>
        </View>
      </View>
    );
  };

  return (
    <ThemedView style={[styles.container, { paddingTop: insets.top + 12 }]}>
      <View style={styles.inner}>
        <View style={styles.headerBlock}>
          <View style={styles.headerTitleRow}>
            <ThemedText type="title" style={styles.screenTitle}>
              {t('tabs.reminders')}
            </ThemedText>
            <View style={styles.headerControls}>
              <StyleToggle compact />
              <ThemeToggle compact />
            </View>
          </View>

          <View style={styles.tabs}>
            <TouchableOpacity
              testID="reminders-tab-incoming"
              style={[
                styles.tab,
                {
                  borderRadius: radius.pill,
                  borderWidth: 1,
                  borderColor: activeTab === 'received' ? colors.primaryBtnBg : colors.border,
                  backgroundColor: activeTab === 'received' ? colors.primaryBtnBg : colors.panel,
                },
              ]}
              onPress={() => setActiveTab('received')}
              activeOpacity={0.85}
            >
              <ThemedText
                style={[
                  styles.tabText,
                  {
                    fontFamily: fonts.body,
                    color: activeTab === 'received' ? colors.primaryBtnText : colors.text,
                  },
                ]}
              >
                {t('reminders.incoming')}
              </ThemedText>
            </TouchableOpacity>
            <TouchableOpacity
              testID="reminders-tab-outgoing"
              style={[
                styles.tab,
                {
                  borderRadius: radius.pill,
                  borderWidth: 1,
                  borderColor: activeTab === 'sent' ? colors.primaryBtnBg : colors.border,
                  backgroundColor: activeTab === 'sent' ? colors.primaryBtnBg : colors.panel,
                },
              ]}
              onPress={() => setActiveTab('sent')}
              activeOpacity={0.85}
            >
              <ThemedText
                style={[
                  styles.tabText,
                  {
                    fontFamily: fonts.body,
                    color: activeTab === 'sent' ? colors.primaryBtnText : colors.text,
                  },
                ]}
              >
                {t('reminders.outgoing')}
              </ThemedText>
            </TouchableOpacity>
          </View>
        </View>

        <FlatList
          testID="reminders-list"
          data={filteredReminders}
          renderItem={renderItem}
          keyExtractor={(item) => item.id.toString()}
          refreshControl={
            <RefreshControl refreshing={loading} onRefresh={() => void fetchReminders()} />
          }
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <View
              style={[
                styles.emptyCard,
                {
                  backgroundColor: colors.panel,
                  borderRadius: radius.panel,
                  borderWidth: 1,
                  borderColor: colors.border,
                },
              ]}
            >
              <ThemedText style={[styles.empty, { color: colors.textMuted }]}>
                {t('reminders.empty')}
              </ThemedText>
            </View>
          }
          extraData={activeTab}
        />

        <TouchableOpacity
          testID="reminders-fab-create"
          accessibilityRole="button"
          accessibilityLabel={t('createReminder.title')}
          style={[
            styles.fab,
            {
              backgroundColor: colors.accentSolid,
              borderRadius: radius.button === 32 ? 30 : 14,
            },
          ]}
          onPress={() => router.push('/reminders/create')}
          activeOpacity={0.85}
        >
          <IconSymbol name="plus" size={28} color={colors.paper} />
        </TouchableOpacity>
      </View>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  inner: {
    flex: 1,
    width: '100%',
    maxWidth: 820,
    alignSelf: 'center',
  },
  headerBlock: {
    paddingHorizontal: 20,
    marginBottom: 12,
    gap: 14,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  headerControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  screenTitle: {
    fontSize: 34,
    lineHeight: 38,
  },
  tabs: {
    flexDirection: 'row',
    gap: 10,
  },
  tab: {
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  tabText: {
    fontSize: 14,
    fontWeight: '500',
    letterSpacing: -0.2,
  },
  list: {
    padding: 20,
    paddingBottom: 96,
  },
  card: {
    padding: 22,
    marginBottom: 14,
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  counterpartyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 10,
  },
  counterpartyTextWrap: {
    flex: 1,
    minWidth: 0,
  },
  counterpartyText: {
    fontSize: 13,
    lineHeight: 18,
  },
  counterpartyName: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
  },
  severityTag: {
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  severityTagText: {
    fontSize: 11,
    lineHeight: 15,
    fontWeight: '600',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  title: {
    fontSize: 20,
    lineHeight: 25,
    marginBottom: 6,
  },
  desc: {
    marginBottom: 8,
    fontSize: 15,
    lineHeight: 21,
  },
  date: {
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 16,
  },
  actionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  statusCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionButtons: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  actionBtn: {
    padding: 6,
    marginLeft: 8,
  },
  archiveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginLeft: 8,
  },
  archiveBtnText: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '500',
  },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 24,
    width: 58,
    height: 58,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyCard: {
    padding: 36,
    marginTop: 12,
    alignItems: 'center',
  },
  empty: {
    textAlign: 'center',
  },
});
