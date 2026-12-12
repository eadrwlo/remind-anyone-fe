import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Platform, ScrollView, StyleSheet, TextInput, TouchableOpacity, View } from 'react-native';

import { AppButton } from '@/components/app-button';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Palette, getThemeColors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import api from '@/services/api';

interface Friend {
  id: number;
  username: string;
}

const getSeverityTheme = (severity: string, theme: ReturnType<typeof getThemeColors>) => {
  switch (severity) {
    case 'High':
      return {
        activeBg: Palette.colors.accent,
        activeText: Palette.colors.paper,
        dot: Palette.colors.accent,
      };
    case 'Medium':
      return {
        activeBg: theme.amberBg,
        activeText: theme.amberText,
        dot: '#D97706',
      };
    case 'Low':
      return {
        activeBg: Palette.colors.brand,
        activeText: Palette.colors.paper,
        dot: theme.brand,
      };
    default:
      return {
        activeBg: Palette.colors.brand,
        activeText: Palette.colors.paper,
        dot: theme.brand,
      };
  }
};

export default function CreateReminderScreen() {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);

  const [severity, setSeverity] = useState('Medium');
  const [selectedFriendId, setSelectedFriendId] = useState<number | null>(null);

  const [friends, setFriends] = useState<Friend[]>([]);
  const [loading, setLoading] = useState(false);

  const router = useRouter();
  const colorScheme = useColorScheme();
  const theme = getThemeColors(colorScheme);
  const { t } = useTranslation();

  useEffect(() => {
    const now = new Date();
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    setDate(tomorrow);

    fetchFriends();
  }, []);

  const onChangeDate = (event: DateTimePickerEvent, selectedDate?: Date) => {
    if (event.type === 'dismissed') {
      setShowDatePicker(false);
      return;
    }

    const currentDate = selectedDate || date;
    setShowDatePicker(false);
    setDate(currentDate);

    if (Platform.OS === 'android') {
      setShowTimePicker(true);
    }
  };

  const onChangeTime = (event: DateTimePickerEvent, selectedDate?: Date) => {
    if (event.type === 'dismissed') {
      setShowTimePicker(false);
      return;
    }
    const currentDate = selectedDate || date;
    setShowTimePicker(false);
    setDate(currentDate);
  };

  const fetchFriends = async () => {
    try {
      const response = await api.get('/friends/');
      setFriends(response.data);
    } catch (e) {
      console.error(e);
    }
  };

  const createReminder = async () => {
    if (!title || !selectedFriendId) {
      Alert.alert(t('createReminder.alertError'), t('createReminder.alertFillFields'));
      return;
    }

    try {
      setLoading(true);
      await api.post('/reminders/', {
        title,
        description,
        due_date: date.toISOString(),
        severity,
        recipient_id: selectedFriendId,
      });
      router.back();
    } catch (e: any) {
      Alert.alert(t('createReminder.alertError'), e.response?.data?.detail || t('createReminder.alertFailed'));
    } finally {
      setLoading(false);
    }
  };

  const toLocalISOString = (d: Date) => {
    const tzOffset = d.getTimezoneOffset() * 60000;
    const localDate = new Date(d.getTime() - tzOffset);
    return localDate.toISOString().slice(0, 16);
  };

  return (
    <ThemedView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View
          style={[
            styles.formCard,
            { backgroundColor: theme.panel, borderColor: theme.border },
          ]}
        >
          <ThemedText type="title" style={styles.header}>
            {t('createReminder.title')}
          </ThemedText>

          <ThemedText style={styles.label}>{t('createReminder.titleLabel')}</ThemedText>
          <TextInput
            style={[
              styles.input,
              {
                borderColor: theme.dottedBorder,
                backgroundColor: theme.surface,
                color: theme.text,
              },
            ]}
            value={title}
            onChangeText={setTitle}
            placeholder={t('createReminder.titlePlaceholder')}
            placeholderTextColor={theme.textMuted}
          />

          <ThemedText style={styles.label}>{t('createReminder.descriptionLabel')}</ThemedText>
          <TextInput
            style={[
              styles.input,
              styles.multilineInput,
              {
                borderColor: theme.dottedBorder,
                backgroundColor: theme.surface,
                color: theme.text,
              },
            ]}
            value={description}
            onChangeText={setDescription}
            multiline
          />

          <ThemedText style={styles.label}>{t('createReminder.dueDateLabel')}</ThemedText>

          {Platform.OS === 'web' ? (
            // @ts-ignore: React Native Web supports standard HTML input elements
            <input
              type="datetime-local"
              style={{
                padding: '12px 18px',
                borderRadius: 20,
                border: `1.5px dotted ${theme.dottedBorder}`,
                backgroundColor: theme.surface,
                color: theme.text,
                marginBottom: 18,
                fontSize: 15,
                fontFamily: Palette.fonts.body,
                width: '100%',
                boxSizing: 'border-box',
              }}
              value={toLocalISOString(date)}
              onChange={(e: any) => {
                const newDate = new Date(e.target.value);
                if (!isNaN(newDate.getTime())) {
                  setDate(newDate);
                }
              }}
            />
          ) : (
            <View>
              <TouchableOpacity
                onPress={() => setShowDatePicker(true)}
                style={[
                  styles.dateBtn,
                  { borderColor: theme.dottedBorder, backgroundColor: theme.surface },
                ]}
              >
                <ThemedText style={styles.dateBtnText}>{date.toLocaleString()}</ThemedText>
              </TouchableOpacity>

              {showDatePicker && (
                <DateTimePicker
                  testID="dateTimePicker"
                  value={date}
                  mode="date"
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
            </View>
          )}

          <ThemedText style={styles.label}>{t('createReminder.severityLabel')}</ThemedText>
          <View style={styles.severityContainer}>
            {(['Low', 'Medium', 'High'] as const).map((s) => {
              const sTheme = getSeverityTheme(s, theme);
              const isActive = severity === s;
              return (
                <TouchableOpacity
                  key={s}
                  style={[
                    styles.severityBtn,
                    isActive
                      ? { backgroundColor: sTheme.activeBg, borderColor: sTheme.activeBg, borderStyle: 'solid' }
                      : { borderColor: theme.dottedBorder, backgroundColor: 'transparent', borderStyle: 'dotted' },
                  ]}
                  onPress={() => setSeverity(s)}
                  activeOpacity={0.8}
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
                      { color: isActive ? sTheme.activeText : theme.text },
                    ]}
                  >
                    {t(`createReminder.severity${s}`)}
                  </ThemedText>
                </TouchableOpacity>
              );
            })}
          </View>

          <ThemedText style={styles.label}>{t('createReminder.selectFriendLabel')}</ThemedText>
          <View style={styles.friendsList}>
            {friends.map((friend) => {
              const isSelected = selectedFriendId === friend.id;
              return (
                <TouchableOpacity
                  key={friend.id}
                  style={[
                    styles.friendItem,
                    isSelected
                      ? styles.friendItemActive
                      : { borderColor: theme.dottedBorder, borderStyle: 'dotted' },
                  ]}
                  onPress={() => setSelectedFriendId(friend.id)}
                  activeOpacity={0.8}
                >
                  <ThemedText style={isSelected ? styles.friendTextActive : undefined}>
                    {friend.username}
                  </ThemedText>
                </TouchableOpacity>
              );
            })}
            {friends.length === 0 && (
              <ThemedText style={{ color: theme.textMuted }}>{t('createReminder.noFriends')}</ThemedText>
            )}
          </View>

          <View style={styles.spacer} />

          <AppButton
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
    borderRadius: Palette.radius.panel,
    borderWidth: 1,
    padding: 24,
  },
  header: {
    fontSize: 36,
    lineHeight: 38,
    marginBottom: 20,
  },
  label: {
    marginBottom: 8,
    fontFamily: Palette.fonts.bodyBold,
    fontWeight: '700',
    fontSize: 14,
  },
  input: {
    borderWidth: 1.5,
    borderStyle: 'dotted',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 20,
    marginBottom: 18,
    fontFamily: Palette.fonts.body,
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
    paddingVertical: 10,
    borderWidth: 1.5,
    borderRadius: Palette.radius.pill,
  },
  severityDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  severityLabel: {
    fontFamily: Palette.fonts.body,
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
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderWidth: 1.5,
    borderRadius: Palette.radius.pill,
  },
  friendItemActive: {
    backgroundColor: Palette.colors.brand,
    borderColor: Palette.colors.brand,
    borderStyle: 'solid',
  },
  friendTextActive: {
    color: Palette.colors.paper,
  },
  spacer: {
    height: 12,
  },
  dateBtn: {
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderRadius: 20,
    borderWidth: 1.5,
    borderStyle: 'dotted',
    marginBottom: 18,
  },
  dateBtnText: {
    fontSize: 15,
  },
});
