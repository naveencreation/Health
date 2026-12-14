import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { InsightsPalette as P } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { ControlRadii } from '@/theme/controls';

export interface CenteredHeroProps {
  eyebrow: string;
  eyebrowIcon: 'sparkles-outline' | 'calendar-outline';
  /** Empty-period reads a little tighter and keeps the regular eyebrow colour */
  tight?: boolean;
  art: React.ReactNode;
  headline: string;
  body: string;
  children?: React.ReactNode;
}

/** The hero of the first-time and empty-period states: eyebrow, centred art, headline, body, actions. */
export const CenteredHero: React.FC<CenteredHeroProps> = ({
  eyebrow,
  eyebrowIcon,
  tight,
  art,
  headline,
  body,
  children,
}) => (
  <View style={[styles.hero, tight ? styles.heroTight : styles.heroLoose]} testID="insights-hero">
    <View style={styles.between}>
      <Text style={styles.eyebrow}>{eyebrow}</Text>
      <Ionicons name={eyebrowIcon} size={15} color={P.heroSparkIcon} />
    </View>
    {art}
    <Text style={[styles.headline, tight ? styles.headlineTight : styles.headlineLoose]}>
      {headline}
    </Text>
    <Text style={[styles.body, tight && styles.bodyTight]}>{body}</Text>
    {children}
  </View>
);

const styles = StyleSheet.create({
  hero: {
    backgroundColor: P.emptyHero,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    overflow: 'hidden',
    elevation: 0,
  },
  heroLoose: { paddingTop: 19, paddingHorizontal: 19, paddingBottom: 18 },
  heroTight: { paddingTop: 20, paddingHorizontal: 18, paddingBottom: 18 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  eyebrow: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 10,
    letterSpacing: 1.2,
    color: P.eyebrow,
  },
  headline: {
    fontFamily: Fonts.urbanist.bold,
    letterSpacing: -0.6,
    color: P.textHeroHeadline,
    textAlign: 'center',
  },
  headlineLoose: { fontSize: 32, lineHeight: 35, marginBottom: 10 },
  headlineTight: { fontSize: 30, lineHeight: 32, marginBottom: 9 },
  body: {
    alignSelf: 'center',
    maxWidth: 290,
    textAlign: 'center',
    fontFamily: Fonts.urbanist.regular,
    fontSize: 13,
    lineHeight: 20,
    color: P.textHeroBody,
  },
  bodyTight: { maxWidth: 280 },
});
