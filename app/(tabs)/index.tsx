import * as Haptics from 'expo-haptics';
import { useFocusEffect, useRouter } from 'expo-router';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  type ListRenderItemInfo,
  type TextProps,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ReminderPhotoThumbnail } from '@/components/reminder-photo-thumbnail';
import { ReminderPhotoViewerModal } from '@/components/reminder-photo-viewer-modal';
import { SegmentedSwipeToggle } from '@/components/segmented-swipe-toggle';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { UserAvatar } from '@/components/user-avatar';
import type {
  DesignStyleFonts,
  DesignStyleRadius,
  ThemeColors,
} from '@/constants/theme';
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
  status: 'Created' | 'InProgress' | 'Completed';
  creator_id: number;
  recipient_id: number;
  last_reminded_at?: string | null;
  has_attachment_photo?: boolean;
  has_completion_photo?: boolean;
  creator?: ReminderUserSummary | null;
  recipient?: ReminderUserSummary | null;
}

type ReminderListRow =
  | { type: 'section-header'; key: string; title: string }
  | { type: 'all-caught-up'; key: 'empty-active' }
  | { type: 'done-toggle'; key: 'done-toggle'; count: number; expanded: boolean }
  | { type: 'reminder'; key: string; item: Reminder; isCompleted: boolean };

type TranslateFn = ReturnType<typeof useTranslation>['t'];

interface ReminderCardRowProps {
  item: Reminder;
  isCompleted: boolean;
  activeTab: 'received' | 'sent';
  isReminding: boolean;
  isStarting: boolean;
  isCompletingPhoto: boolean;
  nowMs: number;
  colors: ThemeColors;
  radius: DesignStyleRadius;
  fonts: DesignStyleFonts;
  t: TranslateFn;
  language: string;
  onMarkCompleted: (id: number) => void;
  onMarkInProgress: (id: number) => void;
  onCompleteWithPhoto: (item: Reminder) => void;
  onRemindAgain: (item: Reminder) => void;
  onDelete: (id: number) => void;
  onOpenPhoto: (photo: { uri: string; label: string }) => void;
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

const ReminderCardRow = memo(function ReminderCardRow({
  item,
  isCompleted,
  activeTab,
  isReminding,
  isStarting,
  isCompletingPhoto,
  nowMs,
  colors,
  radius,
  fonts,
  t,
  language,
  onMarkCompleted,
  onMarkInProgress,
  onCompleteWithPhoto,
  onRemindAgain,
  onDelete,
  onOpenPhoto,
}: ReminderCardRowProps) {
  const severityColors = getSeverityBadgeStyle(item.severity, colors);
  const severityLabel = t(`createReminder.severity${item.severity}`);
  const counterparty = activeTab === 'received' ? item.creator : item.recipient;
  const prefixLabel = activeTab === 'received' ? t('reminders.from') : t('reminders.to');
  const displayName = getUserDisplayName(counterparty, t('reminders.unknownUser'));
  const dueInfo = formatReminderDueDate(item.due_date, nowMs, t, language);
  const reRemind =
    activeTab === 'sent' && !isCompleted
      ? getReRemindState(item.last_reminded_at, nowMs)
      : null;

  const hasAttachmentPhoto = !!item.has_attachment_photo;
  const hasProofPhoto = isCompleted && !!item.has_completion_photo;
  const hasAnyPhoto = hasAttachmentPhoto || hasProofPhoto;
  const thumbSize = hasAttachmentPhoto && hasProofPhoto ? 46 : 52;

  const [cardCollapsed, setCardCollapsed] = useState(false);
  const [descExpanded, setDescExpanded] = useState(false);
  const [descOverflows, setDescOverflows] = useState(false);

  useEffect(() => {
    setCardCollapsed(false);
    setDescExpanded(false);
    setDescOverflows(false);
  }, [item.id, item.description]);

  const toggleCardCollapsed = () => setCardCollapsed((prev) => !prev);

  const trimmedDescription = item.description?.trim() ?? '';
  const isLongDescription =
    trimmedDescription.length > 85 ||
    trimmedDescription.split(/\r?\n/).length > 2 ||
    descOverflows;

  const toggleDescExpanded = () => setDescExpanded((prev) => !prev);
  const handleDescTextLayout: NonNullable<TextProps['onTextLayout']> = (e) => {
    if (!descOverflows && e.nativeEvent.lines.length > 2) {
      setDescOverflows(true);
    }
  };

  const descText = item.description ? (
    <ThemedText
      numberOfLines={isLongDescription && descExpanded ? undefined : 2}
      ellipsizeMode="tail"
      onTextLayout={handleDescTextLayout}
      style={[styles.desc, { color: colors.textMuted }]}
    >
      {item.description}
    </ThemedText>
  ) : null;

  return (
    <View
      testID={`reminder-card-${item.id}`}
      style={[
        styles.card,
        {
          backgroundColor: isCompleted ? colors.surface : colors.panel,
          borderRadius: radius.panel,
          borderWidth: 1,
          borderColor: colors.border,
        },
        !isCompleted && { paddingLeft: 17 },
      ]}
    >
      {!isCompleted && (
        <View
          testID={`reminder-priority-bar-${item.id}`}
          accessibilityLabel={severityLabel}
          style={[
            styles.priorityFrameBar,
            { backgroundColor: severityColors.bg },
          ]}
        />
      )}
      <TouchableOpacity
        testID={`reminder-collapse-toggle-${item.id}`}
        accessibilityRole="button"
        accessibilityState={{ expanded: !cardCollapsed }}
        activeOpacity={0.75}
        onPress={toggleCardCollapsed}
        style={styles.cardHeaderRow}
      >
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

        <View style={styles.cardHeaderRight}>
          {isCompleted && (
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
          )}
          <IconSymbol
            name={cardCollapsed ? 'chevron.down' : 'chevron.up'}
            size={18}
            color={colors.textMuted}
          />
        </View>
      </TouchableOpacity>

      <View style={[styles.cardBodyRow, cardCollapsed && styles.cardBodyRowCollapsed]}>
        <View style={styles.cardBodyLeft}>
          <TouchableOpacity activeOpacity={0.75} onPress={toggleCardCollapsed}>
            <ThemedText
              type="subtitle"
              numberOfLines={cardCollapsed ? 1 : undefined}
              ellipsizeMode={cardCollapsed ? 'tail' : undefined}
              style={[
                styles.title,
                { fontFamily: fonts.bodyBold },
                isCompleted && {
                  textDecorationLine: 'line-through',
                  color: colors.textMuted,
                },
                cardCollapsed && isCompleted && styles.titleCollapsedCompleted,
              ]}
            >
              {item.title}
            </ThemedText>
          </TouchableOpacity>

          {!cardCollapsed && item.description ? (
            <View style={styles.descWrap}>
              {isLongDescription ? (
                <>
                  <TouchableOpacity activeOpacity={0.75} onPress={toggleDescExpanded}>
                    {descText}
                  </TouchableOpacity>
                  <TouchableOpacity
                    testID={`reminder-desc-toggle-${item.id}`}
                    accessibilityRole="button"
                    accessibilityState={{ expanded: descExpanded }}
                    activeOpacity={0.7}
                    hitSlop={{ top: 6, bottom: 6, left: 6, right: 12 }}
                    onPress={toggleDescExpanded}
                    style={styles.descToggle}
                  >
                    <ThemedText
                      style={[
                        styles.descToggleText,
                        { color: colors.accent, fontFamily: fonts.bodyBold },
                      ]}
                    >
                      {descExpanded ? t('reminders.showLess') : t('reminders.showMore')}
                    </ThemedText>
                  </TouchableOpacity>
                </>
              ) : (
                descText
              )}
            </View>
          ) : null}

          {!isCompleted && (
            <View style={[styles.dueRow, cardCollapsed && styles.dueRowCollapsed]}>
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
              {item.status === 'InProgress' && (
                <View
                  testID={`reminder-in-progress-badge-${item.id}`}
                  style={[
                    styles.inProgressDuePill,
                    {
                      backgroundColor: colors.isDark
                        ? 'rgba(74, 143, 232, 0.18)'
                        : 'rgba(30, 109, 172, 0.12)',
                      borderRadius: radius.pill,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.inProgressDot,
                      { backgroundColor: colors.accent },
                    ]}
                  />
                  <ThemedText
                    numberOfLines={1}
                    style={[
                      styles.inProgressDuePillText,
                      { color: colors.accent, fontFamily: fonts.bodyBold },
                    ]}
                  >
                    {t('reminders.statusInProgress')}
                  </ThemedText>
                </View>
              )}
            </View>
          )}
        </View>

        {!cardCollapsed && hasAnyPhoto && (
          <View style={styles.microThumbCluster}>
            {hasAttachmentPhoto && (
              <ReminderPhotoThumbnail
                reminderId={item.id}
                kind="attachment"
                badgeLabel={t('reminders.attachmentPhotoBadge')}
                size={thumbSize}
                testID={`reminder-attachment-thumb-${item.id}`}
                onPress={(uri) =>
                  onOpenPhoto({ uri, label: t('reminders.attachmentPhotoBadge') })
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
                  onOpenPhoto({ uri, label: t('reminders.proofPhotoBadge') })
                }
              />
            )}
          </View>
        )}
      </View>

      {!cardCollapsed && (
      <View style={styles.actionsRow}>
        {activeTab === 'received' && !isCompleted && (
          <View style={styles.incomingCompleteGroup}>
            <View style={styles.incomingLeftActions}>
              <TouchableOpacity
                testID={`reminder-complete-${item.id}`}
                accessibilityRole="button"
                accessibilityLabel={`Mark reminder ${item.id} completed`}
                disabled={isCompletingPhoto}
                onPress={() => onMarkCompleted(item.id)}
                activeOpacity={0.85}
                style={[
                  styles.markDonePill,
                  {
                    backgroundColor: colors.isDark ? 'rgba(74, 222, 128, 0.14)' : '#ECFDF3',
                    borderWidth: 1,
                    borderColor: colors.success,
                    borderRadius: radius.pill,
                    opacity: isCompletingPhoto ? 0.6 : 1,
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

              {item.status === 'Created' && (
                <TouchableOpacity
                  testID={`reminder-start-${item.id}`}
                  accessibilityRole="button"
                  accessibilityLabel={t('reminders.markInProgress')}
                  disabled={isStarting || isCompletingPhoto}
                  onPress={() => onMarkInProgress(item.id)}
                  activeOpacity={0.85}
                  style={[
                    styles.startPill,
                    {
                      backgroundColor: colors.isDark
                        ? 'rgba(74, 143, 232, 0.14)'
                        : 'rgba(30, 109, 172, 0.08)',
                      borderWidth: 1,
                      borderColor: colors.accent,
                      borderRadius: radius.pill,
                      opacity: isStarting || isCompletingPhoto ? 0.6 : 1,
                    },
                  ]}
                >
                  {isStarting ? (
                    <ActivityIndicator size="small" color={colors.accent} />
                  ) : (
                    <IconSymbol name="play.fill" size={14} color={colors.accent} />
                  )}
                  <ThemedText
                    numberOfLines={1}
                    style={[
                      styles.startPillText,
                      { color: colors.accent, fontFamily: fonts.bodyBold },
                    ]}
                  >
                    {t('reminders.markInProgress')}
                  </ThemedText>
                </TouchableOpacity>
              )}
            </View>

            <TouchableOpacity
              testID={`reminder-complete-with-photo-${item.id}`}
              accessibilityRole="button"
              accessibilityLabel={t('reminders.doneWithPhoto')}
              disabled={isCompletingPhoto}
              onPress={() => onCompleteWithPhoto(item)}
              activeOpacity={0.85}
              style={[
                styles.proofBtnPill,
                {
                  backgroundColor: colors.surface,
                  borderWidth: 1,
                  borderColor: colors.border,
                  borderRadius: radius.pill,
                  opacity: isCompletingPhoto ? 0.6 : 1,
                },
              ]}
            >
              {isCompletingPhoto ? (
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
                onPress={() => onRemindAgain(item)}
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
              onPress={() => onDelete(item.id)}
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
            onPress={() => onDelete(item.id)}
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
            onPress={() => onDelete(item.id)}
            style={[styles.trashBtn, styles.rightAlignedAction]}
          >
            <IconSymbol name="trash" size={20} color={colors.textMuted} />
          </TouchableOpacity>
        )}
      </View>
      )}
    </View>
  );
});

export default function RemindersScreen() {
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'received' | 'sent'>('received');
  const [doneExpanded, setDoneExpanded] = useState(false);
  const [remindingIds, setRemindingIds] = useState<Record<number, boolean>>({});
  const [startingIds, setStartingIds] = useState<Record<number, boolean>>({});
  const [completingPhotoIds, setCompletingPhotoIds] = useState<Record<number, boolean>>({});
  const remindingIdsRef = useRef<Record<number, boolean>>({});
  const startingIdsRef = useRef<Record<number, boolean>>({});
  const completingPhotoIdsRef = useRef<Record<number, boolean>>({});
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

  const { active: activeReminders, completed: completedReminders } = useMemo(() => {
    const filtered = reminders.filter((r) => {
      if (activeTab === 'received') return r.recipient_id === userId;
      return r.creator_id === userId;
    });
    return partitionRemindersByStatus(filtered);
  }, [activeTab, reminders, userId]);

  const markCompleted = useCallback(async (id: number) => {
    try {
      await api.put(`/reminders/${id}`, { status: 'Completed' });
      await cancelReminderNotificationAsync(id);
      void fetchReminders();
    } catch (e) {
      console.error(e);
    }
  }, [fetchReminders]);

  const markInProgress = useCallback(async (id: number) => {
    if (startingIdsRef.current[id]) return;

    if (Platform.OS !== 'web') {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }

    startingIdsRef.current[id] = true;
    setStartingIds((prev) => ({ ...prev, [id]: true }));
    try {
      const res = await api.put<Reminder>(`/reminders/${id}`, { status: 'InProgress' });
      setReminders((prev) => prev.map((r) => (r.id === id ? res.data : r)));
    } catch (e) {
      console.error(e);
    } finally {
      delete startingIdsRef.current[id];
      setStartingIds((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
    }
  }, []);

  const runCompleteWithPhoto = useCallback(async (item: Reminder, source: ReminderPhotoSource) => {
    if (completingPhotoIdsRef.current[item.id]) return;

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

    completingPhotoIdsRef.current[item.id] = true;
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
      delete completingPhotoIdsRef.current[item.id];
      setCompletingPhotoIds((prev) => {
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
    }
  }, [fetchReminders, t]);

  const completeWithPhoto = useCallback((item: Reminder) => {
    if (completingPhotoIdsRef.current[item.id]) return;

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
  }, [runCompleteWithPhoto, t]);

  const deleteReminder = useCallback(async (id: number) => {
    try {
      await api.delete(`/reminders/${id}`);
      await cancelReminderNotificationAsync(id);
      void fetchReminders();
    } catch (e) {
      console.error(e);
    }
  }, [fetchReminders]);

  const remindAgain = useCallback(async (item: Reminder) => {
    if (remindingIdsRef.current[item.id]) return;

    if (Platform.OS !== 'web') {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }

    remindingIdsRef.current[item.id] = true;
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
      delete remindingIdsRef.current[item.id];
      setRemindingIds((prev) => {
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
    }
  }, [fetchReminders, t]);

  const handleMarkCompleted = useCallback((id: number) => {
    void markCompleted(id);
  }, [markCompleted]);

  const handleMarkInProgress = useCallback((id: number) => {
    void markInProgress(id);
  }, [markInProgress]);

  const handleDeleteReminder = useCallback((id: number) => {
    void deleteReminder(id);
  }, [deleteReminder]);

  const handleRemindAgain = useCallback((item: Reminder) => {
    void remindAgain(item);
  }, [remindAgain]);

  const handleOpenPhoto = useCallback((photo: { uri: string; label: string }) => {
    setViewerPhoto(photo);
  }, []);

  const toggleDoneExpanded = useCallback(() => {
    setDoneExpanded((prev) => !prev);
  }, []);

  const listRows = useMemo<ReminderListRow[]>(() => {
    if (activeReminders.length === 0 && completedReminders.length === 0) {
      return [];
    }

    const rows: ReminderListRow[] = [];

    if (activeReminders.length > 0) {
      rows.push({
        type: 'section-header',
        key: 'header-todo',
        title: `${t('reminders.todoSection').toUpperCase()} (${activeReminders.length})`,
      });
      for (const item of activeReminders) {
        rows.push({
          type: 'reminder',
          key: `active-${item.id}`,
          item,
          isCompleted: false,
        });
      }
    } else {
      rows.push({
        type: 'all-caught-up',
        key: 'empty-active',
      });
    }

    if (completedReminders.length > 0) {
      rows.push({
        type: 'done-toggle',
        key: 'done-toggle',
        count: completedReminders.length,
        expanded: doneExpanded,
      });
      if (doneExpanded) {
        for (const item of completedReminders) {
          rows.push({
            type: 'reminder',
            key: `completed-${item.id}`,
            item,
            isCompleted: true,
          });
        }
      }
    }

    return rows;
  }, [activeReminders, completedReminders, doneExpanded, t]);

  const listKeyExtractor = useCallback((row: ReminderListRow) => row.key, []);

  const renderListItem = useCallback(
    ({ item: row }: ListRenderItemInfo<ReminderListRow>) => {
      if (row.type === 'section-header') {
        return (
          <ThemedText
            style={[
              styles.sectionHeaderText,
              { color: colors.textMuted, fontFamily: fonts.bodyBold },
            ]}
          >
            {row.title}
          </ThemedText>
        );
      }

      if (row.type === 'all-caught-up') {
        return (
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
              {t('reminders.allCaughtUp')}
            </ThemedText>
          </View>
        );
      }

      if (row.type === 'done-toggle') {
        return (
          <View style={styles.doneAccordionWrap}>
            <TouchableOpacity
              testID="reminders-done-toggle"
              accessibilityRole="button"
              accessibilityState={{ expanded: row.expanded }}
              onPress={toggleDoneExpanded}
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
                {`${t('reminders.doneSection')} (${row.count})`}
              </ThemedText>
              <IconSymbol
                name={row.expanded ? 'chevron.up' : 'chevron.down'}
                size={18}
                color={colors.textMuted}
              />
            </TouchableOpacity>
          </View>
        );
      }

      return (
        <ReminderCardRow
          item={row.item}
          isCompleted={row.isCompleted}
          activeTab={activeTab}
          isReminding={Boolean(remindingIds[row.item.id])}
          isStarting={Boolean(startingIds[row.item.id])}
          isCompletingPhoto={Boolean(completingPhotoIds[row.item.id])}
          nowMs={nowMs}
          colors={colors}
          radius={radius}
          fonts={fonts}
          t={t}
          language={i18n.language}
          onMarkCompleted={handleMarkCompleted}
          onMarkInProgress={handleMarkInProgress}
          onCompleteWithPhoto={completeWithPhoto}
          onRemindAgain={handleRemindAgain}
          onDelete={handleDeleteReminder}
          onOpenPhoto={handleOpenPhoto}
        />
      );
    },
    [
      activeTab,
      colors,
      completeWithPhoto,
      completingPhotoIds,
      fonts,
      handleDeleteReminder,
      handleMarkCompleted,
      handleMarkInProgress,
      handleOpenPhoto,
      handleRemindAgain,
      i18n.language,
      nowMs,
      radius,
      remindingIds,
      startingIds,
      t,
      toggleDoneExpanded,
    ]
  );

  return (
    <ThemedView style={[styles.container, { paddingTop: insets.top + 12 }]}>
      <View style={styles.inner}>
        <View style={styles.headerBlock}>
          <ThemedText type="title" style={styles.screenTitle}>
            {t('tabs.reminders')}
          </ThemedText>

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

        <FlatList<ReminderListRow>
          testID="reminders-list"
          data={listRows}
          renderItem={renderListItem}
          keyExtractor={listKeyExtractor}
          refreshControl={
            <RefreshControl refreshing={loading} onRefresh={() => void fetchReminders()} />
          }
          contentContainerStyle={styles.list}
          windowSize={5}
          initialNumToRender={10}
          maxToRenderPerBatch={8}
          updateCellsBatchingPeriod={50}
          removeClippedSubviews={Platform.OS === 'android'}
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
          extraData={{ activeTab, doneExpanded, remindingIds, startingIds, completingPhotoIds, nowMs }}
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
    paddingHorizontal: 10,
    marginBottom: 8,
    gap: 10,
  },
  screenTitle: {
    fontSize: 34,
    lineHeight: 38,
  },
  list: {
    paddingHorizontal: 10,
    paddingTop: 10,
    paddingBottom: 112,
  },
  sectionHeaderText: {
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.7,
    marginBottom: 6,
  },
  card: {
    position: 'relative',
    overflow: 'hidden',
    padding: 14,
    marginBottom: 10,
  },
  priorityFrameBar: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 5,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
    marginBottom: 8,
  },
  cardHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 0,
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
  cardBodyRowCollapsed: {
    marginBottom: 0,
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
  titleCollapsedCompleted: {
    marginBottom: 0,
  },
  descWrap: {
    marginBottom: 8,
  },
  desc: {
    fontSize: 15,
    lineHeight: 21,
  },
  descToggle: {
    alignSelf: 'flex-start',
    marginTop: 2,
  },
  descToggleText: {
    fontSize: 13,
    lineHeight: 18,
  },
  dueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 6,
  },
  dueRowCollapsed: {
    marginBottom: 0,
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
    gap: 6,
    flex: 1,
  },
  incomingLeftActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
  },
  markDonePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 8,
    flexShrink: 1,
  },
  markDoneText: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
  },
  startPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 8,
    flexShrink: 0,
  },
  startPillText: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
  },
  inProgressDuePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 2,
    marginLeft: 4,
  },
  inProgressDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  inProgressDuePillText: {
    fontSize: 11,
    lineHeight: 15,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  proofBtnPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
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
