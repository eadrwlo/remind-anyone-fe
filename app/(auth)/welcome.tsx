import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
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

import { ChromaticHalftone } from '@/components/halftone-pattern';
import { ThemeToggle } from '@/components/theme-toggle';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { Palette, getThemeColors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';

const MOBILE_BREAKPOINT = 768;

const SLIDES = [
  {
    id: '1',
    num: '01',
    icon: 'bell.fill' as const,
    variant: 'brand' as const,
    stageBg: '#1E6DAC',
    stageDot: '#FF5C35',
    stageDotOpacity: 0.85,
    titleKey: 'welcome.slide1.title',
    subtitleKey: 'welcome.slide1.subtitle',
    bullets: [
      { icon: 'checkmark.circle.fill' as const, textKey: 'welcome.slide1.bullet1' },
      { icon: 'checkmark.circle.fill' as const, textKey: 'welcome.slide1.bullet2' },
      { icon: 'checkmark.circle.fill' as const, textKey: 'welcome.slide1.bullet3' },
    ],
  },
  {
    id: '2',
    num: '02',
    icon: 'person.2.fill' as const,
    variant: 'slate' as const,
    stageBg: '#0F2942',
    stageDot: '#3B93DB',
    stageDotOpacity: 0.9,
    titleKey: 'welcome.slide2.title',
    subtitleKey: 'welcome.slide2.subtitle',
    bullets: [
      { icon: 'checkmark.circle.fill' as const, textKey: 'welcome.slide2.bullet1' },
      { icon: 'checkmark.circle.fill' as const, textKey: 'welcome.slide2.bullet2' },
      { icon: 'checkmark.circle.fill' as const, textKey: 'welcome.slide2.bullet3' },
    ],
  },
  {
    id: '3',
    num: '03',
    icon: 'paperplane.fill' as const,
    variant: 'accent' as const,
    stageBg: '#FF5C35',
    stageDot: '#124E82',
    stageDotOpacity: 0.85,
    titleKey: 'welcome.slide3.title',
    subtitleKey: 'welcome.slide3.subtitle',
    bullets: [
      { icon: 'checkmark.circle.fill' as const, textKey: 'welcome.slide3.bullet1' },
      { icon: 'checkmark.circle.fill' as const, textKey: 'welcome.slide3.bullet2' },
      { icon: 'checkmark.circle.fill' as const, textKey: 'welcome.slide3.bullet3' },
    ],
  },
];

type SlideItem = (typeof SLIDES)[number];

function getSlideAccent(variant: SlideItem['variant'], theme: ReturnType<typeof getThemeColors>) {
  if (variant === 'accent') {
    return {
      accentColor: Palette.colors.accent,
      pillBg: Palette.colors.accent,
      iconBg: theme.accentSoft,
    };
  }
  if (variant === 'slate') {
    return {
      accentColor: theme.brandDeep,
      pillBg: Palette.colors.brandDeep,
      iconBg: theme.slateSoft,
    };
  }
  return {
    accentColor: theme.brand,
    pillBg: Palette.colors.brand,
    iconBg: theme.brandSoft,
  };
}

// ─── Stacked 3-card deck with peeking upper-right corners ─────────────────────
function CardDeck({
  activeIndex,
  onSelectIndex,
  fadeAnim,
  slideAnim,
  theme,
  isCompact = false,
}: {
  activeIndex: number;
  onSelectIndex: (index: number) => void;
  fadeAnim: Animated.Value;
  slideAnim: Animated.Value;
  theme: ReturnType<typeof getThemeColors>;
  isCompact?: boolean;
}) {
  const { t } = useTranslation();

  const back2Index = (activeIndex + 2) % SLIDES.length;
  const back1Index = (activeIndex + 1) % SLIDES.length;
  const frontIndex = activeIndex;

  const back2Slide = SLIDES[back2Index];
  const back1Slide = SLIDES[back1Index];
  const frontSlide = SLIDES[frontIndex];

  const back2Accent = getSlideAccent(back2Slide.variant, theme);
  const back1Accent = getSlideAccent(back1Slide.variant, theme);
  const frontAccent = getSlideAccent(frontSlide.variant, theme);

  const offsetLarge = isCompact ? 28 : 40;
  const offsetMid = isCompact ? 14 : 20;

  return (
    <View
      style={[
        styles.deckWrap,
        {
          marginTop: offsetLarge,
          marginRight: offsetLarge,
          maxWidth: isCompact ? undefined : 460,
        },
      ]}
    >
      {/* Furthest back card (peek corner upper-right) */}
      <TouchableOpacity
        activeOpacity={0.9}
        onPress={() => onSelectIndex(back2Index)}
        accessibilityRole="button"
        accessibilityLabel={`Slide ${back2Slide.num}`}
        style={[
          styles.deckBackCard,
          {
            top: -offsetLarge,
            bottom: offsetLarge,
            left: offsetLarge,
            right: -offsetLarge,
            backgroundColor: theme.isDark ? '#1E3150' : '#E8EFF8',
            borderColor: theme.isDark ? '#324B73' : '#CBD8E8',
          },
        ]}
      >
        <Text
          style={[
            styles.peekNum,
            { top: isCompact ? 4 : 8, color: back2Accent.accentColor },
          ]}
        >
          {back2Slide.num}
        </Text>
      </TouchableOpacity>

      {/* Middle card (peek corner upper-right) */}
      <TouchableOpacity
        activeOpacity={0.9}
        onPress={() => onSelectIndex(back1Index)}
        accessibilityRole="button"
        accessibilityLabel={`Slide ${back1Slide.num}`}
        style={[
          styles.deckBackCard,
          {
            top: -offsetMid,
            bottom: offsetMid,
            left: offsetMid,
            right: -offsetMid,
            backgroundColor: theme.isDark ? '#182640' : '#F4F7FC',
            borderColor: theme.isDark ? '#2B4064' : '#D4DFEE',
          },
        ]}
      >
        <Text
          style={[
            styles.peekNum,
            { top: isCompact ? 4 : 8, color: back1Accent.accentColor },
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
            backgroundColor: theme.panel,
            borderColor: theme.border,
            padding: isCompact ? 22 : 28,
            opacity: fadeAnim,
            transform: [{ translateX: slideAnim }],
          },
        ]}
      >
        <View style={styles.frontCardTopRow}>
          <View style={[styles.frontIconBadge, { backgroundColor: frontAccent.iconBg }]}>
            <IconSymbol name={frontSlide.icon} size={24} color={frontAccent.accentColor} />
          </View>
          <View style={[styles.numPill, { backgroundColor: frontAccent.pillBg }]}>
            <Text style={styles.numPillText}>{frontSlide.num}</Text>
          </View>
        </View>

        <Text
          style={[
            styles.frontCardTitle,
            {
              color: theme.text,
              fontSize: isCompact ? 26 : 30,
              lineHeight: isCompact ? 28 : 32,
              minHeight: isCompact ? 56 : 64,
            },
          ]}
        >
          {t(frontSlide.titleKey)}
        </Text>

        <Text
          style={[
            styles.frontCardSubtitle,
            {
              color: theme.textMuted,
              minHeight: isCompact ? 80 : 88,
            },
          ]}
        >
          {t(frontSlide.subtitleKey)}
        </Text>

        <View style={[styles.dottedRule, { borderBottomColor: theme.dottedBorder }]} />

        <View style={styles.bullets}>
          {frontSlide.bullets.map((b, idx) => (
            <View key={idx} style={styles.bulletRow}>
              <IconSymbol name={b.icon} size={18} color={frontAccent.accentColor} />
              <Text style={[styles.bulletText, { color: theme.text }]}>{t(b.textKey)}</Text>
            </View>
          ))}
        </View>
      </Animated.View>
    </View>
  );
}

// ─── Caldera dotted prev/next capsule + step indicators ───────────────────────
function DeckControls({
  activeIndex,
  onPrev,
  onNext,
  onSelectIndex,
  theme,
}: {
  activeIndex: number;
  onPrev: () => void;
  onNext: () => void;
  onSelectIndex: (index: number) => void;
  theme: ReturnType<typeof getThemeColors>;
}) {
  const activeSlide = SLIDES[activeIndex];
  const activeAccent = getSlideAccent(activeSlide.variant, theme);

  return (
    <View
      style={[
        styles.controlsBar,
        { backgroundColor: theme.panel, borderColor: theme.border },
      ]}
    >
      {/* Caldera dotted prev/next capsule */}
      <View style={[styles.arrowCapsule, { borderColor: theme.dottedBorder }]}>
        <TouchableOpacity
          onPress={onPrev}
          activeOpacity={0.75}
          accessibilityRole="button"
          accessibilityLabel="Previous card"
          style={styles.arrowBtn}
        >
          <IconSymbol name="chevron.left" size={22} color={theme.text} />
        </TouchableOpacity>
        <View style={[styles.arrowSeam, { borderLeftColor: theme.dottedBorder }]} />
        <TouchableOpacity
          onPress={onNext}
          activeOpacity={0.75}
          accessibilityRole="button"
          accessibilityLabel="Next card"
          style={styles.arrowBtn}
        >
          <IconSymbol name="chevron.right" size={22} color={theme.text} />
        </TouchableOpacity>
      </View>

      {/* Clickable step dots */}
      <View style={styles.stepIndicators}>
        {SLIDES.map((s, idx) => {
          const isCurrent = idx === activeIndex;
          return (
            <TouchableOpacity
              key={s.id}
              onPress={() => onSelectIndex(idx)}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel={`Slide ${s.num}`}
              style={styles.stepHitArea}
            >
              <View
                style={[
                  styles.stepDot,
                  {
                    width: isCurrent ? 24 : 8,
                    backgroundColor: isCurrent ? activeAccent.accentColor : theme.textMuted,
                    opacity: isCurrent ? 1 : 0.35,
                  },
                ]}
              />
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

// ─── Main Screen with shared cyclic deck state ────────────────────────────────
export default function WelcomeScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { t } = useTranslation();
  const colorScheme = useColorScheme();
  const theme = getThemeColors(colorScheme);

  const [activeIndex, setActiveIndex] = useState(0);
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const slideAnim = useRef(new Animated.Value(0)).current;

  const animateTransition = (direction: 1 | -1) => {
    fadeAnim.setValue(0.88);
    slideAnim.setValue(direction * 16);
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 220,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 220,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const goNext = () => {
    animateTransition(1);
    setActiveIndex((prev) => (prev + 1) % SLIDES.length);
  };

  const goPrev = () => {
    animateTransition(-1);
    setActiveIndex((prev) => (prev - 1 + SLIDES.length) % SLIDES.length);
  };

  const selectSlide = (targetIndex: number) => {
    if (targetIndex === activeIndex) return;
    const forwardDist = (targetIndex - activeIndex + SLIDES.length) % SLIDES.length;
    animateTransition(forwardDist === 1 ? 1 : -1);
    setActiveIndex(targetIndex);
  };

  const activeSlide = SLIDES[activeIndex];
  const primaryCtaBg = activeIndex === 2 ? Palette.colors.brand : Palette.colors.accent;
  const isDesktop = width >= MOBILE_BREAKPOINT;

  if (isDesktop) {
    return (
      <ScrollView
        style={[styles.desktopScroll, { backgroundColor: theme.canvas }]}
        contentContainerStyle={styles.desktopScrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.desktopInner}>
          {/* Floating Top Capsule Bar */}
          <View
            style={[
              styles.floatingNav,
              { backgroundColor: theme.panel, borderColor: theme.border },
            ]}
          >
            <View style={styles.navBrand}>
              <View style={[styles.navLogoCircle, { borderColor: theme.border }]}>
                <Image source={require('@/assets/images/icon.png')} style={styles.navLogoImg} />
              </View>
              <Text style={[styles.navBrandText, { color: theme.text }]}>
                {t('welcome.desktop.appName')}
              </Text>
            </View>

            <View style={styles.navRight}>
              <ThemeToggle compact />
              <View style={[styles.navDottedDivider, { borderLeftColor: theme.dottedBorder }]} />
              <TouchableOpacity
                style={styles.navCta}
                onPress={() => router.replace('/(auth)/login')}
                activeOpacity={0.85}
              >
                <Text style={styles.navCtaText}>{t('welcome.getStarted')}</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Shaped Chromatic Halftone Stage surrounding the Card Deck */}
          <View style={styles.heroStage}>
            <View style={styles.heroGraphicClip}>
              <ChromaticHalftone
                bgColor={activeSlide.stageBg}
                dotColor={activeSlide.stageDot}
                dotOpacity={activeSlide.stageDotOpacity}
              />
            </View>

            {/* Left Column: Upper-left cutout pocket with enlarged logo, headline & CTA */}
            <View style={styles.heroLeftCol}>
              <View
                style={[
                  styles.heroCutoutPocket,
                  { backgroundColor: theme.canvas },
                ]}
              >
                <View style={[styles.heroLogoBadge, { borderColor: theme.border }]}>
                  <Image source={require('@/assets/images/logo.png')} style={styles.heroLogoImg} />
                </View>

                <Text style={[styles.heroHeadline, { color: theme.text }]}>
                  {t('welcome.desktop.appName')}
                </Text>

                <Text style={[styles.heroTagline, { color: theme.textMuted }]}>
                  {t('welcome.desktop.tagline')}
                </Text>

                <TouchableOpacity
                  style={[styles.heroPrimaryBtn, { backgroundColor: primaryCtaBg }]}
                  onPress={() => router.replace('/(auth)/login')}
                  activeOpacity={0.85}
                >
                  <Text style={styles.ctaText}>{t('welcome.getStarted')}</Text>
                  <IconSymbol name="chevron.right" size={18} color={Palette.colors.paper} />
                </TouchableOpacity>
              </View>
            </View>

            {/* Right Column: Surrounded 3-Card Deck + Caldera Controls */}
            <View style={styles.heroRightCol}>
              <CardDeck
                activeIndex={activeIndex}
                onSelectIndex={selectSlide}
                fadeAnim={fadeAnim}
                slideAnim={slideAnim}
                theme={theme}
              />
              <DeckControls
                activeIndex={activeIndex}
                onPrev={goPrev}
                onNext={goNext}
                onSelectIndex={selectSlide}
                theme={theme}
              />
            </View>
          </View>
        </View>
      </ScrollView>
    );
  }

  // Mobile layout
  return (
    <ScrollView
      style={[styles.mobileScroll, { backgroundColor: theme.canvas }]}
      contentContainerStyle={styles.mobileScrollContent}
      showsVerticalScrollIndicator={false}
    >
      {/* Top Header with enlarged logo + ThemeToggle */}
      <View style={styles.mobileHeader}>
        <View style={styles.mobileBrand}>
          <View style={[styles.mobileLogoCircle, { borderColor: theme.border }]}>
            <Image source={require('@/assets/images/icon.png')} style={styles.mobileLogoImg} />
          </View>
          <Text style={[styles.mobileBrandText, { color: theme.text }]}>
            {t('welcome.desktop.appName')}
          </Text>
        </View>
        <ThemeToggle compact />
      </View>

      {/* Dynamic Chromatic Halftone Stage wrapping the 3-card deck */}
      <View style={styles.mobileStage}>
        <ChromaticHalftone
          bgColor={activeSlide.stageBg}
          dotColor={activeSlide.stageDot}
          dotOpacity={activeSlide.stageDotOpacity}
        />

        <CardDeck
          activeIndex={activeIndex}
          onSelectIndex={selectSlide}
          fadeAnim={fadeAnim}
          slideAnim={slideAnim}
          theme={theme}
          isCompact
        />

        <DeckControls
          activeIndex={activeIndex}
          onPrev={goPrev}
          onNext={goNext}
          onSelectIndex={selectSlide}
          theme={theme}
        />
      </View>

      {/* Bottom Primary CTA */}
      <TouchableOpacity
        style={[styles.mobileCta, { backgroundColor: primaryCtaBg }]}
        onPress={() => router.replace('/(auth)/login')}
        activeOpacity={0.85}
      >
        <Text style={styles.ctaText}>{t('welcome.getStarted')}</Text>
        <IconSymbol name="chevron.right" size={18} color={Palette.colors.paper} />
      </TouchableOpacity>
    </ScrollView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  // Desktop
  desktopScroll: {
    flex: 1,
  },
  desktopScrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 24,
    paddingHorizontal: 32,
  },
  desktopInner: {
    width: '100%',
    maxWidth: 1200,
  },
  floatingNav: {
    height: 68,
    borderRadius: Palette.radius.pill,
    borderWidth: 1,
    paddingLeft: 12,
    paddingRight: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  navBrand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  navLogoCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1.5,
    backgroundColor: Palette.colors.paper,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  navLogoImg: {
    width: 40,
    height: 40,
    resizeMode: 'contain',
  },
  navBrandText: {
    fontFamily: Palette.fonts.display,
    fontSize: 24,
    fontWeight: '800',
  },
  navRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  navDottedDivider: {
    width: 1,
    height: 24,
    borderLeftWidth: 1.5,
    borderStyle: 'dotted',
  },
  navCta: {
    height: 44,
    paddingHorizontal: 22,
    borderRadius: Palette.radius.pill,
    backgroundColor: Palette.colors.brand,
    justifyContent: 'center',
    alignItems: 'center',
  },
  navCtaText: {
    fontFamily: Palette.fonts.body,
    fontSize: 15,
    fontWeight: '500',
    color: Palette.colors.paper,
  },

  heroStage: {
    position: 'relative',
    minHeight: 570,
    flexDirection: 'row',
  },
  heroGraphicClip: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 40,
    overflow: 'hidden',
  },
  heroLeftCol: {
    width: '42%',
    justifyContent: 'flex-start',
  },
  heroCutoutPocket: {
    marginTop: -1,
    marginLeft: -1,
    borderBottomRightRadius: 40,
    paddingTop: 8,
    paddingLeft: 4,
    paddingRight: 32,
    paddingBottom: 32,
  },
  heroLogoBadge: {
    width: 104,
    height: 104,
    borderRadius: 52,
    borderWidth: 2,
    backgroundColor: Palette.colors.paper,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
    marginBottom: 18,
  },
  heroLogoImg: {
    width: 90,
    height: 90,
    resizeMode: 'contain',
  },
  heroHeadline: {
    fontFamily: Palette.fonts.display,
    fontSize: 52,
    lineHeight: 52,
    fontWeight: '800',
    marginBottom: 10,
  },
  heroTagline: {
    fontFamily: Palette.fonts.body,
    fontSize: 16,
    lineHeight: 24,
    fontWeight: '500',
    marginBottom: 24,
  },
  heroPrimaryBtn: {
    alignSelf: 'flex-start',
    height: 52,
    paddingHorizontal: 32,
    borderRadius: Palette.radius.pill,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  ctaText: {
    fontFamily: Palette.fonts.body,
    fontSize: 16,
    fontWeight: '500',
    color: Palette.colors.paper,
  },
  heroRightCol: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 36,
    paddingHorizontal: 36,
    gap: 20,
  },

  // Stacked Card Deck
  deckWrap: {
    position: 'relative',
    width: '100%',
  },
  deckBackCard: {
    position: 'absolute',
    borderRadius: Palette.radius.card,
    borderWidth: 1.5,
  },
  peekNum: {
    position: 'absolute',
    right: 14,
    fontFamily: Palette.fonts.display,
    fontSize: 16,
    lineHeight: 18,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  deckFrontCard: {
    borderRadius: Palette.radius.card,
    borderWidth: 1.5,
  },
  frontCardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  frontIconBadge: {
    width: 48,
    height: 48,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  numPill: {
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: Palette.radius.pill,
  },
  numPillText: {
    fontFamily: Palette.fonts.display,
    fontSize: 17,
    lineHeight: 19,
    fontWeight: '800',
    color: Palette.colors.paper,
    letterSpacing: 0.4,
  },
  frontCardTitle: {
    fontFamily: Palette.fonts.display,
    fontWeight: '800',
    marginBottom: 10,
  },
  frontCardSubtitle: {
    fontFamily: Palette.fonts.body,
    fontSize: 14.5,
    lineHeight: 22,
    fontWeight: '500',
  },
  dottedRule: {
    borderBottomWidth: 1.5,
    borderStyle: 'dotted',
    marginVertical: 16,
  },
  bullets: {
    gap: 10,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  bulletText: {
    flex: 1,
    fontFamily: Palette.fonts.body,
    fontSize: 13.5,
    lineHeight: 19,
    fontWeight: '500',
  },

  // Deck Controls Capsule
  controlsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderRadius: Palette.radius.pill,
    borderWidth: 1,
    paddingVertical: 6,
    paddingLeft: 6,
    paddingRight: 16,
  },
  arrowCapsule: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: Palette.radius.pill,
    borderWidth: 1.5,
    borderStyle: 'dotted',
    height: 44,
    paddingHorizontal: 4,
  },
  arrowBtn: {
    width: 40,
    height: 36,
    justifyContent: 'center',
    alignItems: 'center',
  },
  arrowSeam: {
    width: 1,
    height: 22,
    borderLeftWidth: 1.5,
    borderStyle: 'dotted',
  },
  stepIndicators: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  stepHitArea: {
    paddingVertical: 6,
    paddingHorizontal: 3,
  },
  stepDot: {
    height: 8,
    borderRadius: 4,
  },

  // Mobile
  mobileScroll: {
    flex: 1,
  },
  mobileScrollContent: {
    flexGrow: 1,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 28,
    justifyContent: 'space-between',
  },
  mobileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  mobileBrand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  mobileLogoCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 1.5,
    backgroundColor: Palette.colors.paper,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  mobileLogoImg: {
    width: 42,
    height: 42,
    resizeMode: 'contain',
  },
  mobileBrandText: {
    fontFamily: Palette.fonts.display,
    fontSize: 24,
    fontWeight: '800',
  },
  mobileStage: {
    borderRadius: Palette.radius.panel,
    overflow: 'hidden',
    paddingTop: 22,
    paddingRight: 18,
    paddingBottom: 20,
    paddingLeft: 18,
    marginVertical: 16,
    gap: 16,
    alignItems: 'center',
  },
  mobileCta: {
    width: '100%',
    height: 52,
    borderRadius: Palette.radius.pill,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
});
