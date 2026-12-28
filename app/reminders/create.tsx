import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  Alert,
  Image,
  Platform,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppButton } from '@/components/app-button';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { type ThemeColors } from '@/constants/theme';
import { useAppTheme } from '@/context/ThemeContext';
import api from '@/services/api';
import {
  pickAndPrepareReminderPhotoAsync,
  seedReminderPhotoCache,
  type ReminderPhotoSource,
} from '@/services/reminderPhoto';
import {
  applyOffsetMinutes,
  computeDefaultDueDate,
  formatDueDateDisplay,
  mergeDatePreservingTime,
  mergeTimePreservingDate,
} from '@/utils/dueDatePresets';
import { extractReminderLimitError } from '@/utils/reminderLimits';
import { isDueDateInFuture } from '@/utils/reminderValidation';

interface Friend {
  id: number;
  username: string;
}

const getSeverityTheme = (severity: string, colors: ThemeColors) => {
  switch (severity) {
    case 'High':
      return {
        activeBg: colors.danger,
        activeText: colors.paper,
        dot: colors.danger,
      };
    case 'Medium':
      return {
        activeBg: colors.warning,
        activeText: colors.warningText,
        dot: colors.warning,
      };
    case 'Low':
      return {
        activeBg: colors.success,
        activeText: colors.paper,
        dot: colors.success,
      };
    default:
      return {
        activeBg: colors.accentSolid,
        activeText: colors.paper,
        dot: colors.accentSolid,
      };
  }
};

export default function CreateReminderScreen() {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(() => computeDefaultDueDate(new Date()));
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);

  const [severity, setSeverity] = useState('Medium');
  const [selectedFriendId, setSelectedFriendId] = useState<number | null>(null);

  const [friends, setFriends] = useState<Friend[]>([]);
  const [loading, setLoading] = useState(false);
  const [limitError, setLimitError] = useState<string | null>(null);
  const [attachmentPhoto, setAttachmentPhoto] = useState<string | null>(null);
  const [pickingPhoto, setPickingPhoto] = useState(false);

  const router = useRouter();
  const { colors, radius, fonts } = useAppTheme();
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();

  useEffect(() => {
    fetchFriends();
  }, []);

  const onChangeDate = (event: DateTimePickerEvent, selectedDate?: Date) => {
    if (event.type === 'dismissed') {
      setShowDatePicker(false);
      return;
    }

    setShowDatePicker(false);
    if (selectedDate) {
      setDate((currentDate) => mergeDatePreservingTime(currentDate, selectedDate));
    }
  };

  const onChangeTime = (event: DateTimePickerEvent, selectedDate?: Date) => {
    if (event.type === 'dismissed') {
      setShowTimePicker(false);
      return;
    }
    setShowTimePicker(false);
    if (selectedDate) {
      setDate((currentDate) => mergeTimePreservingDate(currentDate, selectedDate));
    }
  };

  const fetchFriends = async () => {
    try {
      const response = await api.get('/friends/');
      setFriends(response.data);
    } catch (e) {
      console.error(e);
    }
  };

  const handlePickPhoto = async (source: ReminderPhotoSource) => {
    if (pickingPhoto || loading) {
      return;
    }

    setPickingPhoto(true);
    try {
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

      setAttachmentPhoto(result.dataUri);
    } finally {
      setPickingPhoto(false);
    }
  };

  const showAlertMessage = (alertTitle: string, alertBody: string) => {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && typeof window.alert === 'function') {
        window.alert(`${alertTitle}\n\n${alertBody}`);
      }
    } else {
      Alert.alert(alertTitle, alertBody);
    }
  };

  const createReminder = async () => {
    setLimitError(null);
    if (!title || !selectedFriendId) {
      showAlertMessage(t('createReminder.alertError'), t('createReminder.alertFillFields'));
      return;
    }

    if (!isDueDateInFuture(date, new Date())) {
      showAlertMessage(t('createReminder.alertError'), t('createReminder.alertPastDate'));
      return;
    }

    try {
      setLoading(true);
      const res = await api.post('/reminders/', {
        title,
        description,
        due_date: date.toISOString(),
        severity,
        recipient_id: selectedFriendId,
        ...(attachmentPhoto ? { attachment_photo: attachmentPhoto } : {}),
      });
      if (attachmentPhoto && typeof res.data?.id === 'number') {
        seedReminderPhotoCache(res.data.id, 'attachment', attachmentPhoto);
      }
      router.back();
    } catch (e: unknown) {
      const limitErr = extractReminderLimitError(e);
      if (limitErr) {
        const isQuota = limitErr.code === 'REMINDER_QUOTA_REACHED';
        const limitTitle = t(
          isQuota ? 'createReminder.quotaReachedTitle' : 'createReminder.limitReachedTitle',
        );
        const limitBody = t(
          isQuota ? 'createReminder.quotaReachedBody' : 'createReminder.limitReachedBody',
          { limit: limitErr.limit },
        );
        setLimitError(`${limitTitle}: ${limitBody}`);
        showAlertMessage(limitTitle, limitBody);
        return;
      }

      const detail = (e as { response?: { data?: { detail?: unknown } } })?.response?.data?.detail;
      const fallbackMessage =
        typeof detail === 'string' && detail.trim().length > 0
          ? detail
          : t('createReminder.alertFailed');
      showAlertMessage(t('createReminder.alertError'), fallbackMessage);
    } finally {
      setLoading(false);
    }
  };

  const toLocalISOString = (d: Date) => {
    const tzOffset = d.getTimezoneOffset() * 60000;
    const localDate = new Date(d.getTime() - tzOffset);
    return localDate.toISOString().slice(0, 16);
  };

  const isPastDueDate = !isDueDateInFuture(date);
  const locale = i18n.language.toLowerCase().startsWith('pl') ? 'pl-PL' : 'en';
  const dueDateDisplay = formatDueDateDisplay(
    date,
    new Date(),
    locale,
    t('createReminder.todayLabel'),
    t('createReminder.tomorrowLabel'),
  );
  const relativeTimeLabel =
    dueDateDisplay.relativeUnit === 'minutes'
      ? t('createReminder.relativeInMinutes', { count: dueDateDisplay.relativeCount })
      : dueDateDisplay.relativeUnit === 'hours'
        ? t('createReminder.relativeInHours', { count: dueDateDisplay.relativeCount })
        : dueDateDisplay.relativeUnit === 'days'
          ? t('createReminder.relativeInDays', { count: dueDateDisplay.relativeCount })
          : null;
  const canAdjustEarlier = applyOffsetMinutes(date, -60, new Date()) !== null;

  const adjustDueDate = (deltaMinutes: number) => {
    const updatedDate = applyOffsetMinutes(date, deltaMinutes, new Date());
    if (updatedDate) {
      setDate(updatedDate);
    }
  };

  const openWebDueDateInput = () => {
    if (typeof document === 'undefined') {
      return;
    }

    const input = document.getElementById('create-reminder-due-date-input') as
      | (HTMLInputElement & { showPicker?: () => void })
      | null;
    if (!input) {
      return;
    }

    try {
      if (typeof input.showPicker === 'function') {
        input.showPicker();
        return;
      }
    } catch {
      // Fall back to focusing the input if the browser blocks its picker.
    }
    input.focus();
  };

  return (
    <ThemedView style={styles.container}>
      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 28 }]}
        showsVerticalScrollIndicator={false}
      >
        <View
          style={[
            styles.formCard,
            {
              backgroundColor: colors.panel,
              borderRadius: radius.panel,
              borderWidth: 1,
              borderColor: colors.border,
            },
          ]}
        >
          <ThemedText type="title" style={styles.header}>
            {t('createReminder.title')}
          </ThemedText>

          <ThemedText style={[styles.label, { fontFamily: fonts.bodyBold }]}>
            {t('createReminder.titleLabel')}
          </ThemedText>
          <TextInput
            testID="create-reminder-title-input"
            style={[
              styles.input,
              {
                backgroundColor: colors.surface,
                color: colors.text,
                borderRadius: radius.input,
                fontFamily: fonts.body,
              },
            ]}
            value={title}
            onChangeText={setTitle}
            placeholder={t('createReminder.titlePlaceholder')}
            placeholderTextColor={colors.textMuted}
          />

          <ThemedText style={[styles.label, { fontFamily: fonts.bodyBold }]}>
            {t('createReminder.descriptionLabel')}
          </ThemedText>
          <TextInput
            testID="create-reminder-description-input"
            style={[
              styles.input,
              styles.multilineInput,
              {
                backgroundColor: colors.surface,
                color: colors.text,
                borderRadius: radius.input,
                fontFamily: fonts.body,
              },
            ]}
            value={description}
            onChangeText={setDescription}
            multiline
          />

          <ThemedText style={[styles.label, { fontFamily: fonts.bodyBold }]}>
            {t('createReminder.attachPhotoLabel')}
          </ThemedText>

          {attachmentPhoto ? (
            <View
              style={[
                styles.photoPreviewWrap,
                {
                  borderRadius: radius.input,
                  borderColor: colors.border,
                  backgroundColor: colors.surface,
                },
              ]}
            >
              <Image
                source={{ uri: attachmentPhoto }}
                resizeMode="cover"
                style={styles.photoPreview}
              />
              <TouchableOpacity
                testID="create-reminder-photo-remove"
                accessibilityRole="button"
                accessibilityLabel={t('createReminder.removePhoto')}
                onPress={() => setAttachmentPhoto(null)}
                activeOpacity={0.85}
                style={styles.removePhotoBtn}
              >
                <IconSymbol name="xmark" size={16} color="#ffffff" />
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.photoButtonsRow}>
              {Platform.OS !== 'web' && (
                <TouchableOpacity
                  testID="create-reminder-photo-camera"
                  accessibilityRole="button"
                  accessibilityLabel={t('createReminder.takePhoto')}
                  disabled={pickingPhoto || loading}
                  onPress={() => void handlePickPhoto('camera')}
                  activeOpacity={0.82}
                  style={[
                    styles.photoBtn,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                      borderRadius: radius.pill,
                      opacity: pickingPhoto || loading ? 0.6 : 1,
                    },
                  ]}
                >
                  <IconSymbol name="camera.fill" size={16} color={colors.accentSolid} />
                  <ThemedText style={[styles.photoBtnText, { fontFamily: fonts.body }]}>
                    {t('createReminder.takePhoto')}
                  </ThemedText>
                </TouchableOpacity>
              )}

              <TouchableOpacity
                testID="create-reminder-photo-gallery"
                accessibilityRole="button"
                accessibilityLabel={t('createReminder.chooseFromGallery')}
                disabled={pickingPhoto || loading}
                onPress={() => void handlePickPhoto('gallery')}
                activeOpacity={0.82}
                style={[
                  styles.photoBtn,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    borderRadius: radius.pill,
                    opacity: pickingPhoto || loading ? 0.6 : 1,
                  },
                ]}
              >
                {pickingPhoto ? (
                  <ActivityIndicator size="small" color={colors.accentSolid} />
                ) : (
                  <IconSymbol name="photo.fill" size={16} color={colors.accentSolid} />
                )}
                <ThemedText style={[styles.photoBtnText, { fontFamily: fonts.body }]}>
                  {t('createReminder.chooseFromGallery')}
                </ThemedText>
              </TouchableOpacity>
            </View>
          )}

          <ThemedText style={[styles.label, { fontFamily: fonts.bodyBold }]}>
            {t('createReminder.dueDateLabel')}
          </ThemedText>

          <View
            style={[
              styles.duePicker,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderRadius: radius.input,
                marginBottom: isPastDueDate ? 6 : 18,
              },
            ]}
          >
            <TouchableOpacity
              testID="create-reminder-preset-minus-1h"
              accessibilityRole="button"
              accessibilityLabel={t('createReminder.presetMinus1h')}
              disabled={!canAdjustEarlier}
              onPress={() => adjustDueDate(-60)}
              activeOpacity={0.75}
              style={[
                styles.dueOffsetButton,
                styles.dueOffsetMinus,
                { borderColor: colors.border, opacity: canAdjustEarlier ? 1 : 0.45 },
              ]}
            >
              <ThemedText style={[styles.dueOffsetText, { color: colors.accentSolid }]}>
                {t('createReminder.presetMinus1h')}
              </ThemedText>
            </TouchableOpacity>

            <View
              style={[
                styles.duePickerCenter,
                { backgroundColor: colors.panel, borderColor: colors.border },
              ]}
            >
              <TouchableOpacity
                testID="create-reminder-date-btn"
                accessibilityRole="button"
                accessibilityLabel={t('createReminder.changeDateA11y')}
                onPress={() =>
                  Platform.OS === 'web' ? openWebDueDateInput() : setShowDatePicker(true)
                }
                activeOpacity={0.75}
                style={[
                  styles.dueValueButton,
                  styles.dueDateButton,
                  { borderColor: colors.border },
                ]}
              >
                <IconSymbol name="calendar" size={20} color={colors.accentSolid} />
                <ThemedText
                  testID="create-reminder-due-date-value"
                  numberOfLines={1}
                  style={[
                    styles.dueValueText,
                    { color: colors.text, fontFamily: fonts.bodyBold },
                  ]}
                >
                  {dueDateDisplay.dateLabel}
                </ThemedText>
              </TouchableOpacity>

              <TouchableOpacity
                testID="create-reminder-time-btn"
                accessibilityRole="button"
                accessibilityLabel={t('createReminder.changeTimeA11y')}
                onPress={() =>
                  Platform.OS === 'web' ? openWebDueDateInput() : setShowTimePicker(true)
                }
                activeOpacity={0.75}
                style={styles.dueValueButton}
              >
                <IconSymbol name="clock" size={20} color={colors.accentSolid} />
                <ThemedText
                  testID="create-reminder-due-time-value"
                  style={[
                    styles.dueValueText,
                    { color: colors.text, fontFamily: fonts.bodyBold },
                  ]}
                >
                  {dueDateDisplay.timeLabel}
                </ThemedText>
                {relativeTimeLabel && (
                  <View
                    testID="create-reminder-due-relative"
                    style={[
                      styles.relativePill,
                      { backgroundColor: colors.accentSolid, borderRadius: radius.pill },
                    ]}
                  >
                    <ThemedText
                      style={[
                        styles.relativePillText,
                        { color: colors.paper, fontFamily: fonts.bodyBold },
                      ]}
                    >
                      {relativeTimeLabel}
                    </ThemedText>
                  </View>
                )}
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              testID="create-reminder-preset-in-1h"
              accessibilityRole="button"
              accessibilityLabel={t('createReminder.presetIn1h')}
              onPress={() => adjustDueDate(60)}
              activeOpacity={0.75}
              style={[styles.dueOffsetButton, styles.dueOffsetPlus, { borderColor: colors.border }]}
            >
              <ThemedText style={[styles.dueOffsetText, { color: colors.accentSolid }]}>
                {t('createReminder.presetIn1h')}
              </ThemedText>
            </TouchableOpacity>
          </View>

          {Platform.OS === 'web' ? (
            // @ts-ignore: React Native Web supports standard HTML input elements
            <input
              id="create-reminder-due-date-input"
              type="datetime-local"
              min={toLocalISOString(new Date())}
              aria-label={t('createReminder.changeTimeA11y')}
              style={{
                padding: '12px 14px',
                borderRadius: radius.input,
                border: `1px solid ${colors.border}`,
                backgroundColor: colors.surface,
                color: colors.text,
                marginBottom: isPastDueDate ? 6 : 18,
                fontSize: 14,
                fontFamily: fonts.body,
                width: '100%',
                boxSizing: 'border-box',
              }}
              value={toLocalISOString(date)}
              onChange={(e: any) => {
                const newDate = new Date(e.target.value);
                if (!isNaN(newDate.getTime())) {
                  newDate.setSeconds(0, 0);
                  setDate(newDate);
                }
              }}
            />
          ) : (
            <>
              {showDatePicker && (
                <DateTimePicker
                  testID="dateTimePicker"
                  value={date}
                  mode="date"
                  minimumDate={new Date()}
                  is24Hour={true}
                  onChange={onChangeDate}
                />
              )}

              {showTimePicker && (
                <DateTimePicker
                  testID="timePicker"
                  value={date}
                  mode="time"
                  is24Hour={true}
                  onChange={onChangeTime}
                />
              )}
            </>
          )}

          {isPastDueDate && (
            <ThemedText
              testID="create-reminder-past-date-error"
              style={[styles.pastDateError, { color: colors.danger, fontFamily: fonts.body }]}
            >
              {t('createReminder.alertPastDate')}
            </ThemedText>
          )}

          <ThemedText style={[styles.label, { fontFamily: fonts.bodyBold }]}>
            {t('createReminder.severityLabel')}
          </ThemedText>
          <View style={styles.severityContainer}>
            {(['Low', 'Medium', 'High'] as const).map((s) => {
              const sTheme = getSeverityTheme(s, colors);
              const isActive = severity === s;
              return (
                <TouchableOpacity
                  key={s}
                  style={[
                    styles.severityBtn,
                    {
                      backgroundColor: isActive ? sTheme.activeBg : colors.surface,
                      borderRadius: radius.pill,
                    },
                  ]}
                  onPress={() => setSeverity(s)}
                  activeOpacity={0.82}
                >
                  <View
                    style={[
                      styles.severityDot,
                      { backgroundColor: isActive ? sTheme.activeText : sTheme.dot },
                    ]}
                  />
                  <ThemedText
                    style={[
                      styles.severityLabel,
                      {
                        color: isActive ? sTheme.activeText : colors.text,
                        fontFamily: fonts.body,
                      },
                    ]}
                  >
                    {t(`createReminder.severity${s}`)}
                  </ThemedText>
                </TouchableOpacity>
              );
            })}
          </View>

          <ThemedText style={[styles.label, { fontFamily: fonts.bodyBold }]}>
            {t('createReminder.selectFriendLabel')}
          </ThemedText>
          <View style={styles.friendsList}>
            {friends.map((friend) => {
              const isSelected = selectedFriendId === friend.id;
              return (
                <TouchableOpacity
                  key={friend.id}
                  testID={`create-reminder-friend-${friend.username}`}
                  style={[
                    styles.friendItem,
                    {
                      backgroundColor: isSelected ? colors.accentSolid : colors.surface,
                      borderRadius: radius.pill,
                    },
                  ]}
                  onPress={() => setSelectedFriendId(friend.id)}
                  activeOpacity={0.82}
                >
                  <ThemedText style={isSelected ? { color: colors.paper } : undefined}>
                    {friend.username}
                  </ThemedText>
                </TouchableOpacity>
              );
            })}
            {friends.length === 0 && (
              <ThemedText style={{ color: colors.textMuted }}>{t('createReminder.noFriends')}</ThemedText>
            )}
          </View>

          <View style={styles.spacer} />

          {limitError && (
            <View
              testID="create-reminder-limit-error"
              style={[
                styles.limitErrorBanner,
                {
                  backgroundColor: colors.isDark
                    ? 'rgba(248, 113, 113, 0.14)'
                    : 'rgba(185, 28, 28, 0.08)',
                  borderColor: colors.danger,
                  borderRadius: radius.input,
                },
              ]}
            >
              <ThemedText
                style={[
                  styles.limitErrorText,
                  { color: colors.danger, fontFamily: fonts.bodyBold },
                ]}
              >
                {limitError}
              </ThemedText>
            </View>
          )}

          <AppButton
            testID="create-reminder-submit"
            title={loading ? t('createReminder.creating') : t('createReminder.send')}
            onPress={createReminder}
            disabled={loading}
            variant="primary"
          />
        </View>
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
    alignItems: 'center',
  },
  formCard: {
    width: '100%',
    maxWidth: 640,
    padding: 28,
  },
  header: {
    fontSize: 32,
    lineHeight: 36,
    marginBottom: 20,
  },
  label: {
    marginBottom: 8,
    fontWeight: '600',
    fontSize: 14,
  },
  input: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginBottom: 18,
    fontSize: 15,
  },
  multilineInput: {
    minHeight: 84,
    textAlignVertical: 'top',
  },
  severityContainer: {
    flexDirection: 'row',
    marginBottom: 18,
    gap: 10,
  },
  severityBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
  },
  severityDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  severityLabel: {
    fontWeight: '500',
    fontSize: 14,
  },
  friendsList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 20,
  },
  friendItem: {
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  spacer: {
    height: 12,
  },
  limitErrorBanner: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    marginBottom: 14,
  },
  limitErrorText: {
    fontSize: 13,
    lineHeight: 19,
  },
  duePicker: {
    width: '100%',
    minHeight: 88,
    flexDirection: 'row',
    alignItems: 'stretch',
    borderWidth: 1,
    overflow: 'hidden',
  },
  dueOffsetButton: {
    width: 58,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  dueOffsetMinus: {
    borderRightWidth: 1,
  },
  dueOffsetPlus: {
    borderLeftWidth: 1,
  },
  dueOffsetText: {
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
  },
  duePickerCenter: {
    flex: 1,
    minWidth: 0,
    borderLeftWidth: 0,
    borderRightWidth: 0,
  },
  dueValueButton: {
    minHeight: 43,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 6,
  },
  dueDateButton: {
    borderBottomWidth: 1,
  },
  dueValueText: {
    fontSize: 15,
    flexShrink: 1,
  },
  relativePill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    marginLeft: 2,
  },
  relativePillText: {
    fontSize: 11,
    lineHeight: 15,
  },
  pastDateError: {
    fontSize: 13,
    marginBottom: 14,
  },
  photoButtonsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 18,
  },
  photoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
  },
  photoBtnText: {
    fontSize: 14,
    fontWeight: '500',
  },
  photoPreviewWrap: {
    position: 'relative',
    width: '100%',
    height: 160,
    borderWidth: 1,
    overflow: 'hidden',
    marginBottom: 18,
  },
  photoPreview: {
    width: '100%',
    height: '100%',
  },
  removePhotoBtn: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(0, 0, 0, 0.66)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
