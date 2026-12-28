import { useTranslation } from 'react-i18next';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { useAppTheme } from '@/context/ThemeContext';
import {
  FREE_PLAN_DEFAULTS,
  getQuotaProgressRatio,
  getQuotaTone,
  type ReminderLimits,
} from '@/utils/reminderLimits';

export interface AccountLimitsCardProps {
  limits: ReminderLimits | null;
  loading?: boolean;
}

interface QuotaMeterRowProps {
  label: string;
  used: number;
  limit: number;
  countTestID: string;
  barTestID: string;
  barFillTestID: string;
}

function QuotaMeterRow({
  label,
  used,
  limit,
  countTestID,
  barTestID,
  barFillTestID,
}: QuotaMeterRowProps) {
  const { colors, radius, fonts } = useAppTheme();
  const ratio = getQuotaProgressRatio(used, limit);
  const tone = getQuotaTone(used, limit);

  const barColor =
    tone === 'danger'
      ? colors.danger
      : tone === 'warning'
        ? colors.warning
        : colors.accentSolid;

  return (
    <View style={styles.meterGroup}>
      <View style={styles.metricRow}>
        <Text
          style={[
            styles.metricLabel,
            { color: colors.text, fontFamily: fonts.body },
          ]}
        >
          {label}
        </Text>
        <Text
          testID={countTestID}
          style={[
            styles.metricValue,
            { color: colors.text, fontFamily: fonts.bodyBold },
          ]}
        >
          {`${used} / ${limit}`}
        </Text>
      </View>

      <View
        testID={barTestID}
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: limit, now: used }}
        style={[
          styles.progressTrack,
          {
            backgroundColor: colors.surface,
            borderRadius: radius.pill,
          },
        ]}
      >
        <View
          testID={barFillTestID}
          style={[
            styles.progressFill,
            {
              width: `${Math.round(ratio * 1000) / 10}%`,
              backgroundColor: barColor,
              borderRadius: radius.pill,
            },
          ]}
        />
      </View>
    </View>
  );
}

/**
 * Displays the user's current plan badge and free-plan limits for active reminders,
 * total reminder quota, and accepted friends.
 */
export function AccountLimitsCard({ limits, loading = false }: AccountLimitsCardProps) {
  const { t } = useTranslation();
  const { colors, radius, fonts } = useAppTheme();

  if (!limits && !loading) {
    return null;
  }

  const activeUsed = limits?.active_reminders_used ?? 0;
  const activeLimit = limits?.active_reminders_limit ?? FREE_PLAN_DEFAULTS.activeRemindersLimit;
  const quotaUsed = limits?.reminder_quota_used ?? 0;
  const quotaLimit = limits?.reminder_quota_limit ?? FREE_PLAN_DEFAULTS.reminderQuotaLimit;
  const friendsUsed = limits?.friends_used ?? 0;
  const friendsLimit = limits?.friends_limit ?? FREE_PLAN_DEFAULTS.friendsLimit;

  const badgeBg = colors.isDark
    ? 'rgba(74, 143, 232, 0.18)'
    : 'rgba(30, 109, 172, 0.12)';

  return (
    <View
      testID="profile-account-limits-card"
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
      <View style={styles.headerRow}>
        <View style={styles.headerText}>
          <ThemedText style={[styles.title, { fontFamily: fonts.bodyBold }]}>
            {t('profile.accountLimits.title')}
          </ThemedText>
          <Text
            style={[
              styles.subtitle,
              { color: colors.textMuted, fontFamily: fonts.body },
            ]}
          >
            {t('profile.accountLimits.subtitle')}
          </Text>
        </View>

        <View
          testID="profile-limits-plan-badge"
          style={[
            styles.planBadge,
            {
              backgroundColor: badgeBg,
              borderRadius: radius.pill,
            },
          ]}
        >
          <Text
            style={[
              styles.planBadgeText,
              { color: colors.accent, fontFamily: fonts.bodyBold },
            ]}
          >
            {t('profile.accountLimits.freePlan')}
          </Text>
        </View>
      </View>

      {loading && !limits ? (
        <View style={styles.loadingRow}>
          <ActivityIndicator size="small" color={colors.accent} />
        </View>
      ) : (
        <>
          <QuotaMeterRow
            label={t('profile.accountLimits.activeReminders')}
            used={activeUsed}
            limit={activeLimit}
            countTestID="profile-limits-reminders-count"
            barTestID="profile-limits-reminders-bar"
            barFillTestID="profile-limits-reminders-bar-fill"
          />

          <QuotaMeterRow
            label={t('profile.accountLimits.reminderQuota')}
            used={quotaUsed}
            limit={quotaLimit}
            countTestID="profile-limits-quota-count"
            barTestID="profile-limits-quota-bar"
            barFillTestID="profile-limits-quota-bar-fill"
          />

          <QuotaMeterRow
            label={t('profile.accountLimits.friends')}
            used={friendsUsed}
            limit={friendsLimit}
            countTestID="profile-limits-friends-count"
            barTestID="profile-limits-friends-bar"
            barFillTestID="profile-limits-friends-bar-fill"
          />

          <Text
            style={[
              styles.helperText,
              { color: colors.textMuted, fontFamily: fonts.body },
            ]}
          >
            {t('profile.accountLimits.helper')}
          </Text>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 14,
    marginBottom: 10,
    gap: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  headerText: {
    flex: 1,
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
  planBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    flexShrink: 0,
  },
  planBadgeText: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600',
  },
  loadingRow: {
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  meterGroup: {
    gap: 6,
  },
  metricRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  metricLabel: {
    fontSize: 14,
    lineHeight: 20,
    flex: 1,
  },
  metricValue: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '700',
  },
  progressTrack: {
    width: '100%',
    height: 8,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
  },
  helperText: {
    fontSize: 12,
    lineHeight: 17,
  },
});
