import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Animated,
  Image,
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppButton } from '@/components/app-button';
import { ExternalLink } from '@/components/external-link';
import {
  PlayCardEmblem,
  PlayWorldClouds,
  PlayWorldHeroArt,
} from '@/components/play-world';
import { StyleToggle, ThemeToggle } from '@/components/theme-toggle';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { useAppTheme } from '@/context/ThemeContext';
import { getWebPageUrl } from '@/utils/legalLinks';

const MOBILE_BREAKPOINT = 768;

const SLIDE_META = [
  {
    id: '1',
    num: '01',
    emblem: 'bell' as const,
    titleKey: 'welcome.slide1.title',
    subtitleKey: 'welcome.slide1.subtitle',
    bullets: ['welcome.slide1.bullet1', 'welcome.slide1.bullet2', 'welcome.slide1.bullet3'],
  },
  {
    id: '2',
    num: '02',
    emblem: 'friends' as const,
    titleKey: 'welcome.slide2.title',
    subtitleKey: 'welcome.slide2.subtitle',
    bullets: ['welcome.slide2.bullet1', 'welcome.slide2.bullet2', 'welcome.slide2.bullet3'],
  },
  {
    id: '3',
    num: '03',
    emblem: 'send' as const,
    titleKey: 'welcome.slide3.title',
    subtitleKey: 'welcome.slide3.subtitle',
    bullets: ['welcome.slide3.bullet1', 'welcome.slide3.bullet2', 'welcome.slide3.bullet3'],
  },
];

export default function WelcomeScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { t, i18n } = useTranslation();
  const { colors, radius, fonts } = useAppTheme();
  const insets = useSafeAreaInsets();
  const isDesktop = width >= MOBILE_BREAKPOINT;

  const [activeIndex, setActiveIndex] = useState(0);
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const slideAnim = useRef(new Animated.Value(0)).current;

  const slides = SLIDE_META.map((meta, idx) => ({
    ...meta,
    ...colors.slides[idx],
  }));

  const animateTransition = (direction: 1 | -1) => {
    fadeAnim.setValue(0.9);
    slideAnim.setValue(direction * 18);
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 240,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 240,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const goNext = () => {
    animateTransition(1);
    setActiveIndex((prev) => (prev + 1) % slides.length);
  };

  const goPrev = () => {
    animateTransition(-1);
    setActiveIndex((prev) => (prev - 1 + slides.length) % slides.length);
  };

  const selectSlide = (targetIndex: number) => {
    if (targetIndex === activeIndex) return;
    const dist = (targetIndex - activeIndex + slides.length) % slides.length;
    animateTransition(dist === 1 ? 1 : -1);
    setActiveIndex(targetIndex);
  };

  const back2Index = (activeIndex + 2) % slides.length;
  const back1Index = (activeIndex + 1) % slides.length;
  const back2Slide = slides[back2Index];
  const back1Slide = slides[back1Index];
  const frontSlide = slides[activeIndex];

  const sideInset = isDesktop ? 48 : 16;

  return (
    <ScrollView
      style={[styles.scroll, { backgroundColor: colors.heroStage }]}
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      {/* ─── Chapter 1: Hero Stage ──────────────────────────── */}
      <View style={[styles.stageChapter, { backgroundColor: colors.heroStage }]}>
        <View
          style={[
            styles.heroWorldWrap,
            {
              paddingHorizontal: sideInset,
              paddingTop: isDesktop ? 28 : insets.top + 6,
              paddingBottom: isDesktop ? 48 : 12,
            },
          ]}
        >
          <PlayWorldHeroArt cloudColor={colors.art.cloud} />

          {/* Floating Compact Navigation */}
          <View style={[styles.floatingHeader, { marginBottom: isDesktop ? 40 : 10 }]}>
            <View
              style={[
                styles.navCapsule,
                {
                  backgroundColor: colors.panel,
                  borderRadius: radius.pill,
                  borderWidth: 1,
                  borderColor: colors.border,
                },
              ]}
            >
              <StyleToggle compact />
              <ThemeToggle compact />
            </View>
          </View>

          {/* Centered Introduction Card */}
          <View style={styles.introCardWrap}>
            <View
              style={[
                styles.introCard,
                {
                  backgroundColor: colors.introCardBg,
                  borderRadius: radius.card,
                  borderWidth: 1,
                  borderColor: colors.border,
                  paddingVertical: isDesktop ? 38 : 14,
                  paddingHorizontal: isDesktop ? 32 : 18,
                },
              ]}
            >
              <View
                style={[
                  styles.logoContainer,
                  {
                    backgroundColor: colors.paper,
                    borderWidth: 1,
                    borderColor: colors.border,
                    marginBottom: isDesktop ? 16 : 8,
                  },
                ]}
              >
                <Image source={require('@/assets/images/logo.png')} style={styles.logo} />
              </View>

              {isDesktop && (
                <View
                  style={[
                    styles.categoryTag,
                    {
                      backgroundColor: colors.introTagBg,
                      borderRadius: radius.tag,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.categoryTagText,
                      { color: colors.introTagText, fontFamily: fonts.bodyBold },
                    ]}
                  >
                    REMIND ANYONE
                  </Text>
                </View>
              )}

              <Text
                style={[
                  styles.introBody,
                  {
                    color: colors.introCardBody,
                    fontFamily: fonts.body,
                    fontSize: isDesktop ? 16 : 14,
                    lineHeight: isDesktop ? 23 : 19,
                    marginBottom: isDesktop ? 24 : 12,
                  },
                ]}
              >
                {t('welcome.desktop.tagline')}
              </Text>

              <AppButton
                title={t('welcome.getStarted')}
                onPress={() => router.replace('/(auth)/login')}
                variant="primary"
                fullWidth={false}
                compact={!isDesktop}
              />
            </View>
          </View>
        </View>

        {/* ─── Chapter 2: Shuffled Capability Deck ────────────────────── */}
        <View
          style={[
            styles.deckChapter,
            {
              paddingHorizontal: sideInset,
              paddingTop: isDesktop ? 24 : 8,
              paddingBottom: isDesktop ? 56 : 28,
            },
          ]}
        >
          <PlayWorldClouds cloudColor={colors.art.cloud} />

          <View style={[styles.deckRow, !isDesktop && styles.deckRowMobile]}>
            {isDesktop && (
              <TouchableOpacity
                onPress={goPrev}
                activeOpacity={0.82}
                accessibilityRole="button"
                accessibilityLabel="Previous card"
                style={[
                  styles.circleControl,
                  {
                    backgroundColor: colors.panel,
                    borderWidth: 1,
                    borderColor: colors.border,
                  },
                ]}
              >
                <IconSymbol name="chevron.left" size={24} color={colors.accent} />
              </TouchableOpacity>
            )}

            <View
              style={[
                styles.shuffledDeckWrap,
                {
                  width: isDesktop ? '100%' : undefined,
                  flex: isDesktop ? undefined : 1,
                  marginTop: isDesktop ? 18 : 10,
                  marginHorizontal: isDesktop ? 0 : 22,
                },
              ]}
            >
              {/* Furthest back tilted card */}
              <TouchableOpacity
                onPress={() => selectSlide(back2Index)}
                activeOpacity={0.9}
                accessibilityRole="button"
                accessibilityLabel={`Card ${back2Slide.num}`}
                style={[
                  styles.shuffledBackCard,
                  {
                    backgroundColor: back2Slide.bg,
                    borderColor: back2Slide.border,
                    borderWidth: 1,
                    borderRadius: radius.card,
                    transform: [
                      { rotate: isDesktop ? '6deg' : '4.5deg' },
                      { translateX: isDesktop ? 30 : 10 },
                      { translateY: isDesktop ? -8 : -6 },
                    ],
                  },
                ]}
              >
                <Text
                  style={[
                    styles.peekBadgeText,
                    {
                      color: back2Slide.title,
                      fontFamily: fonts.display,
                      top: isDesktop ? 14 : 8,
                      right: isDesktop ? 18 : 6,
                      fontSize: isDesktop ? 18 : 13,
                    },
                  ]}
                >
                  {back2Slide.num}
                </Text>
              </TouchableOpacity>

              {/* Middle tilted card */}
              <TouchableOpacity
                onPress={() => selectSlide(back1Index)}
                activeOpacity={0.9}
                accessibilityRole="button"
                accessibilityLabel={`Card ${back1Slide.num}`}
                style={[
                  styles.shuffledBackCard,
                  {
                    backgroundColor: back1Slide.bg,
                    borderColor: back1Slide.border,
                    borderWidth: 1,
                    borderRadius: radius.card,
                    transform: [
                      { rotate: isDesktop ? '-5deg' : '-4deg' },
                      { translateX: isDesktop ? -26 : -10 },
                      { translateY: isDesktop ? -4 : -3 },
                    ],
                  },
                ]}
              >
                <Text
                  style={[
                    styles.peekBadgeText,
                    {
                      color: back1Slide.title,
                      fontFamily: fonts.display,
                      top: isDesktop ? 14 : 4,
                      right: isDesktop ? 18 : 10,
                      fontSize: isDesktop ? 18 : 13,
                    },
                  ]}
                >
                  {back1Slide.num}
                </Text>
              </TouchableOpacity>

              {/* Active front card */}
              <Animated.View
                style={[
                  styles.deckFrontCard,
                  {
                    backgroundColor: frontSlide.bg,
                    borderColor: frontSlide.border,
                    borderWidth: 1,
                    borderRadius: radius.card,
                    paddingVertical: isDesktop ? 42 : 16,
                    paddingHorizontal: isDesktop ? 36 : 18,
                    opacity: fadeAnim,
                    transform: [{ translateX: slideAnim }],
                  },
                ]}
              >
                <Text
                  style={[
                    styles.deckCardTitle,
                    {
                      color: frontSlide.title,
                      fontFamily: fonts.bodyBold,
                      fontSize: isDesktop ? 25 : 19,
                      lineHeight: isDesktop ? 30 : 23,
                      marginBottom: isDesktop ? 20 : 10,
                    },
                  ]}
                >
                  {t(frontSlide.titleKey).replace(/\n/g, ' ')}
                </Text>

                <View style={[styles.emblemWrap, { marginBottom: isDesktop ? 20 : 10 }]}>
                  <PlayCardEmblem
                    variant={frontSlide.emblem}
                    size={isDesktop ? 84 : 48}
                    bgColor={frontSlide.emblemBg}
                    primaryColor={frontSlide.emblemPrimary}
                    secondaryColor={frontSlide.emblemSecondary}
                  />
                </View>

                <Text
                  style={[
                    styles.deckCardBody,
                    {
                      color: frontSlide.body,
                      fontFamily: fonts.body,
                      fontSize: isDesktop ? 15 : 13,
                      lineHeight: isDesktop ? 22 : 18,
                      marginBottom: isDesktop ? 20 : 10,
                    },
                  ]}
                >
                  {t(frontSlide.subtitleKey)}
                </Text>

                <View style={[styles.deckBullets, { gap: isDesktop ? 8 : 5 }]}>
                  {frontSlide.bullets.map((key, idx) => (
                    <View key={idx} style={styles.deckBulletRow}>
                      <IconSymbol
                        name="checkmark.circle.fill"
                        size={isDesktop ? 17 : 15}
                        color={frontSlide.body}
                      />
                      <Text
                        style={[
                          styles.deckBulletText,
                          {
                            color: frontSlide.body,
                            fontFamily: fonts.body,
                            fontSize: isDesktop ? 14 : 12.5,
                            lineHeight: isDesktop ? 19 : 17,
                          },
                        ]}
                      >
                        {t(key)}
                      </Text>
                    </View>
                  ))}
                </View>
              </Animated.View>
            </View>

            {isDesktop && (
              <TouchableOpacity
                onPress={goNext}
                activeOpacity={0.82}
                accessibilityRole="button"
                accessibilityLabel="Next card"
                style={[
                  styles.circleControl,
                  {
                    backgroundColor: colors.panel,
                    borderWidth: 1,
                    borderColor: colors.border,
                  },
                ]}
              >
                <IconSymbol name="chevron.right" size={24} color={colors.accent} />
              </TouchableOpacity>
            )}
          </View>

          {/* Mobile circular controls + shared step indicators */}
          <View style={[styles.deckControlsFooter, { marginTop: isDesktop ? 28 : 12 }]}>
            {!isDesktop && (
              <TouchableOpacity
                onPress={goPrev}
                activeOpacity={0.82}
                accessibilityRole="button"
                accessibilityLabel="Previous card"
                style={[
                  styles.circleControlSmall,
                  {
                    backgroundColor: colors.panel,
                    borderWidth: 1,
                    borderColor: colors.border,
                  },
                ]}
              >
                <IconSymbol name="chevron.left" size={18} color={colors.accent} />
              </TouchableOpacity>
            )}

            <View
              style={[
                styles.stepPillBar,
                {
                  backgroundColor: colors.panel,
                  borderRadius: radius.pill,
                  borderWidth: 1,
                  borderColor: colors.border,
                  paddingVertical: isDesktop ? 10 : 7,
                  paddingHorizontal: isDesktop ? 14 : 12,
                },
              ]}
            >
              {slides.map((s, idx) => {
                const isCurrent = idx === activeIndex;
                const dotColor = s.bg === colors.panel ? colors.accentSolid : s.bg;
                return (
                  <TouchableOpacity
                    key={s.id}
                    onPress={() => selectSlide(idx)}
                    activeOpacity={0.8}
                    style={styles.stepHit}
                  >
                    <View
                      style={[
                        styles.stepDot,
                        {
                          width: isCurrent ? 26 : 9,
                          backgroundColor: isCurrent ? dotColor : colors.textMuted,
                          opacity: isCurrent ? 1 : 0.35,
                        },
                      ]}
                    />
                  </TouchableOpacity>
                );
              })}
            </View>

            {!isDesktop && (
              <TouchableOpacity
                onPress={goNext}
                activeOpacity={0.82}
                accessibilityRole="button"
                accessibilityLabel="Next card"
                style={[
                  styles.circleControlSmall,
                  {
                    backgroundColor: colors.panel,
                    borderWidth: 1,
                    borderColor: colors.border,
                  },
                ]}
              >
                <IconSymbol name="chevron.right" size={18} color={colors.accent} />
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* ─── Chapter 3: Footer ──────────────────────────────────────── */}
        {Platform.OS === 'web' && (
          <View
            style={[
              styles.footer,
              {
                backgroundColor: colors.panel,
                borderTopColor: colors.border,
                paddingHorizontal: sideInset,
                paddingTop: isDesktop ? 44 : 28,
                paddingBottom: isDesktop ? 36 : Math.max(insets.bottom + 20, 28),
              },
            ]}
          >
            <View
              style={[
                styles.footerInner,
                isDesktop ? styles.footerInnerDesktop : styles.footerInnerMobile,
              ]}
            >
              {/* Brand / Summary Column */}
              <View style={[styles.footerBrandCol, isDesktop && styles.footerBrandColDesktop]}>
                <View style={styles.footerBrandHeader}>
                  <View style={[styles.footerBrandDot, { backgroundColor: colors.accent }]} />
                  <Text
                    style={[
                      styles.footerBrandName,
                      { color: colors.text, fontFamily: fonts.display },
                    ]}
                  >
                    {t('footer.brandName')}
                  </Text>
                </View>
                <Text
                  style={[
                    styles.footerTagline,
                    { color: colors.textMuted, fontFamily: fonts.body },
                  ]}
                >
                  {t('footer.tagline')}
                </Text>
                <Text
                  style={[
                    styles.footerCopyright,
                    { color: colors.textMuted, fontFamily: fonts.body },
                  ]}
                >
                  {t('footer.copyright')}
                </Text>
              </View>

              {/* Product & Legal Columns */}
              <View
                style={[
                  styles.footerLinksGrid,
                  isDesktop ? styles.footerLinksGridDesktop : styles.footerLinksGridMobile,
                ]}
              >
                {/* Product / App Section */}
                <View style={styles.footerCol}>
                  <Text
                    style={[
                      styles.footerColTitle,
                      { color: colors.text, fontFamily: fonts.bodyBold },
                    ]}
                  >
                    {t('footer.productTitle')}
                  </Text>

                  <ExternalLink
                    href={getWebPageUrl('/about', i18n.language)}
                    style={styles.footerLinkItem}
                  >
                    <Text
                      style={[
                        styles.footerLinkText,
                        { color: colors.textMuted, fontFamily: fonts.body },
                      ]}
                    >
                      {t('footer.aboutApp')}
                    </Text>
                  </ExternalLink>

                  <View style={styles.footerComingSoonWrap}>
                    <Text
                      style={[
                        styles.footerLinkText,
                        styles.footerMutedDisabled,
                        { color: colors.textMuted, fontFamily: fonts.body },
                      ]}
                    >
                      {t('footer.androidApp')}
                    </Text>
                    <View
                      style={[
                        styles.comingSoonBadge,
                        {
                          backgroundColor: colors.canvas,
                          borderColor: colors.border,
                          borderRadius: radius.pill,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.comingSoonBadgeText,
                          { color: colors.accent, fontFamily: fonts.bodyBold },
                        ]}
                      >
                        {t('footer.comingSoon')}
                      </Text>
                    </View>
                  </View>
                </View>

                {/* Legal & Support Section */}
                <View style={styles.footerCol}>
                  <Text
                    style={[
                      styles.footerColTitle,
                      { color: colors.text, fontFamily: fonts.bodyBold },
                    ]}
                  >
                    {t('footer.legalTitle')}
                  </Text>

                  <ExternalLink
                    href={getWebPageUrl('/privacy', i18n.language)}
                    style={styles.footerLinkItem}
                  >
                    <Text
                      style={[
                        styles.footerLinkText,
                        { color: colors.textMuted, fontFamily: fonts.body },
                      ]}
                    >
                      {t('legal.privacyPolicy')}
                    </Text>
                  </ExternalLink>

                  <ExternalLink
                    href={getWebPageUrl('/delete-account', i18n.language)}
                    style={styles.footerLinkItem}
                  >
                    <Text
                      style={[
                        styles.footerLinkText,
                        { color: colors.textMuted, fontFamily: fonts.body },
                      ]}
                    >
                      {t('legal.deleteAccount')}
                    </Text>
                  </ExternalLink>

                  <TouchableOpacity
                    onPress={() =>
                      Linking.openURL('mailto:adrianwlodarczykco@gmail.com').catch(() => {})
                    }
                    activeOpacity={0.7}
                    style={styles.footerLinkItem}
                    accessibilityRole="link"
                  >
                    <Text
                      style={[
                        styles.footerContactLabel,
                        { color: colors.textMuted, fontFamily: fonts.body },
                      ]}
                    >
                      {t('footer.contact')}
                    </Text>
                    <Text
                      style={[
                        styles.footerContactEmail,
                        { color: colors.accent, fontFamily: fonts.body },
                      ]}
                    >
                      adrianwlodarczykco@gmail.com
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
  stageChapter: {
    width: '100%',
    flexGrow: 1,
  },
  heroWorldWrap: {
    position: 'relative',
    paddingTop: 28,
    paddingBottom: 48,
    overflow: 'hidden',
  },
  floatingHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginBottom: 40,
    zIndex: 2,
    gap: 12,
  },
  navCapsule: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    padding: 5,
  },
  introCardWrap: {
    alignItems: 'center',
    zIndex: 2,
  },
  introCard: {
    width: '100%',
    maxWidth: 460,
    paddingVertical: 38,
    paddingHorizontal: 32,
    alignItems: 'center',
  },
  logoContainer: {
    width: 156,
    height: 156,
    borderRadius: 78,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
    marginBottom: 16,
  },
  logo: {
    width: 138,
    height: 138,
    resizeMode: 'contain',
  },
  categoryTag: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginBottom: 16,
  },
  categoryTagText: {
    fontSize: 11,
    lineHeight: 15,
    fontWeight: '600',
    letterSpacing: 0.9,
    textTransform: 'uppercase',
  },
  introBody: {
    fontSize: 16,
    lineHeight: 23,
    fontWeight: '400',
    textAlign: 'center',
    marginBottom: 24,
  },

  // Chapter 2: Shuffled capability deck
  deckChapter: {
    position: 'relative',
    paddingTop: 24,
    paddingBottom: 64,
    overflow: 'hidden',
    alignItems: 'center',
  },
  deckRow: {
    width: '100%',
    maxWidth: 960,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 24,
  },
  deckRowMobile: {
    justifyContent: 'center',
  },
  circleControl: {
    width: 52,
    height: 52,
    borderRadius: 26,
    justifyContent: 'center',
    alignItems: 'center',
  },
  circleControlSmall: {
    width: 38,
    height: 38,
    borderRadius: 19,
    justifyContent: 'center',
    alignItems: 'center',
  },
  shuffledDeckWrap: {
    position: 'relative',
    width: '100%',
    maxWidth: 440,
    marginTop: 18,
  },
  shuffledBackCard: {
    ...StyleSheet.absoluteFillObject,
  },
  peekBadgeText: {
    position: 'absolute',
    top: 14,
    right: 18,
    fontSize: 18,
    fontWeight: '600',
  },
  deckFrontCard: {
    alignItems: 'center',
  },
  deckCardTitle: {
    fontSize: 25,
    lineHeight: 30,
    fontWeight: '600',
    letterSpacing: -0.4,
    textAlign: 'center',
    marginBottom: 20,
  },
  emblemWrap: {
    marginBottom: 20,
  },
  deckCardBody: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '400',
    textAlign: 'center',
    marginBottom: 20,
  },
  deckBullets: {
    width: '100%',
    gap: 8,
  },
  deckBulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  deckBulletText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 19,
    fontWeight: '400',
  },
  deckControlsFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginTop: 28,
  },
  stepPillBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 6,
  },
  stepHit: {
    padding: 4,
  },
  stepDot: {
    height: 8,
    borderRadius: 4,
  },
  footer: {
    width: '100%',
    borderTopWidth: 1,
  },
  footerInner: {
    width: '100%',
    maxWidth: 960,
    alignSelf: 'center',
  },
  footerInnerDesktop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 48,
  },
  footerInnerMobile: {
    flexDirection: 'column',
    gap: 28,
  },
  footerBrandCol: {
    gap: 8,
  },
  footerBrandColDesktop: {
    flex: 1.15,
    maxWidth: 320,
  },
  footerBrandHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  footerBrandDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  footerBrandName: {
    fontSize: 17,
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  footerTagline: {
    fontSize: 13,
    lineHeight: 19,
  },
  footerCopyright: {
    fontSize: 12,
    marginTop: 6,
  },
  footerLinksGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  footerLinksGridDesktop: {
    flex: 1.4,
    justifyContent: 'flex-end',
    gap: 56,
  },
  footerLinksGridMobile: {
    justifyContent: 'space-between',
    gap: 24,
  },
  footerCol: {
    minWidth: 140,
    gap: 10,
  },
  footerColTitle: {
    fontSize: 12,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  footerLinkItem: {
    paddingVertical: 2,
  },
  footerLinkText: {
    fontSize: 14,
    lineHeight: 20,
  },
  footerComingSoonWrap: {
    gap: 5,
    alignItems: 'flex-start',
    paddingVertical: 2,
  },
  footerMutedDisabled: {
    opacity: 0.72,
  },
  comingSoonBadge: {
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  comingSoonBadgeText: {
    fontSize: 11,
    lineHeight: 14,
  },
  footerContactLabel: {
    fontSize: 12,
    lineHeight: 16,
  },
  footerContactEmail: {
    fontSize: 13,
    lineHeight: 19,
    textDecorationLine: 'underline',
  },
});
