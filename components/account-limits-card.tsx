import { useTranslation } from 'react-i18next';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { useAppTheme } from '@/context/ThemeContext';
import {
  getQuotaProgressRatio,
  getQuotaTone,
  type FriendshipLimits,
} from '@/utils/friendLimits';

export interface AccountLimitsCardProps {
  limits: FriendshipLimits | null;
  loading?: boolean;
}

/**
 * Displays the user's current plan badge and pending outgoing invitation quota usage.
 */
export function AccountLimitsCard({ limits, loading = false }: AccountLimitsCardProps) {
  const { t } = useTranslation();
  const { colors, radius, fonts } = useAppTheme();

  if (!limits && !loading) {
    return null;
  }

  const used = limits?.pending_outgoing_used ?? 0;
  const limit = limits?.pending_outgoing_limit ?? 100;
  const ratio = getQuotaProgressRatio(used, limit);
  const tone = getQuotaTone(used, limit);

  const barColor =
    tone === 'danger'
      ? colors.danger
      : tone === 'warning'
        ? colors.warning
        : colors.accentSolid;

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
          <View style={styles.metricRow}>
            <Text
              style={[
                styles.metricLabel,
                { color: colors.text, fontFamily: fonts.body },
              ]}
            >
              {t('profile.accountLimits.pendingInvitations')}
            </Text>
            <Text
              testID="profile-limits-pending-count"
              style={[
                styles.metricValue,
                { color: colors.text, fontFamily: fonts.bodyBold },
              ]}
            >
              {`${used} / ${limit}`}
            </Text>
          </View>

          <View
            testID="profile-limits-pending-bar"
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
              testID="profile-limits-pending-bar-fill"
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
    padding: 16,
    marginBottom: 16,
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
