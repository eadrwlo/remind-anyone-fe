import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, RefreshControl, StyleSheet, TouchableOpacity, View } from 'react-native';

import { ThemeToggle } from '@/components/theme-toggle';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { Palette, getThemeColors } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useColorScheme } from '@/hooks/use-color-scheme';
import api from '@/services/api';

interface Reminder {
  id: number;
  title: string;
  description?: string;
  due_date: string;
  severity: 'Low' | 'Medium' | 'High';
  status: 'Created' | 'Completed';
  creator_id: number;
  recipient_id: number;
}

const getSeverityBadgeStyle = (
  severity: string,
  theme: ReturnType<typeof getThemeColors>
) => {
  switch (severity) {
    case 'High':
      return { bg: Palette.colors.accent, text: Palette.colors.paper };
    case 'Medium':
      return { bg: theme.amberBg, text: theme.amberText };
    case 'Low':
      return { bg: theme.brandSoft, text: theme.brandDeep };
    default:
      return { bg: theme.surface, text: theme.text };
  }
};

export default function RemindersScreen() {
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'received' | 'sent'>('received');
  const { user } = useAuth();
  const router = useRouter();
  const colorScheme = useColorScheme();
  const theme = getThemeColors(colorScheme);
  const { t } = useTranslation();

  const fetchReminders = async () => {
    try {
      setLoading(true);
      const response = await api.get('/reminders/');
      setReminders(response.data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReminders();
  }, []);

  const filteredReminders = reminders.filter((r) => {
    if (activeTab === 'received') return r.recipient_id === user?.id;
    return r.creator_id === user?.id;
  });

  const markCompleted = async (id: number) => {
    try {
      await api.put(`/reminders/${id}`, { status: 'Completed' });
      fetchReminders();
    } catch (e) {
      console.error(e);
    }
  };

  const deleteReminder = async (id: number) => {
    try {
      await api.delete(`/reminders/${id}`);
      fetchReminders();
    } catch (e) {
      console.error(e);
    }
  };

  const renderItem = ({ item }: { item: Reminder }) => {
    const severityColors = getSeverityBadgeStyle(item.severity, theme);
    const severityLabel = t(`createReminder.severity${item.severity}`);

    return (
      <View
        style={[
          styles.card,
          { backgroundColor: theme.panel, borderColor: theme.border },
        ]}
      >
        <View style={styles.cardTopRow}>
          <View style={[styles.severityPill, { backgroundColor: severityColors.bg }]}>
            <ThemedText style={[styles.severityPillText, { color: severityColors.text }]}>
              {severityLabel}
            </ThemedText>
          </View>
          {item.status === 'Completed' && (
            <IconSymbol
              name="checkmark.circle.fill"
              size={20}
              color={Palette.colors.success}
            />
          )}
        </View>

        <ThemedText type="subtitle" style={styles.title}>
          {item.title}
        </ThemedText>

        {item.description ? (
          <ThemedText style={[styles.desc, { color: theme.textMuted }]}>
            {item.description}
          </ThemedText>
        ) : null}

        <ThemedText style={[styles.date, { color: theme.textMuted }]}>
          {t('reminders.due')}
          {new Date(item.due_date).toLocaleString()}
        </ThemedText>

        <View style={[styles.actionsRow, { borderTopColor: theme.dottedBorder }]}>
          <View style={[styles.statusBadge, { backgroundColor: theme.brandSoft }]}>
            <IconSymbol name="bell.fill" size={16} color={theme.brand} />
          </View>

          <View style={styles.actionButtons}>
            {activeTab === 'received' && item.status !== 'Completed' && (
              <TouchableOpacity onPress={() => markCompleted(item.id)} style={styles.actionBtn}>
                <IconSymbol name="checkmark.circle" size={24} color={Palette.colors.success} />
              </TouchableOpacity>
            )}

            {activeTab === 'sent' && (
              <TouchableOpacity onPress={() => deleteReminder(item.id)} style={styles.actionBtn}>
                <IconSymbol name="trash" size={24} color={Palette.colors.accent} />
              </TouchableOpacity>
            )}
          </View>
        </View>
      </View>
    );
  };

  return (
    <ThemedView style={styles.container}>
      <View style={styles.inner}>
        <View style={styles.headerBlock}>
          <View style={styles.headerTitleRow}>
            <ThemedText type="title" style={styles.screenTitle}>
              {t('tabs.reminders')}
            </ThemedText>
            <ThemeToggle compact />
          </View>

          <View style={styles.tabs}>
            <TouchableOpacity
              style={[
                styles.tab,
                activeTab === 'received'
                  ? styles.activeTab
                  : [styles.inactiveTab, { borderColor: theme.dottedBorder }],
              ]}
              onPress={() => setActiveTab('received')}
              activeOpacity={0.8}
            >
              <ThemedText
                style={[
                  styles.tabText,
                  activeTab === 'received' ? styles.activeTabText : undefined,
                ]}
              >
                {t('reminders.incoming')}
              </ThemedText>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.tab,
                activeTab === 'sent'
                  ? styles.activeTab
                  : [styles.inactiveTab, { borderColor: theme.dottedBorder }],
              ]}
              onPress={() => setActiveTab('sent')}
              activeOpacity={0.8}
            >
              <ThemedText
                style={[
                  styles.tabText,
                  activeTab === 'sent' ? styles.activeTabText : undefined,
                ]}
              >
                {t('reminders.outgoing')}
              </ThemedText>
            </TouchableOpacity>
          </View>
        </View>

        <FlatList
          data={filteredReminders}
          renderItem={renderItem}
          keyExtractor={(item) => item.id.toString()}
          refreshControl={<RefreshControl refreshing={loading} onRefresh={fetchReminders} />}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <View
              style={[
                styles.emptyCard,
                { backgroundColor: theme.panel, borderColor: theme.border },
              ]}
            >
              <View style={[styles.emptyInner, { borderColor: theme.dottedBorder }]}>
                <ThemedText style={[styles.empty, { color: theme.textMuted }]}>
                  {t('reminders.empty')}
                </ThemedText>
              </View>
            </View>
          }
          extraData={activeTab}
        />

        <TouchableOpacity
          style={styles.fab}
          onPress={() => router.push('/reminders/create')}
          activeOpacity={0.85}
        >
          <IconSymbol name="plus" size={28} color={Palette.colors.paper} />
        </TouchableOpacity>
      </View>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingTop: 52,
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
  },
  screenTitle: {
    fontSize: 40,
    lineHeight: 42,
  },
  tabs: {
    flexDirection: 'row',
    gap: 10,
  },
  tab: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: Palette.radius.pill,
  },
  activeTab: {
    backgroundColor: Palette.colors.brand,
  },
  inactiveTab: {
    backgroundColor: 'transparent',
    borderWidth: 1.5,
    borderStyle: 'dotted',
  },
  tabText: {
    fontFamily: Palette.fonts.body,
    fontSize: 15,
    fontWeight: '500',
  },
  activeTabText: {
    color: Palette.colors.paper,
  },
  list: {
    padding: 20,
    paddingBottom: 96,
  },
  card: {
    borderRadius: 24,
    borderWidth: 1,
    padding: 20,
    marginBottom: 14,
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  severityPill: {
    borderRadius: Palette.radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  severityPillText: {
    fontFamily: Palette.fonts.body,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '500',
  },
  title: {
    fontSize: 26,
    lineHeight: 28,
    marginBottom: 6,
  },
  desc: {
    marginBottom: 8,
    fontSize: 15,
    lineHeight: 22,
  },
  date: {
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 14,
  },
  actionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 12,
    borderTopWidth: 1.5,
    borderStyle: 'dotted',
  },
  statusBadge: {
    width: 34,
    height: 34,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionButtons: {
    flexDirection: 'row',
  },
  actionBtn: {
    padding: 6,
    marginLeft: 8,
  },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 24,
    width: 58,
    height: 58,
    borderRadius: Palette.radius.pill,
    backgroundColor: Palette.colors.accent,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyCard: {
    borderRadius: Palette.radius.card,
    borderWidth: 1,
    padding: 16,
    marginTop: 12,
  },
  emptyInner: {
    borderWidth: 1.5,
    borderStyle: 'dotted',
    borderRadius: Palette.radius.utility,
    padding: 32,
    alignItems: 'center',
  },
  empty: {
    textAlign: 'center',
  },
});
