import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { InsightsPalette as P } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { CenteredHero } from './CenteredHero';
import { FreshStartIllustration } from './StateIllustrations';
import { CoachInfoCard, DarkButton } from './StateParts';
import { SectionTitle, type CardTone } from './OverviewParts';
import { ControlRadii } from '@/theme/controls';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

const NutritionPlaceholder: React.FC = () => (
  <Svg viewBox="0 0 145 30" style={styles.chart}>
    <Path d="M3 27H143" stroke={P.placeholderBase} strokeDasharray="3 4" fill="none" />
    <G fill={P.placeholderFill}>
      <Rect x={5} y={16} width={12} height={11} rx={3} />
      <Rect x={25} y={9} width={12} height={18} rx={3} />
      <Rect x={45} y={14} width={12} height={13} rx={3} />
      <Rect x={65} y={5} width={12} height={22} rx={3} />
      <Rect x={85} y={12} width={12} height={15} rx={3} />
      <Rect x={105} y={7} width={12} height={20} rx={3} />
      <Rect x={125} y={16} width={12} height={11} rx={3} />
    </G>
  </Svg>
);

const HydrationPlaceholder: React.FC = () => (
  <Svg viewBox="0 0 145 30" style={styles.chart}>
    <Path
      d="M11 3h23l-2 21q0 3-3 3H16q-3 0-3-3Z"
      fill={P.placeholderGlass}
      stroke={P.placeholderGlassEdge}
      strokeWidth={1.5}
    />
    <Path
      d="M42 15H139"
      stroke={P.placeholderStroke}
      strokeWidth={5}
      strokeLinecap="round"
      strokeDasharray="4 6"
      fill="none"
    />
  </Svg>
);

const MovementPlaceholder: React.FC = () => (
  <Svg viewBox="0 0 145 30" style={styles.chart}>
    <G fill="none" stroke={P.placeholderStroke} strokeWidth={4}>
      <Circle cx={20} cy={15} r={11} />
      <Circle cx={53} cy={15} r={11} />
      <Circle cx={86} cy={15} r={11} />
      <Circle cx={119} cy={15} r={11} />
    </G>
  </Svg>
);

const TrainingPlaceholder: React.FC = () => (
  <Svg viewBox="0 0 145 30" style={styles.chart}>
    <G fill={P.placeholderFill} stroke={P.placeholderStroke}>
      <Rect x={4} y={4} width={21} height={22} rx={5} />
      <Rect x={32} y={4} width={21} height={22} rx={5} />
      <Rect x={60} y={4} width={21} height={22} rx={5} />
      <Rect x={88} y={4} width={21} height={22} rx={5} />
      <Rect x={116} y={4} width={21} height={22} rx={5} />
    </G>
  </Svg>
);

const BodyPlaceholder: React.FC = () => (
  <Svg viewBox="0 0 145 30" style={styles.bodyChart}>
    <Path
      d="M4 15H145"
      stroke={P.placeholderDots}
      strokeWidth={2}
      strokeDasharray="4 5"
      fill="none"
    />
    <Circle cx={5} cy={15} r={4} fill={P.placeholderDot} />
    <Circle cx={140} cy={15} r={4} fill={P.placeholderDot} />
  </Svg>
);

const TILE: Record<CardTone, string> = { plain: P.tile, tint: P.quietTile, body: P.tile };

const PreviewCard: React.FC<{
  tone?: CardTone;
  icon: IconName;
  title: string;
  chart: React.ReactNode;
  caption: string;
  testID: string;
}> = ({ tone = 'plain', icon, title, chart, caption, testID }) => (
  <View
    style={[styles.card, tone === 'tint' && styles.cardTint]}
    testID={testID}
    accessibilityLabel={`${title}: ${caption}`}
  >
    <View style={styles.head}>
      <View style={[styles.tile, { backgroundColor: TILE[tone] }]}>
        <Ionicons name={icon} size={15} color={P.tileIcon} />
      </View>
      <Text style={styles.headText}>{title}</Text>
    </View>
    {chart}
    <Text style={styles.caption}>{caption}</Text>
  </View>
);

export interface FirstTimeSectionsProps {
  onLogFirstEntry?: () => void;
}

/** Nothing recorded yet: an invitation, a preview of what will appear, and a note from the coach. */
export const FirstTimeSections: React.FC<FirstTimeSectionsProps> = ({ onLogFirstEntry }) => (
  <>
    <CenteredHero
      eyebrow="A fresh start"
      eyebrowIcon="sparkles-outline"
      art={<FreshStartIllustration />}
      headline="Your story starts here."
      body="Every little thing you record helps you understand your everyday habits. Start with one, and we'll build your insights from there."
    >
      {onLogFirstEntry ? (
        <DarkButton
          label="Log your first entry"
          onPress={onLogFirstEntry}
          testID="insights-log-first"
        />
      ) : null}
      <Text style={styles.heroCaption}>No perfect days needed. Just a beginning.</Text>
    </CenteredHero>

    <SectionTitle
      title="Little things, bigger insights"
      subtitle="Here's what will come to life as you log."
      tight={{ top: 22, bottom: 11, size: 19 }}
    />
    <View style={styles.grid}>
      <PreviewCard
        icon="restaurant-outline"
        title="Nutrition"
        chart={<NutritionPlaceholder />}
        caption="Discover your eating patterns."
        testID="insights-preview-nutrition"
      />
      <PreviewCard
        tone="tint"
        icon="water-outline"
        title="Hydration"
        chart={<HydrationPlaceholder />}
        caption="Understand your drinking habits."
        testID="insights-preview-hydration"
      />
    </View>
    <View style={[styles.grid, styles.gridGap]}>
      <PreviewCard
        icon="footsteps-outline"
        title="Movement"
        chart={<MovementPlaceholder />}
        caption="See how your activity adds up."
        testID="insights-preview-movement"
      />
      <PreviewCard
        icon="barbell-outline"
        title="Training"
        chart={<TrainingPlaceholder />}
        caption="Follow your workouts over time."
        testID="insights-preview-training"
      />
    </View>

    <View style={styles.body} testID="insights-preview-body" accessibilityLabel="Your body journey">
      <View style={[styles.tile, styles.bodyTile]}>
        <Ionicons name="scale-outline" size={15} color={P.tileIcon} />
      </View>
      <View style={styles.bodyText}>
        <Text style={styles.headText}>Your body journey</Text>
        <Text style={styles.bodyCaption}>Your first weigh-in starts your trend.</Text>
      </View>
      <BodyPlaceholder />
    </View>

    <CoachInfoCard
      title="Nomzo is here for your journey."
      body="Personal reflections will appear here once you have enough recorded data."
    />
  </>
);

const styles = StyleSheet.create({
  heroCaption: {
    marginTop: 9,
    textAlign: 'center',
    fontFamily: Fonts.urbanist.regular,
    fontSize: 11,
    color: P.emptyCaption,
  },
  grid: { flexDirection: 'row', gap: 10 },
  gridGap: { marginTop: 10 },
  card: {
    flex: 1,
    minWidth: 0,
    padding: 13,
    backgroundColor: P.card,
    borderWidth: 1,
    borderColor: P.cardBorder,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    elevation: 0,
  },
  cardTint: { backgroundColor: P.quiet, borderColor: P.quiet },
  head: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  tile: {
    width: 30,
    height: 30,
    borderRadius: 9,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 0,
  },
  headText: { fontFamily: Fonts.urbanist.semiBold, fontSize: 13, color: P.textHead, flexShrink: 1 },
  chart: { width: '100%', aspectRatio: 145 / 30, marginTop: 10 },
  caption: {
    marginTop: 7,
    fontFamily: Fonts.urbanist.regular,
    fontSize: 11,
    lineHeight: 16,
    color: P.muted,
  },
  body: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    marginTop: 10,
    paddingVertical: 13,
    paddingHorizontal: 15,
    backgroundColor: P.quiet,
    borderWidth: 1,
    borderColor: P.quiet,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    elevation: 0,
  },
  bodyTile: { width: 37, height: 37 },
  bodyText: { flex: 1, minWidth: 0 },
  bodyCaption: {
    marginTop: 3,
    fontFamily: Fonts.urbanist.regular,
    fontSize: 11,
    lineHeight: 16,
    color: P.muted,
  },
  bodyChart: { width: 80, height: 32, flexShrink: 0 },
});
