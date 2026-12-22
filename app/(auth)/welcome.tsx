import { GoogleSignin, isErrorWithCode, statusCodes } from '@react-native-google-signin/google-signin';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Animated,
  Image,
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
import { PlayCardEmblem, PlayWorldClouds } from '@/components/play-world';
import { StyleToggle, ThemeToggle } from '@/components/theme-toggle';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { useAuth } from '@/context/AuthContext';
import { useAppTheme } from '@/context/ThemeContext';
import { getWebPageUrl } from '@/utils/legalLinks';

type WelcomeTab = 'login' | 'about';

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
  const { signIn, user, isLoading } = useAuth();
  const router = useRouter();
  const { tab } = useLocalSearchParams<{ tab?: string }>();
  const { width } = useWindowDimensions();
  const { t, i18n } = useTranslation();
  const { colors, radius, fonts, typography, styleId } = useAppTheme();
  const insets = useSafeAreaInsets();

  const isNarrow = width < 380;
  const sideInset = isNarrow ? 16 : 20;
  const deckWidth = Math.max(244, Math.min(width - 88, 340));

  const [activeTab, setActiveTab] = useState<WelcomeTab>(tab === 'about' ? 'about' : 'login');
  const [activeIndex, setActiveIndex] = useState(0);
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const slideAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (tab === 'about') {
      setActiveTab('about');
    } else if (tab === 'login') {
      setActiveTab('login');
    }
  }, [tab]);

  useEffect(() => {
    GoogleSignin.configure({
      webClientId: process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID,
      offlineAccess: true,
    });
  }, []);

  useEffect(() => {
    if (user) {
      router.replace('/(tabs)');
    }
  }, [user, router]);

  const handleGoogleSignIn = async () => {
    try {
      await GoogleSignin.hasPlayServices();
      const userInfo = await GoogleSignin.signIn();
      console.log('Google Auth Response:', JSON.stringify(userInfo, null, 2));

      if (userInfo.data?.idToken) {
        signIn(userInfo.data.idToken);
      } else {
        console.error('No ID token found in response');
      }
    } catch (error) {
      if (isErrorWithCode(error)) {
        switch (error.code) {
          case statusCodes.SIGN_IN_CANCELLED:
            console.log('User cancelled the login flow');
            break;
          case statusCodes.IN_PROGRESS:
            console.log('Operation (e.g. sign in) is in progress already');
            break;
          case statusCodes.PLAY_SERVICES_NOT_AVAILABLE:
            console.log('Play services not available or outdated');
            break;
          default:
            console.error('Some other error happened:', error);
        }
      } else {
        console.error('An non-recoverable error happened:', error);
      }
    }
  };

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

  const getStepDotColor = (slideBg: string, slideStep: string, idx: number) => {
    if (styleId === 'sofi') {
      if (idx === 2) return slideStep;
      if (colors.isDark && idx === 0) return colors.accent;
      return slideBg;
    }
    if (slideBg === colors.panel) return colors.accentSolid;
    if (colors.isDark && idx === 0) return colors.text;
    return slideBg;
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.heroStage }]}>
      <PlayWorldClouds cloudColor={colors.art.cloud} />

      {/* Top Controls: Style/Theme capsule + 2-tab segmented switcher */}
      <View
        style={[
          styles.topChrome,
          {
            paddingTop: insets.top + 8,
            paddingHorizontal: sideInset,
          },
        ]}
      >
        <View style={styles.floatingHeader}>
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

        <View
          accessibilityRole="tablist"
          style={[
            styles.segmentedBar,
            {
              backgroundColor: colors.panel,
              borderRadius: radius.pill,
              borderWidth: 1,
              borderColor: colors.border,
            },
          ]}
        >
          <TouchableOpacity
            onPress={() => setActiveTab('login')}
            activeOpacity={0.85}
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTab === 'login' }}
            style={[
              styles.segmentTab,
              { borderRadius: Math.max(radius.pill - 4, 4) },
              activeTab === 'login' && { backgroundColor: colors.accentSolid },
            ]}
          >
            <Text
              numberOfLines={1}
              style={[
                styles.segmentTabText,
                {
                  fontFamily: activeTab === 'login' ? fonts.bodyBold : fonts.body,
                  color: activeTab === 'login' ? colors.paper : colors.textMuted,
                },
              ]}
            >
              {t('welcome.tabs.login')}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setActiveTab('about')}
            activeOpacity={0.85}
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTab === 'about' }}
            style={[
              styles.segmentTab,
              { borderRadius: Math.max(radius.pill - 4, 4) },
              activeTab === 'about' && { backgroundColor: colors.accentSolid },
            ]}
          >
            <Text
              numberOfLines={1}
              style={[
                styles.segmentTabText,
                {
                  fontFamily: activeTab === 'about' ? fonts.bodyBold : fonts.body,
                  color: activeTab === 'about' ? colors.paper : colors.textMuted,
                },
              ]}
            >
              {t('welcome.tabs.about')}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Main Content Area (ScrollView safety net for large accessibility font scales) */}
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingHorizontal: sideInset,
            paddingTop: activeTab === 'about' ? 12 : 10,
            paddingBottom: Math.max(insets.bottom + 16, 20),
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {activeTab === 'login' ? (
          <View
            style={[
              styles.loginCard,
              {
                backgroundColor: colors.panel,
                borderRadius: radius.card,
                borderWidth: 1,
                borderColor: colors.border,
                paddingHorizontal: isNarrow ? 22 : 32,
                paddingVertical: isNarrow ? 26 : 32,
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
                },
              ]}
            >
              <Image source={require('@/assets/images/logo.png')} style={styles.logo} />
            </View>

            <View
              style={[
                styles.categoryTag,
                {
                  backgroundColor: colors.accentSolid,
                  borderRadius: radius.tag,
                },
              ]}
            >
              <Text
                style={[
                  styles.categoryTagText,
                  { color: colors.paper, fontFamily: fonts.bodyBold },
                ]}
              >
                REMIND ANYONE
              </Text>
            </View>

            <Text
              style={[
                styles.loginTitle,
                {
                  color: colors.text,
                  fontFamily: fonts.display,
                  fontWeight: typography.displayWeight,
                  letterSpacing: typography.letterSpacingDisplay,
                  fontSize: isNarrow ? 26 : 32,
                  lineHeight: isNarrow ? 31 : 38,
                },
              ]}
            >
              {t('login.title')}
            </Text>

            <Text
              style={[
                styles.loginSubtitle,
                {
                  color: colors.textMuted,
                  fontFamily: fonts.body,
                  fontSize: isNarrow ? 14 : 15,
                  lineHeight: isNarrow ? 20 : 22,
                },
              ]}
            >
              {t('login.subtitle')}
            </Text>

            <AppButton
              testID="login-google"
              disabled={isLoading}
              title={isLoading ? t('login.signingIn') : t('login.signInGoogle')}
              onPress={handleGoogleSignIn}
              variant="primary"
            />

            {(__DEV__ || process.env.EXPO_PUBLIC_E2E === 'true') && (
              <AppButton
                testID="login-dev"
                title={t('login.devLogin')}
                onPress={() => signIn('test-token')}
                variant="secondary"
                style={styles.devBtn}
              />
            )}

            <ExternalLink href={getWebPageUrl('/privacy', i18n.language)} style={styles.privacyLink}>
              <Text
                style={[
                  styles.privacyLinkText,
                  { color: colors.textMuted, fontFamily: fonts.body },
                ]}
              >
                {t('legal.privacyPolicy')}
              </Text>
            </ExternalLink>
          </View>
        ) : (
          <View style={styles.aboutWrap}>
            {/* 3-Card Shuffled Deck */}
            <View style={[styles.shuffledDeckWrap, { width: deckWidth }]}>
              {/* Furthest back tilted card */}
              <TouchableOpacity
                onPress={() => selectSlide(back2Index)}
                activeOpacity={0.9}
                accessibilityRole="button"
                accessibilityLabel={`Card ${back2Slide.num}`}
                style={[
                  styles.shuffledBackCard,
                  {
                    zIndex: 1,
                    backgroundColor: back2Slide.bg,
                    borderColor: back2Slide.border,
                    borderWidth: 1,
                    borderRadius: radius.card,
                    transform: [{ translateX: 14 }, { translateY: -10 }, { rotate: '5.5deg' }],
                  },
                ]}
              >
                <Text
                  style={[
                    styles.peekBadgeText,
                    {
                      color: back2Slide.title,
                      fontFamily: fonts.display,
                      top: 10,
                      right: 6,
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
                    zIndex: 2,
                    backgroundColor: back1Slide.bg,
                    borderColor: back1Slide.border,
                    borderWidth: 1,
                    borderRadius: radius.card,
                    transform: [{ translateX: -6 }, { translateY: -18 }, { rotate: '-5deg' }],
                  },
                ]}
              >
                <Text
                  style={[
                    styles.peekBadgeText,
                    {
                      color: back1Slide.title,
                      fontFamily: fonts.display,
                      top: 4,
                      right: 12,
                    },
                  ]}
                >
                  {back1Slide.num}
                </Text>
              </TouchableOpacity>

              {/* Active upright front card */}
              <Animated.View
                style={[
                  styles.deckFrontCard,
                  {
                    zIndex: 3,
                    minHeight: isNarrow ? 388 : 374,
                    backgroundColor: frontSlide.bg,
                    borderColor: frontSlide.border,
                    borderWidth: 1,
                    borderRadius: radius.card,
                    opacity: fadeAnim,
                    transform: [{ translateX: slideAnim }],
                  },
                ]}
              >
                <View style={styles.deckCardTop}>
                  <Text
                    style={[
                      styles.deckCardTitle,
                      {
                        color: frontSlide.title,
                        fontFamily: fonts.bodyBold,
                        fontSize: isNarrow ? 20 : 21,
                        lineHeight: isNarrow ? 25 : 26,
                      },
                    ]}
                  >
                    {t(frontSlide.titleKey).replace(/\n/g, ' ')}
                  </Text>

                  <View style={styles.emblemWrap}>
                    <PlayCardEmblem
                      variant={frontSlide.emblem}
                      size={isNarrow ? 58 : 64}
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
                        fontSize: isNarrow ? 13.5 : 14,
                        lineHeight: isNarrow ? 19 : 20,
                      },
                    ]}
                  >
                    {t(frontSlide.subtitleKey)}
                  </Text>
                </View>

                <View style={styles.deckBullets}>
                  {frontSlide.bullets.map((key, idx) => (
                    <View key={idx} style={styles.deckBulletRow}>
                      <IconSymbol
                        name="checkmark.circle.fill"
                        size={16}
                        color={frontSlide.body}
                      />
                      <Text
                        style={[
                          styles.deckBulletText,
                          {
                            color: frontSlide.body,
                            fontFamily: fonts.body,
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

            {/* Cyclic circular controls + 3-dot step pill */}
            <View style={styles.deckControlsFooter}>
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

              <View
                style={[
                  styles.stepPillBar,
                  {
                    backgroundColor: colors.panel,
                    borderRadius: radius.pill,
                    borderWidth: 1,
                    borderColor: colors.border,
                  },
                ]}
              >
                {slides.map((s, idx) => {
                  const isCurrent = idx === activeIndex;
                  const dotColor = getStepDotColor(s.bg, s.step, idx);
                  return (
                    <TouchableOpacity
                      key={s.id}
                      onPress={() => selectSlide(idx)}
                      activeOpacity={0.8}
                      accessibilityRole="button"
                      accessibilityLabel={`Slide ${s.num}`}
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
            </View>

            {/* Direct CTA to Login tab */}
            <View style={[styles.aboutCtaWrap, { width: deckWidth }]}>
              <AppButton
                testID="welcome-get-started"
                title={t('welcome.getStarted')}
                onPress={() => setActiveTab('login')}
                variant={styleId === 'sofi' && !colors.isDark ? 'secondary' : 'primary'}
              />
            </View>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    overflow: 'hidden',
  },
  topChrome: {
    width: '100%',
    zIndex: 10,
    alignItems: 'center',
    gap: 10,
  },
  floatingHeader: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  navCapsule: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    padding: 5,
  },
  segmentedBar: {
    width: '100%',
    maxWidth: 360,
    flexDirection: 'row',
    padding: 4,
    gap: 4,
  },
  segmentTab: {
    flex: 1,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  segmentTabText: {
    fontSize: 14,
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  scroll: {
    flex: 1,
    width: '100%',
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },

  // Tab 1: Login Card
  loginCard: {
    width: '100%',
    maxWidth: 420,
    alignItems: 'center',
  },
  logoContainer: {
    width: 148,
    height: 148,
    borderRadius: 74,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
    marginBottom: 14,
  },
  logo: {
    width: 130,
    height: 130,
    resizeMode: 'contain',
  },
  categoryTag: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginBottom: 10,
  },
  categoryTagText: {
    fontSize: 11,
    lineHeight: 15,
    fontWeight: '600',
    letterSpacing: 0.9,
    textTransform: 'uppercase',
  },
  loginTitle: {
    textAlign: 'center',
    marginBottom: 8,
  },
  loginSubtitle: {
    fontWeight: '400',
    textAlign: 'center',
    marginBottom: 22,
  },
  devBtn: {
    marginTop: 10,
  },
  privacyLink: {
    marginTop: 14,
    paddingVertical: 4,
  },
  privacyLinkText: {
    fontSize: 13,
    fontWeight: '400',
    textDecorationLine: 'underline',
  },

  // Tab 2: Shuffled Capability Deck
  aboutWrap: {
    width: '100%',
    alignItems: 'center',
  },
  shuffledDeckWrap: {
    position: 'relative',
    marginTop: 22,
  },
  shuffledBackCard: {
    ...StyleSheet.absoluteFillObject,
  },
  peekBadgeText: {
    position: 'absolute',
    fontSize: 13,
    lineHeight: 16,
    fontWeight: '600',
  },
  deckFrontCard: {
    paddingVertical: 20,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  deckCardTop: {
    width: '100%',
    alignItems: 'center',
  },
  deckCardTitle: {
    fontWeight: '600',
    letterSpacing: -0.4,
    textAlign: 'center',
    marginBottom: 12,
  },
  emblemWrap: {
    marginBottom: 12,
  },
  deckCardBody: {
    fontWeight: '400',
    textAlign: 'center',
    marginBottom: 14,
  },
  deckBullets: {
    width: '100%',
    gap: 6,
  },
  deckBulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  deckBulletText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '400',
  },
  deckControlsFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginTop: 18,
  },
  circleControlSmall: {
    width: 38,
    height: 38,
    borderRadius: 19,
    justifyContent: 'center',
    alignItems: 'center',
  },
  stepPillBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 7,
    gap: 6,
  },
  stepHit: {
    padding: 4,
  },
  stepDot: {
    height: 8,
    borderRadius: 4,
  },
  aboutCtaWrap: {
    marginTop: 16,
  },
});
