import * as Haptics from 'expo-haptics';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Platform,
  RefreshControl,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ReminderPhotoThumbnail } from '@/components/reminder-photo-thumbnail';
import { ReminderPhotoViewerModal } from '@/components/reminder-photo-viewer-modal';
import { SegmentedSwipeToggle } from '@/components/segmented-swipe-toggle';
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
import {
  pickAndPrepareReminderPhotoAsync,
  seedReminderPhotoCache,
  type ReminderPhotoSource,
} from '@/services/reminderPhoto';
import { getUserDisplayName } from '@/utils/profilePicture';
import { onRemindersRefresh } from '@/utils/reminderEvents';
import {
  formatReminderDueDate,
  getReRemindState,
  partitionRemindersByStatus,
} from '@/utils/reminderFormatting';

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
  last_reminded_at?: string | null;
  has_attachment_photo?: boolean;
  has_completion_photo?: boolean;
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
  const [doneExpanded, setDoneExpanded] = useState(false);
  const [remindingIds, setRemindingIds] = useState<Record<number, boolean>>({});
  const [completingPhotoIds, setCompletingPhotoIds] = useState<Record<number, boolean>>({});
  const [viewerPhoto, setViewerPhoto] = useState<{ uri: string; label: string } | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const { user } = useAuth();
  const userId = user?.id;
  const router = useRouter();
  const { colors, radius, fonts } = useAppTheme();
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();

  const fetchReminders = useCallback(async (options?: { silent?: boolean }) => {
    const silent = options?.silent ?? false;
    try {
      if (!silent) {
        setLoading(true);
      }
      const response = await api.get('/reminders/');
      setReminders(response.data);
      setNowMs(Date.now());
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

  useEffect(() => {
    const interval = setInterval(() => {
      setNowMs(Date.now());
    }, 60_000);
    return () => clearInterval(interval);
  }, []);

  useFocusEffect(
    useCallback(() => {
      setNowMs(Date.now());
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

  const { active: activeReminders, completed: completedReminders } =
    partitionRemindersByStatus(filteredReminders);

  const markCompleted = async (id: number) => {
    try {
      await api.put(`/reminders/${id}`, { status: 'Completed' });
      await cancelReminderNotificationAsync(id);
      void fetchReminders();
    } catch (e) {
      console.error(e);
    }
  };

  const runCompleteWithPhoto = async (item: Reminder, source: ReminderPhotoSource) => {
    if (completingPhotoIds[item.id]) return;

    const result = await pickAndPrepareReminderPhotoAsync(source);
    if (result.status === 'cancelled') {
      return;
    }

    if (result.status === 'permission_denied') {
      const msg = t(
        result.source === 'camera'
          ? 'profile.cameraPermissionDenied'
          : 'profile.galleryPermissionDenied',
      );
      Alert.alert(t('profile.permissionDeniedTitle'), msg);
      return;
    }

    if (result.status === 'too_large') {
      Alert.alert(t('createReminder.alertError'), t('createReminder.photoTooLarge'));
      return;
    }

    if (result.status === 'error') {
      Alert.alert(t('createReminder.alertError'), t('createReminder.photoError'));
      return;
    }

    setCompletingPhotoIds((prev) => ({ ...prev, [item.id]: true }));
    try {
      await api.put(`/reminders/${item.id}`, {
        status: 'Completed',
        completion_photo: result.dataUri,
      });
      seedReminderPhotoCache(item.id, 'completion', result.dataUri);
      await cancelReminderNotificationAsync(item.id);
      void fetchReminders();
    } catch (e) {
      console.error(e);
      Alert.alert(t('createReminder.alertError'), t('createReminder.photoError'));
    } finally {
      setCompletingPhotoIds((prev) => {
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
    }
  };

  const completeWithPhoto = (item: Reminder) => {
    if (completingPhotoIds[item.id]) return;

    if (Platform.OS === 'web') {
      void runCompleteWithPhoto(item, 'gallery');
      return;
    }

    Alert.alert(
      t('reminders.chooseProofSourceTitle'),
      t('reminders.chooseProofSourceBody'),
      [
        {
          text: t('createReminder.takePhoto'),
          onPress: () => {
            void runCompleteWithPhoto(item, 'camera');
          },
        },
        {
          text: t('createReminder.chooseFromGallery'),
          onPress: () => {
            void runCompleteWithPhoto(item, 'gallery');
          },
        },
        {
          text: t('profile.cancel'),
          style: 'cancel',
        },
      ],
    );
  };

  const deleteReminder = async (id: number) => {
    try {
      await api.delete(`/reminders/${id}`);
      await cancelReminderNotificationAsync(id);
      void fetchReminders();
    } catch (e) {
      console.error(e);
    }
  };

  const remindAgain = async (item: Reminder) => {
    if (remindingIds[item.id]) return;

    if (Platform.OS !== 'web') {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }

    setRemindingIds((prev) => ({ ...prev, [item.id]: true }));
    try {
      const res = await api.post<Reminder>(`/reminders/${item.id}/remind`);
      setReminders((prev) => prev.map((r) => (r.id === item.id ? res.data : r)));
      setNowMs(Date.now());
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      if (status === 409) {
        void fetchReminders({ silent: true });
      } else if (status === 429) {
        void fetchReminders({ silent: true });
        Alert.alert(t('createReminder.alertError'), t('reminders.remindCooldownError'));
      } else {
        Alert.alert(t('createReminder.alertError'), t('reminders.remindFailedError'));
      }
    } finally {
      setRemindingIds((prev) => {
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
    }
  };

  const renderCard = (item: Reminder, isCompleted: boolean) => {
    const severityColors = getSeverityBadgeStyle(item.severity, colors);
    const severityLabel = t(`createReminder.severity${item.severity}`);
    const counterparty = activeTab === 'received' ? item.creator : item.recipient;
    const prefixLabel = activeTab === 'received' ? t('reminders.from') : t('reminders.to');
    const displayName = getUserDisplayName(counterparty, t('reminders.unknownUser'));
    const dueInfo = formatReminderDueDate(item.due_date, nowMs, t, i18n.language);
    const reRemind =
      activeTab === 'sent' && !isCompleted
        ? getReRemindState(item.last_reminded_at, nowMs)
        : null;
    const isReminding = !!remindingIds[item.id];

    const hasAttachmentPhoto = !!item.has_attachment_photo;
    const hasProofPhoto = isCompleted && !!item.has_completion_photo;
    const hasAnyPhoto = hasAttachmentPhoto || hasProofPhoto;
    const thumbSize = hasAttachmentPhoto && hasProofPhoto ? 46 : 52;

    return (
      <View
        key={item.id}
        testID={`reminder-card-${item.id}`}
        style={[
          styles.card,
          {
            backgroundColor: isCompleted ? colors.surface : colors.panel,
            borderRadius: radius.panel,
            borderWidth: 1,
            borderColor: colors.border,
          },
        ]}
      >
        <View style={styles.cardHeaderRow}>
          <View style={styles.counterpartyRow}>
            <UserAvatar
              uri={counterparty?.picture}
              name={counterparty?.full_name}
              username={counterparty?.username}
              size={28}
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
                    { color: isCompleted ? colors.textMuted : colors.text, fontFamily: fonts.bodyBold },
                  ]}
                >
                  {displayName}
                </ThemedText>
              </ThemedText>
            </View>
          </View>

          {isCompleted ? (
            <View
              style={[
                styles.doneStatusPill,
                {
                  backgroundColor: colors.isDark ? 'rgba(74, 222, 128, 0.16)' : '#DCFCE7',
                  borderRadius: radius.pill,
                },
              ]}
            >
              <ThemedText
                style={[
                  styles.doneStatusPillText,
                  { color: colors.success, fontFamily: fonts.bodyBold },
                ]}
              >
                {t('reminders.doneBadge')}
              </ThemedText>
            </View>
          ) : (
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
          )}
        </View>

        <View style={styles.cardBodyRow}>
          <View style={styles.cardBodyLeft}>
            <ThemedText
              type="subtitle"
              style={[
                styles.title,
                { fontFamily: fonts.bodyBold },
                isCompleted && {
                  textDecorationLine: 'line-through',
                  color: colors.textMuted,
                },
              ]}
            >
              {item.title}
            </ThemedText>

            {item.description ? (
              <ThemedText style={[styles.desc, { color: colors.textMuted }]}>
                {item.description}
              </ThemedText>
            ) : null}

            {!isCompleted && (
              <View style={styles.dueRow}>
                <IconSymbol
                  name="clock"
                  size={14}
                  color={dueInfo.isOverdue ? colors.danger : colors.textMuted}
                />
                <ThemedText
                  style={[
                    styles.date,
                    {
                      color: dueInfo.isOverdue ? colors.danger : colors.textMuted,
                      fontFamily: dueInfo.isOverdue ? fonts.bodyBold : fonts.body,
                    },
                  ]}
                >
                  {dueInfo.label}
                </ThemedText>
              </View>
            )}
          </View>

          {hasAnyPhoto && (
            <View style={styles.microThumbCluster}>
              {hasAttachmentPhoto && (
                <ReminderPhotoThumbnail
                  reminderId={item.id}
                  kind="attachment"
                  badgeLabel={t('reminders.attachmentPhotoBadge')}
                  size={thumbSize}
                  testID={`reminder-attachment-thumb-${item.id}`}
                  onPress={(uri) =>
                    setViewerPhoto({ uri, label: t('reminders.attachmentPhotoBadge') })
                  }
                />
              )}
              {hasProofPhoto && (
                <ReminderPhotoThumbnail
                  reminderId={item.id}
                  kind="completion"
                  badgeLabel={t('reminders.proofPhotoBadge')}
                  size={thumbSize}
                  isProof
                  testID={`reminder-proof-thumb-${item.id}`}
                  onPress={(uri) =>
                    setViewerPhoto({ uri, label: t('reminders.proofPhotoBadge') })
                  }
                />
              )}
            </View>
          )}
        </View>

        <View style={styles.actionsRow}>
          {activeTab === 'received' && !isCompleted && (
            <View style={styles.incomingCompleteGroup}>
              <TouchableOpacity
                testID={`reminder-complete-${item.id}`}
                accessibilityRole="button"
                accessibilityLabel={`Mark reminder ${item.id} completed`}
                disabled={!!completingPhotoIds[item.id]}
                onPress={() => void markCompleted(item.id)}
                activeOpacity={0.85}
                style={[
                  styles.markDonePill,
                  {
                    backgroundColor: colors.isDark ? 'rgba(74, 222, 128, 0.14)' : '#ECFDF3',
                    borderWidth: 1,
                    borderColor: colors.success,
                    borderRadius: radius.pill,
                    opacity: completingPhotoIds[item.id] ? 0.6 : 1,
                  },
                ]}
              >
                <IconSymbol name="checkmark.circle" size={18} color={colors.success} />
                <ThemedText
                  numberOfLines={1}
                  style={[
                    styles.markDoneText,
                    { color: colors.success, fontFamily: fonts.bodyBold },
                  ]}
                >
                  {t('reminders.markAsDone')}
                </ThemedText>
              </TouchableOpacity>

              <TouchableOpacity
                testID={`reminder-complete-with-photo-${item.id}`}
                accessibilityRole="button"
                accessibilityLabel={t('reminders.doneWithPhoto')}
                disabled={!!completingPhotoIds[item.id]}
                onPress={() => completeWithPhoto(item)}
                activeOpacity={0.85}
                style={[
                  styles.proofBtnPill,
                  {
                    backgroundColor: colors.surface,
                    borderWidth: 1,
                    borderColor: colors.border,
                    borderRadius: radius.pill,
                    opacity: completingPhotoIds[item.id] ? 0.6 : 1,
                  },
                ]}
              >
                {completingPhotoIds[item.id] ? (
                  <ActivityIndicator size="small" color={colors.accentSolid} />
                ) : (
                  <IconSymbol name="camera.fill" size={16} color={colors.accentSolid} />
                )}
                <ThemedText
                  numberOfLines={1}
                  style={[
                    styles.proofBtnText,
                    { color: colors.text, fontFamily: fonts.bodyBold },
                  ]}
                >
                  {t('reminders.doneWithPhoto')}
                </ThemedText>
              </TouchableOpacity>
            </View>
          )}

          {activeTab === 'sent' && !isCompleted && reRemind && (
            <>
              {reRemind.inCooldown ? (
                <View
                  testID={`reminder-reremind-cooldown-${item.id}`}
                  style={[
                    styles.reRemindCooldownPill,
                    {
                      backgroundColor: colors.surface,
                      borderWidth: 1,
                      borderColor: colors.border,
                      borderRadius: radius.pill,
                    },
                  ]}
                >
                  <IconSymbol name="checkmark.circle.fill" size={16} color={colors.textMuted} />
                  <ThemedText
                    style={[
                      styles.reRemindCooldownText,
                      { color: colors.textMuted, fontFamily: fonts.body },
                    ]}
                  >
                    {reRemind.elapsedMinutes < 1
                      ? t('reminders.remindedJustNow')
                      : t('reminders.remindedAgoMinutes', { count: reRemind.elapsedMinutes })}
                  </ThemedText>
                </View>
              ) : (
                <TouchableOpacity
                  testID={`reminder-reremind-${item.id}`}
                  accessibilityRole="button"
                  accessibilityLabel={t('reminders.remindAgain')}
                  disabled={isReminding}
                  onPress={() => void remindAgain(item)}
                  activeOpacity={0.85}
                  style={[
                    styles.reRemindPill,
                    {
                      backgroundColor: colors.accentSolid,
                      borderRadius: radius.pill,
                      opacity: isReminding ? 0.7 : 1,
                    },
                  ]}
                >
                  <IconSymbol
                    name="bell"
                    size={16}
                    color={colors.paper}
                  />
                  <ThemedText
                    style={[
                      styles.reRemindText,
                      { color: colors.paper, fontFamily: fonts.bodyBold },
                    ]}
                  >
                    {isReminding ? t('reminders.reminding') : t('reminders.remindAgain')}
                  </ThemedText>
                </TouchableOpacity>
              )}

              <TouchableOpacity
                testID={`reminder-delete-${item.id}`}
                accessibilityRole="button"
                accessibilityLabel={`Delete reminder ${item.id}`}
                onPress={() => void deleteReminder(item.id)}
                style={styles.trashBtn}
              >
                <IconSymbol name="trash" size={20} color={colors.textMuted} />
              </TouchableOpacity>
            </>
          )}

          {isCompleted && activeTab === 'received' && (
            <TouchableOpacity
              testID={`reminder-archive-btn-${item.id}`}
              accessibilityRole="button"
              accessibilityLabel={t('reminders.archive')}
              onPress={() => void deleteReminder(item.id)}
              activeOpacity={0.85}
              style={[
                styles.archiveBtn,
                styles.rightAlignedAction,
                {
                  backgroundColor: colors.panel,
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

          {isCompleted && activeTab === 'sent' && (
            <TouchableOpacity
              testID={`reminder-delete-${item.id}`}
              accessibilityRole="button"
              accessibilityLabel={`Delete reminder ${item.id}`}
              onPress={() => void deleteReminder(item.id)}
              style={[styles.trashBtn, styles.rightAlignedAction]}
            >
              <IconSymbol name="trash" size={20} color={colors.textMuted} />
            </TouchableOpacity>
          )}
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

          <SegmentedSwipeToggle
            leftLabel={t('reminders.incoming')}
            rightLabel={t('reminders.outgoing')}
            leftTestID="reminders-tab-incoming"
            rightTestID="reminders-tab-outgoing"
            value={activeTab === 'received' ? 'left' : 'right'}
            onChange={(next) => {
              setActiveTab(next === 'left' ? 'received' : 'sent');
              setDoneExpanded(false);
            }}
          />
        </View>

        <FlatList
          testID="reminders-list"
          data={activeReminders}
          renderItem={({ item }) => renderCard(item, false)}
          keyExtractor={(item) => item.id.toString()}
          refreshControl={
            <RefreshControl refreshing={loading} onRefresh={() => void fetchReminders()} />
          }
          contentContainerStyle={styles.list}
          ListHeaderComponent={
            activeReminders.length > 0 ? (
              <ThemedText
                style={[
                  styles.sectionHeaderText,
                  { color: colors.textMuted, fontFamily: fonts.bodyBold },
                ]}
              >
                {`${t('reminders.todoSection').toUpperCase()} (${activeReminders.length})`}
              </ThemedText>
            ) : null
          }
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
                {completedReminders.length > 0
                  ? t('reminders.allCaughtUp')
                  : t('reminders.empty')}
              </ThemedText>
            </View>
          }
          ListFooterComponent={
            completedReminders.length > 0 ? (
              <View style={styles.doneAccordionWrap}>
                <TouchableOpacity
                  testID="reminders-done-toggle"
                  accessibilityRole="button"
                  accessibilityState={{ expanded: doneExpanded }}
                  onPress={() => setDoneExpanded((prev) => !prev)}
                  activeOpacity={0.8}
                  style={[
                    styles.doneToggleHeader,
                    {
                      backgroundColor: colors.panel,
                      borderColor: colors.border,
                      borderRadius: radius.panel,
                    },
                  ]}
                >
                  <ThemedText
                    style={[
                      styles.doneToggleText,
                      { color: colors.textMuted, fontFamily: fonts.bodyBold },
                    ]}
                  >
                    {`${t('reminders.doneSection')} (${completedReminders.length})`}
                  </ThemedText>
                  <IconSymbol
                    name={doneExpanded ? 'chevron.up' : 'chevron.down'}
                    size={18}
                    color={colors.textMuted}
                  />
                </TouchableOpacity>

                {doneExpanded && (
                  <View testID="reminders-done-section" style={styles.doneList}>
                    {completedReminders.map((item) => renderCard(item, true))}
                  </View>
                )}
              </View>
            ) : null
          }
          extraData={{ activeTab, doneExpanded, remindingIds, completingPhotoIds, nowMs }}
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

      <ReminderPhotoViewerModal
        visible={viewerPhoto !== null}
        uri={viewerPhoto?.uri ?? null}
        label={viewerPhoto?.label}
        onClose={() => setViewerPhoto(null)}
      />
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
  list: {
    padding: 20,
    paddingBottom: 112,
  },
  sectionHeaderText: {
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.7,
    marginBottom: 10,
  },
  card: {
    padding: 20,
    marginBottom: 14,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
  },
  counterpartyRow: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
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
  doneStatusPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  doneStatusPillText: {
    fontSize: 11,
    lineHeight: 15,
    fontWeight: '600',
    letterSpacing: 0.3,
  },
  cardBodyRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    marginBottom: 10,
  },
  cardBodyLeft: {
    flex: 1,
    minWidth: 0,
  },
  microThumbCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
    paddingTop: 2,
  },
  title: {
    fontSize: 18,
    lineHeight: 23,
    marginBottom: 6,
  },
  desc: {
    marginBottom: 8,
    fontSize: 15,
    lineHeight: 21,
  },
  dueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  date: {
    fontSize: 13,
    lineHeight: 18,
  },
  actionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  incomingCompleteGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flex: 1,
  },
  markDonePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexShrink: 1,
  },
  markDoneText: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
  },
  proofBtnPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexShrink: 0,
  },
  proofBtnText: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
  },
  reRemindPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  reRemindText: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
  },
  reRemindCooldownPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  reRemindCooldownText: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '500',
  },
  trashBtn: {
    padding: 8,
  },
  rightAlignedAction: {
    marginLeft: 'auto',
  },
  archiveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  archiveBtnText: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '500',
  },
  doneAccordionWrap: {
    marginTop: 8,
  },
  doneToggleHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderWidth: 1,
    marginBottom: 12,
  },
  doneToggleText: {
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '600',
  },
  doneList: {
    gap: 0,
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
