import { BRAND_COLORS, BRAND_IDENTITY } from '@universal-ai-learning/shared';
import { useEffect, useRef } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

const OFFICIAL_LOGO = require('../../../web/public/vidya-vigyan-logo.jpg');

interface AnimatedSplashProps {
  onFinish: () => void;
}

const PARTICLES = [
  { top: '18%' as const, left: '16%' as const, size: 6 },
  { top: '26%' as const, left: '80%' as const, size: 8 },
  { top: '70%' as const, left: '20%' as const, size: 5 },
  { top: '76%' as const, left: '78%' as const, size: 7 },
  { top: '44%' as const, left: '12%' as const, size: 4 },
  { top: '38%' as const, left: '86%' as const, size: 5 },
];

export function AnimatedSplash({ onFinish }: AnimatedSplashProps) {
  const bgWave = useRef(new Animated.Value(0)).current;
  const titleOpacity = useRef(new Animated.Value(0)).current;
  const titleTranslate = useRef(new Animated.Value(16)).current;
  const poweredOpacity = useRef(new Animated.Value(0)).current;
  const logoScale = useRef(new Animated.Value(0.85)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const glowOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let active = true;
    let timeoutId: ReturnType<typeof setTimeout> | null = null;

    AccessibilityInfo.isReduceMotionEnabled()
      .then((reduceMotion) => {
        if (!active) return;

        if (reduceMotion) {
          bgWave.setValue(1);
          titleOpacity.setValue(1);
          titleTranslate.setValue(0);
          poweredOpacity.setValue(1);
          logoOpacity.setValue(1);
          logoScale.setValue(1);
          glowOpacity.setValue(1);
          timeoutId = setTimeout(onFinish, 850);
          return;
        }

        Animated.sequence([
          Animated.timing(bgWave, {
            toValue: 1,
            duration: 350,
            useNativeDriver: true,
          }),
          Animated.parallel([
            Animated.timing(titleOpacity, {
              toValue: 1,
              duration: 500,
              useNativeDriver: true,
            }),
            Animated.timing(titleTranslate, {
              toValue: 0,
              duration: 500,
              useNativeDriver: true,
            }),
          ]),
          Animated.timing(poweredOpacity, {
            toValue: 1,
            duration: 320,
            useNativeDriver: true,
          }),
          Animated.parallel([
            Animated.timing(logoOpacity, {
              toValue: 1,
              duration: 450,
              useNativeDriver: true,
            }),
            Animated.spring(logoScale, {
              toValue: 1,
              friction: 6,
              useNativeDriver: true,
            }),
          ]),
          Animated.timing(glowOpacity, {
            toValue: 1,
            duration: 450,
            useNativeDriver: true,
          }),
        ]).start(({ finished }) => {
          if (finished && active) {
            timeoutId = setTimeout(onFinish, 500);
          }
        });
      })
      .catch(() => {
        if (active) timeoutId = setTimeout(onFinish, 800);
      });

    return () => {
      active = false;
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, [
    bgWave,
    glowOpacity,
    logoOpacity,
    logoScale,
    onFinish,
    poweredOpacity,
    titleOpacity,
    titleTranslate,
  ]);

  return (
    <View style={styles.container} accessibilityLabel="Animated brand introduction">
      <Animated.View style={[styles.particlesLayer, { opacity: bgWave }]} pointerEvents="none">
        <View style={styles.ambientHalo} />
        {PARTICLES.map((p, i) => (
          <View
            key={i}
            style={[
              styles.particle,
              { top: p.top, left: p.left, width: p.size, height: p.size },
            ]}
          />
        ))}
      </Animated.View>

      <View style={styles.centerContent}>
        <Animated.Text
          style={[
            styles.title,
            {
              opacity: titleOpacity,
              transform: [{ translateY: titleTranslate }],
            },
          ]}
        >
          {BRAND_IDENTITY.brandMarkTitle}
        </Animated.Text>

        <Animated.Text style={[styles.poweredBy, { opacity: poweredOpacity }]}>
          {BRAND_IDENTITY.poweredByProduct}
        </Animated.Text>

        <Animated.View
          style={[
            styles.logoRing,
            {
              opacity: logoOpacity,
              transform: [{ scale: logoScale }],
            },
          ]}
        >
          <Image
            source={OFFICIAL_LOGO}
            style={styles.logoImage}
            resizeMode="contain"
            accessibilityLabel="VIDYA × VIGYAN official logo"
          />
        </Animated.View>

        <Animated.Text style={[styles.brandGlowText, { opacity: glowOpacity }]}>
          {BRAND_IDENTITY.taglineFull}
        </Animated.Text>
      </View>

      <Pressable
        onPress={onFinish}
        accessibilityRole="button"
        accessibilityLabel="Skip intro animation"
        style={styles.skipBtn}
      >
        <Text style={styles.skipText}>Skip →</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: BRAND_COLORS.navyPrimary,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  particlesLayer: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ambientHalo: {
    width: 280,
    height: 280,
    borderRadius: 140,
    backgroundColor: 'rgba(59, 130, 246, 0.14)',
  },
  particle: {
    position: 'absolute',
    borderRadius: 99,
    backgroundColor: 'rgba(197, 215, 255, 0.4)',
  },
  centerContent: {
    alignItems: 'center',
  },
  title: {
    color: BRAND_COLORS.white,
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: 1.5,
    textAlign: 'center',
  },
  poweredBy: {
    color: BRAND_COLORS.saffron,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.2,
    marginTop: 8,
    textAlign: 'center',
  },
  logoRing: {
    width: 136,
    height: 136,
    borderRadius: 20,
    marginTop: 18,
    borderWidth: 2,
    borderColor: BRAND_COLORS.saffron,
    backgroundColor: BRAND_COLORS.white,
    padding: 6,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: BRAND_COLORS.electricBlue,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 18,
    elevation: 8,
  },
  logoImage: {
    width: '100%',
    height: '100%',
  },
  brandGlowText: {
    color: BRAND_COLORS.lightBlue,
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.6,
    marginTop: 16,
    textAlign: 'center',
  },
  skipBtn: {
    position: 'absolute',
    bottom: 40,
    right: 24,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(197, 215, 255, 0.35)',
    backgroundColor: BRAND_COLORS.navySecondary,
    paddingHorizontal: 16,
    paddingVertical: 10,
    minHeight: 44,
    justifyContent: 'center',
  },
  skipText: {
    color: BRAND_COLORS.lightBlue,
    fontSize: 13,
    fontWeight: '600',
  },
});
