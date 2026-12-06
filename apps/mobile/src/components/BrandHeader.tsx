import { BRAND_COLORS, BRAND_IDENTITY } from '@universal-ai-learning/shared';
import { Image, StyleSheet, Text, View } from 'react-native';

const OFFICIAL_LOGO = require('../../../web/public/vidya-vigyan-logo.jpg');

interface BrandHeaderProps {
  title: string;
  subtitle?: string;
}

export function BrandHeader({ title, subtitle }: BrandHeaderProps) {
  return (
    <View style={styles.container}>
      <View style={styles.logoFrame}>
        <Image
          source={OFFICIAL_LOGO}
          style={styles.logoImage}
          resizeMode="contain"
          accessibilityLabel="VIDYA × VIGYAN official logo"
        />
      </View>
      <Text style={styles.brandTitle}>{BRAND_IDENTITY.brandMarkTitle}</Text>
      <Text style={styles.poweredByProduct}>{BRAND_IDENTITY.poweredByProduct}</Text>
      <Text style={styles.taglineText}>{BRAND_IDENTITY.taglineFull}</Text>
      <Text style={styles.screenTitle}>{title}</Text>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    paddingTop: 12,
    paddingBottom: 20,
  },
  logoFrame: {
    width: 76,
    height: 76,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: BRAND_COLORS.saffron,
    backgroundColor: BRAND_COLORS.white,
    padding: 4,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  logoImage: {
    width: '100%',
    height: '100%',
  },
  brandTitle: {
    color: BRAND_COLORS.white,
    fontSize: 15,
    letterSpacing: 1.4,
    fontWeight: '800',
  },
  poweredByProduct: {
    color: BRAND_COLORS.saffron,
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
  taglineText: {
    color: BRAND_COLORS.lightBlue,
    fontSize: 10,
    marginTop: 2,
    textAlign: 'center',
  },
  screenTitle: {
    color: BRAND_COLORS.white,
    fontSize: 22,
    fontWeight: '700',
    marginTop: 6,
    textAlign: 'center',
  },
  subtitle: {
    color: BRAND_COLORS.lightBlue,
    fontSize: 13,
    marginTop: 4,
    textAlign: 'center',
  },
});
