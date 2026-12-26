import { useTranslation } from 'react-i18next';
import { Image, Platform, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { ExternalLink } from '@/components/external-link';
import { useAppTheme } from '@/context/ThemeContext';

export const GOOGLE_PLAY_URL =
  'https://play.google.com/store/apps/details?id=com.wlodek14a.remindanyonefe';

const MOBILE_BREAKPOINT = 768;

function GooglePlayTriangleIcon({ color, size = 16 }: { color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M4.5 3.4C4.18 3.58 4 3.93 4 4.33V19.67C4 20.07 4.18 20.42 4.5 20.6L13.35 12L4.5 3.4Z"
        fill={color}
      />
      <Path
        d="M16.65 8.8L14.15 11.23L5.92 3.24L16.65 8.8Z"
        fill={color}
        fillOpacity={0.85}
      />
      <Path
        d="M14.15 12.77L16.65 15.2L5.92 20.76L14.15 12.77Z"
        fill={color}
        fillOpacity={0.85}
      />
      <Path
        d="M19.85 11.08L17.55 9.88L14.95 12L17.55 14.12L19.85 12.92C20.55 12.55 20.55 11.45 19.85 11.08Z"
        fill={color}
        fillOpacity={0.92}
      />
    </Svg>
  );
}

/**
 * Web-only showcase card linking to the production Google Play Store listing
 * with a scannable QR code framed on a high-contrast white quiet zone.
 */
export function GooglePlayCard() {
  const { width } = useWindowDimensions();
  const { t } = useTranslation();
  const { colors, radius, fonts, typography } = useAppTheme();

  if (Platform.OS !== 'web') {
    return null;
  }

  const isDesktop = width >= MOBILE_BREAKPOINT;

  return (
    <View
      testID="google-play-card"
      style={[
        styles.card,
        isDesktop ? styles.cardDesktop : styles.cardMobile,
        {
          backgroundColor: colors.panel,
          borderRadius: radius.card,
          borderColor: colors.border,
          paddingVertical: isDesktop ? 26 : 22,
          paddingHorizontal: isDesktop ? 28 : 20,
        },
      ]}
    >
      <View style={[styles.copyCol, isDesktop ? styles.copyColDesktop : styles.copyColMobile]}>
        <View
          style={[
            styles.badge,
            {
              backgroundColor: colors.accentSolid,
              borderRadius: radius.tag,
            },
          ]}
        >
          <Text
            style={[
              styles.badgeText,
              { color: colors.paper, fontFamily: fonts.bodyBold },
            ]}
          >
            {t('googlePlay.badge')}
          </Text>
        </View>

        <Text
          style={[
            styles.title,
            !isDesktop && styles.titleMobile,
            {
              color: colors.text,
              fontFamily: fonts.display,
              fontWeight: typography.displayWeight,
              letterSpacing: typography.letterSpacingDisplay,
            },
          ]}
        >
          {t('googlePlay.title')}
        </Text>

        <Text
          style={[
            styles.subtitle,
            !isDesktop && styles.subtitleMobile,
            { color: colors.textMuted, fontFamily: fonts.body },
          ]}
        >
          {t('googlePlay.subtitle')}
        </Text>

        <ExternalLink
          href={GOOGLE_PLAY_URL}
          accessibilityRole="link"
          accessibilityLabel={t('googlePlay.cta')}
          style={styles.ctaLink}
        >
          <View
            style={[
              styles.ctaButton,
              {
                backgroundColor: colors.primaryBtnBg,
                borderRadius: radius.button,
              },
            ]}
          >
            <GooglePlayTriangleIcon color={colors.primaryBtnText} size={17} />
            <Text
              style={[
                styles.ctaText,
                { color: colors.primaryBtnText, fontFamily: fonts.bodyBold },
              ]}
            >
              {t('googlePlay.cta')}
            </Text>
          </View>
        </ExternalLink>
      </View>

      <View style={styles.qrCol}>
        <View
          style={[
            styles.qrFrame,
            {
              borderColor: colors.border,
              borderRadius: Math.min(radius.panel, 16),
            },
          ]}
        >
          <Image
            source={require('@/assets/images/google-play-qr.png')}
            style={styles.qrImage}
            accessibilityLabel={t('googlePlay.qrAlt')}
          />
        </View>
        <Text
          style={[
            styles.scanHint,
            { color: colors.textMuted, fontFamily: fonts.body },
          ]}
        >
          {t('googlePlay.scanHint')}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '100%',
    maxWidth: 640,
    borderWidth: 1,
    alignItems: 'center',
  },
  cardDesktop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 28,
  },
  cardMobile: {
    flexDirection: 'column',
    gap: 20,
  },
  copyCol: {
    flex: 1,
  },
  copyColDesktop: {
    alignItems: 'flex-start',
  },
  copyColMobile: {
    alignItems: 'center',
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginBottom: 10,
  },
  badgeText: {
    fontSize: 11,
    lineHeight: 15,
    fontWeight: '600',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  title: {
    fontSize: 22,
    lineHeight: 27,
    marginBottom: 8,
  },
  titleMobile: {
    textAlign: 'center',
    fontSize: 20,
    lineHeight: 25,
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 16,
  },
  subtitleMobile: {
    textAlign: 'center',
  },
  ctaLink: {
    textDecorationLine: 'none',
  },
  ctaButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 18,
    paddingVertical: 11,
  },
  ctaText: {
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '600',
    letterSpacing: -0.1,
  },
  qrCol: {
    alignItems: 'center',
    gap: 7,
  },
  qrFrame: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    padding: 8,
  },
  qrImage: {
    width: 118,
    height: 118,
    resizeMode: 'contain',
  },
  scanHint: {
    fontSize: 12,
    lineHeight: 16,
  },
});
