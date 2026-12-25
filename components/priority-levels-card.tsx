import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import type { ThemeColors } from '@/constants/theme';
import { useAppTheme } from '@/context/ThemeContext';
import {
  getPriorityLevelGuides,
  type NotificationSlotKey,
  type ReminderSeverity,
} from '@/utils/notificationSchedule';

function getBadgeColors(severity: ReminderSeverity, colors: ThemeColors) {
  switch (severity) {
    case 'Low':
      return { bg: colors.success, text: colors.paper };
    case 'Medium':
      return { bg: colors.warning, text: colors.warningText };
    case 'High':
      return { bg: colors.danger, text: colors.paper };
  }
}

function formatSlotLabel(
  slotKey: NotificationSlotKey,
  t: (key: string) => string,
): string {
  if (slotKey === '0m') {
    return t('profile.prioritySlotDue');
  }
  if (slotKey === 'overdue5m') {
    return t('profile.prioritySlotOverdue5m');
  }
  return slotKey;
}

/** Informational card explaining Low, Medium, and High reminder notification cadences. */
export function PriorityLevelsCard() {
  const { t } = useTranslation();
  const { colors, radius, fonts } = useAppTheme();
  const guides = getPriorityLevelGuides();

  return (
    <View
      testID="profile-priority-levels-card"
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
      <View style={styles.header}>
        <ThemedText style={[styles.title, { fontFamily: fonts.bodyBold }]}>
          {t('profile.priorityGuideTitle')}
        </ThemedText>
        <Text
          style={[
            styles.subtitle,
            { color: colors.textMuted, fontFamily: fonts.body },
          ]}
        >
          {t('profile.priorityGuideSubtitle')}
        </Text>
      </View>

      <View style={styles.rows}>
        {guides.map((guide, index) => {
          const badgeColors = getBadgeColors(guide.severity, colors);
          const slotLabels = guide.slotKeys.map((slotKey) => formatSlotLabel(slotKey, t));

          return (
            <View
              key={guide.severity}
              testID={`profile-priority-row-${guide.severity}`}
              style={[
                styles.row,
                index > 0 && {
                  borderTopWidth: 1,
                  borderTopColor: colors.border,
                  paddingTop: 12,
                },
              ]}
            >
              <View style={styles.rowTopLine}>
                <View
                  style={[
                    styles.severityBadge,
                    {
                      backgroundColor: badgeColors.bg,
                      borderRadius: radius.tag,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.severityBadgeText,
                      { color: badgeColors.text, fontFamily: fonts.bodyBold },
                    ]}
                  >
                    {t(`createReminder.severity${guide.severity}`)}
                  </Text>
                </View>
                <Text
                  style={[
                    styles.rowTitle,
                    { color: colors.text, fontFamily: fonts.bodyBold },
                  ]}
                >
                  {t(`profile.priority${guide.severity}Title`)}
                </Text>
              </View>

              <Text
                style={[
                  styles.rowDesc,
                  { color: colors.textMuted, fontFamily: fonts.body },
                ]}
              >
                {t(`profile.priority${guide.severity}Desc`)}
              </Text>

              <View style={styles.chipsRow}>
                {guide.isSingleFallback ? (
                  <View
                    style={[
                      styles.chip,
                      {
                        backgroundColor: colors.surface,
                        borderRadius: radius.tag,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        { color: colors.text, fontFamily: fonts.body },
                      ]}
                    >
                      {slotLabels.join(' / ')}
                    </Text>
                  </View>
                ) : (
                  slotLabels.map((label, slotIndex) => (
                    <View
                      key={`${guide.severity}-${guide.slotKeys[slotIndex]}`}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: colors.surface,
                          borderRadius: radius.tag,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          { color: colors.text, fontFamily: fonts.body },
                        ]}
                      >
                        {label}
                      </Text>
                    </View>
                  ))
                )}
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 16,
    marginBottom: 16,
    gap: 12,
  },
  header: {
    gap: 4,
  },
  title: {
    fontWeight: '600',
    fontSize: 15,
  },
  subtitle: {
    fontSize: 13,
    lineHeight: 18,
  },
  rows: {
    gap: 12,
  },
  row: {
    gap: 6,
  },
  rowTopLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  severityBadge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  severityBadgeText: {
    fontSize: 11,
    lineHeight: 15,
    fontWeight: '600',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  rowTitle: {
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '600',
  },
  rowDesc: {
    fontSize: 13,
    lineHeight: 18,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 2,
  },
  chip: {
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  chipText: {
    fontSize: 12,
    lineHeight: 16,
  },
});
