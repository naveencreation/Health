import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { InsightsPalette as P } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { MountainIllustration, PlantIllustration } from './HeroIllustrations';
import { CompassIllustration, JournalIllustration } from './StateIllustrations';
import { ControlRadii } from '@/theme/controls';

export interface ReflectionHeroProps {
  eyebrow: string;
  headline: string;
  body: string;
  /** Week draws a path through hills, Month a growing plant, Year a mountain */
  illustration?: 'path' | 'plant' | 'mountain' | 'journal' | 'compass';
  /** The footnote under the divider */
  note?: string;
  /** Partial data sets the headline a little smaller */
  compactHeadline?: boolean;
}

export const HeroIllustration: React.FC = () => (
  <Svg
    viewBox="0 0 140 165"
    style={styles.art}
    accessibilityLabel="Illustration of a path through rolling hills"
  >
    <Circle cx={75} cy={76} r={53} fill={P.heroSky} />
    <Circle cx={107} cy={29} r={13} fill={P.heroSun} />
    <Path d="M7 111 Q45 59 79 111 Q112 75 140 100 V142 H7Z" fill={P.heroHillFar} />
    <Path d="M5 132 Q40 94 78 127 Q111 105 140 118 V158 H5Z" fill={P.heroHillNear} />
    <Path
      d="M53 157 Q77 136 66 119 Q57 104 80 90"
      fill="none"
      stroke={P.heroPath}
      strokeWidth={9}
      strokeLinecap="round"
    />
    <Path d="M112 148 Q111 109 123 69" fill="none" stroke={P.heroStemA} strokeWidth={2} />
    <Path
      d="M113 125 Q91 121 89 104 Q110 105 113 125Z M116 110 Q138 101 139 84 Q120 88 116 110Z M120 90 Q102 78 110 63 Q124 75 120 90Z"
      fill={P.heroLeafA}
    />
    <Path d="M21 129 Q23 107 14 87" fill="none" stroke={P.heroStemB} strokeWidth={2} />
    <Path
      d="M20 117 Q4 113 4 99 Q17 100 20 117Z M19 104 Q33 91 29 79 Q16 85 19 104Z"
      fill={P.heroLeafB}
    />
    <Path d="M36 24 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3Z" fill={P.heroSpark} />
  </Svg>
);

export const ReflectionHero: React.FC<ReflectionHeroProps> = ({
  eyebrow,
  headline,
  body,
  illustration = 'path',
  note = 'A reflection based on your recorded habits',
  compactHeadline,
}) => (
  <View style={styles.hero} testID="insights-hero">
    <View style={styles.between}>
      <Text style={styles.eyebrow}>{eyebrow}</Text>
      <Ionicons name="sparkles-outline" size={15} color={P.heroSparkIcon} />
    </View>
    <View style={styles.main}>
      <View style={styles.grow}>
        <Text style={[styles.headline, compactHeadline && styles.headlineCompact]}>{headline}</Text>
        <Text style={styles.body}>{body}</Text>
      </View>
      {illustration === 'plant' ? (
        <PlantIllustration />
      ) : illustration === 'mountain' ? (
        <MountainIllustration />
      ) : illustration === 'journal' ? (
        <JournalIllustration />
      ) : illustration === 'compass' ? (
        <CompassIllustration />
      ) : (
        <HeroIllustration />
      )}
    </View>
    <View style={styles.line} />
    <View style={styles.note}>
      <Ionicons name="book-outline" size={15} color={P.heroNote} />
      <Text style={styles.noteText}>{note}</Text>
    </View>
  </View>
);

const styles = StyleSheet.create({
  hero: {
    padding: 18,
    backgroundColor: P.hero,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    overflow: 'hidden',
    elevation: 0,
  },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  eyebrow: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 10,
    letterSpacing: 1.2,
    color: P.eyebrow,
  },
  main: { flexDirection: 'row', alignItems: 'center', gap: 8, marginVertical: 14 },
  grow: { flex: 1, minWidth: 0 },
  headline: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 29,
    lineHeight: 31,
    letterSpacing: -0.6,
    color: P.textHeroHeadline,
    marginBottom: 10,
    // the design breaks the headline over three short lines
    maxWidth: 215,
  },
  headlineCompact: { fontSize: 28, lineHeight: 30, maxWidth: 180 },
  body: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 12,
    lineHeight: 18.6,
    color: P.textHeroBody,
  },
  art: { width: 124, height: 146, flexShrink: 0 },
  line: { height: 1, backgroundColor: P.heroLine, marginVertical: 12 },
  note: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  noteText: { fontFamily: Fonts.urbanist.regular, fontSize: 11, color: P.heroNote, flexShrink: 1 },
});
